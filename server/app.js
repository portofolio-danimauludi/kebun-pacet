require('dotenv').config();
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');
const sharp = require('sharp');
const db = require('./db');
const SQLiteSessionStore = require('./sqlite-session-store');

const app = express();
const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : null;
const publicPhotoDir = path.join(publicDir, 'foto');
const photoDir = dataDir ? path.join(dataDir, 'foto') : publicPhotoDir;
const publicWallpaperDir = path.join(publicDir, 'media');
const wallpaperDir = dataDir ? path.join(dataDir, 'media') : publicWallpaperDir;
const wallpaperPath = path.join(wallpaperDir, 'hero.jpg');
const publicWallpaperPath = path.join(publicWallpaperDir, 'hero.jpg');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4, fieldSize: 1024 } });

const production = process.env.NODE_ENV === 'production';
if (production && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || process.env.SESSION_SECRET.startsWith('GANTI'))) {
  throw new Error('Produksi memerlukan SESSION_SECRET acak minimal 32 karakter.');
}
if (production && (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 16 || process.env.ADMIN_PASSWORD.startsWith('GANTI'))) {
  throw new Error('Produksi memerlukan ADMIN_PASSWORD kuat minimal 16 karakter.');
}
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(48).toString('hex');
const baseOrigin = process.env.BASE_URL?.trim() ? normalizeOrigin(process.env.BASE_URL.trim()) : null;
if (process.env.BASE_URL?.trim() && !baseOrigin) {
  throw new Error('BASE_URL harus berupa URL absolut dengan protokol HTTP atau HTTPS.');
}

const trustProxy = process.env.TRUST_PROXY;
if (production) {
  app.set('trust proxy', 1);
} else {
  app.set('trust proxy', trustProxy === '1' ? 1 : trustProxy === 'true');
}
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: production ? [] : null
    }
  }
}));
app.use(express.json({ limit: '100kb' }));
app.use(session({
  name: 'sasana.sid',
  store: new SQLiteSessionStore(db),
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: production, maxAge: 4 * 60 * 60 * 1000 }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' }
});

app.use('/api/admin', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const receivedOrigin = req.get('origin');
  const referer = req.get('referer');
  const suppliedOrigin = receivedOrigin ?? referer;
  const normalizedOrigin = suppliedOrigin ? normalizeOrigin(suppliedOrigin) : null;
  const trustProxy = req.app.get('trust proxy fn');
  const trustedProxy = trustProxy(req.socket.remoteAddress, 0);
  const forwardedHost = trustedProxy ? req.get('x-forwarded-host') : null;
  const requestHost = forwardedHost?.split(',')[0].trim() || req.get('host');
  const requestOrigin = requestHost ? normalizeOrigin(`${req.protocol}://${requestHost}`) : null;
  const allowedOrigins = [baseOrigin, requestOrigin].filter(Boolean);
  const expectedHosts = [
    requestHost,
    ...(baseOrigin ? [new URL(baseOrigin).host] : [])
  ].filter(Boolean);
  const reason = !suppliedOrigin
    ? 'origin_and_referer_missing'
    : !normalizedOrigin
      ? 'invalid_origin'
      : !allowedOrigins.includes(normalizedOrigin)
        ? 'origin_not_allowed'
        : null;
  if (reason) {
    console.warn(
      `[csrf] rejected origin=${JSON.stringify(receivedOrigin ?? '(missing)')} expectedHost=${JSON.stringify(expectedHosts)} reason=${reason}`
    );
    return res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
  }
  next();
});

const listPlants = db.prepare(`
  SELECT t.*, k.nama AS kategori, k.slug AS kategori_slug,
    GROUP_CONCAT(DISTINCT z.nama) AS zona,
    GROUP_CONCAT(DISTINCT z.kode) AS zona_kode
  FROM tumbuhan t
  JOIN kategori k ON k.id=t.kategori_id
  LEFT JOIN tumbuhan_zona tz ON tz.tumbuhan_id=t.id
  LEFT JOIN zona z ON z.id=tz.zona_id
  GROUP BY t.id
  ORDER BY t.nama_lokal COLLATE NOCASE
`);
const selectPhotos = db.prepare('SELECT id, file, keterangan, urutan, fotografer, diambil_pada FROM foto_tumbuhan WHERE tumbuhan_id=? ORDER BY urutan, id');
const zonesForPlant = db.prepare('SELECT z.id, z.kode, z.nama FROM zona z JOIN tumbuhan_zona tz ON tz.zona_id=z.id WHERE tz.tumbuhan_id=? ORDER BY z.nama');

function nextPhotoFilename(code, currentPhotoId = null) {
  const used = new Set(selectPhotos.all(db.prepare('SELECT id FROM tumbuhan WHERE kode=?').get(code).id)
    .filter((photo) => photo.id !== currentPhotoId).map((photo) => photo.file));
  for (let suffix = 0; suffix < 1000; suffix += 1) {
    const filename = `${code}${suffix ? `-${suffix + 1}` : ''}.jpg`;
    if (!used.has(filename) && !fs.existsSync(path.join(photoDir, filename))) return filename;
  }
  throw new Error('Nama file foto tidak tersedia.');
}

async function savePhotoVariants(buffer, filename) {
  fs.mkdirSync(photoDir, { recursive: true });
  fs.mkdirSync(path.join(photoDir, 'thumbnail'), { recursive: true });
  fs.mkdirSync(path.join(photoDir, 'besar'), { recursive: true });
  const image = sharp(buffer, { limitInputPixels: 40_000_000 }).rotate();
  await image.clone().jpeg({ quality: 88 }).toFile(path.join(photoDir, filename));
  await image.clone().resize({ width: 520, height: 420, fit: 'cover', withoutEnlargement: true }).jpeg({ quality: 78 }).toFile(path.join(photoDir, 'thumbnail', filename));
  await image.clone().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(path.join(photoDir, 'besar', filename));
}

function removePhotoVariants(filename) {
  for (const directory of [photoDir, path.join(photoDir, 'thumbnail'), path.join(photoDir, 'besar')]) {
    const filePath = path.join(directory, filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
}

function photoPayload(photo) {
  const encoded = encodeURIComponent(photo.file);
  const processedName = `${path.parse(photo.file).name}.jpg`;
  const processed = encodeURIComponent(processedName);
  const base = `/foto/${encoded}`;
  return { ...photo, thumbnail_url: `/foto/thumbnail/${processed}`, besar_url: `/foto/besar/${processed}`, url: base };
}

function plantPayload(plant) {
  const photos = selectPhotos.all(plant.id).map(photoPayload);
  return { ...plant, zona_list: zonesForPlant.all(plant.id), foto: photos, foto_url: plant.foto_url || (photos[0] ? photos[0].url : null) };
}

function adminOnly(req, res, next) {
  if (!req.session.admin) {
    console.warn('[admin-auth] sesi tidak ditemukan');
    return res.status(401).json({ error: 'Silakan masuk sebagai pengelola.' });
  }
  next();
}

function validatePlant(body) {
  const required = ['kode', 'nama_lokal', 'nama_latin', 'kategori_id', 'deskripsi', 'manfaat', 'kebutuhan_cahaya', 'kebutuhan_air', 'tips_perawatan'];
  const missing = required.filter((field) => body[field] === undefined || String(body[field]).trim() === '');
  return missing;
}

function taxonomyFromBody(body) {
  const latinWords = String(body.nama_latin || '').trim().split(/\s+/);
  const optionalValue = (field) => String(body[field] || '').trim() || null;
  return {
    kerajaan: optionalValue('kerajaan'),
    divisi: optionalValue('divisi'),
    kelas: optionalValue('kelas'),
    ordo: optionalValue('ordo'),
    famili: optionalValue('famili'),
    genus: optionalValue('genus') || latinWords[0] || null,
    spesies: optionalValue('spesies') || latinWords[1] || null
  };
}

app.get('/api/beranda', (req, res) => {
  const kebun = db.prepare('SELECT * FROM kebun ORDER BY id LIMIT 1').get();
  const availableWallpaper = fs.existsSync(wallpaperPath) ? wallpaperPath : publicWallpaperPath;
  const wallpaper = fs.existsSync(availableWallpaper) ? `/media/hero.jpg?v=${fs.statSync(availableWallpaper).mtimeMs}` : null;
  const stats = {
    tumbuhan: db.prepare('SELECT COUNT(*) AS jumlah FROM tumbuhan').get().jumlah,
    kategori: db.prepare('SELECT COUNT(*) AS jumlah FROM kategori').get().jumlah,
    zona: db.prepare('SELECT COUNT(*) AS jumlah FROM zona').get().jumlah
  };
  res.json({ kebun, stats, wallpaper });
});

app.get('/api/tumbuhan', (req, res) => {
  const filters = {
    q: String(req.query.q || '').trim().toLocaleLowerCase('id'),
    kategori: String(req.query.kategori || ''),
    zona: String(req.query.zona || ''),
    cahaya: String(req.query.cahaya || ''),
    air: String(req.query.air || '')
  };
  const rows = listPlants.all().filter((plant) => {
    const text = `${plant.nama_lokal} ${plant.nama_latin}`.toLocaleLowerCase('id');
    return (!filters.q || text.includes(filters.q)) &&
      (!filters.kategori || plant.kategori_slug === filters.kategori || plant.kategori === filters.kategori) &&
      (!filters.zona || (plant.zona_kode || '').split(',').includes(filters.zona)) &&
      (!filters.cahaya || plant.kebutuhan_cahaya === filters.cahaya) &&
      (!filters.air || plant.kebutuhan_air === filters.air);
  });
  res.json({ data: rows.map(plantPayload), total: rows.length });
});

app.get('/api/tumbuhan/:kode', (req, res) => {
  const row = listPlants.all().find((plant) => plant.kode.toLowerCase() === req.params.kode.toLowerCase());
  if (!row) return res.status(404).json({ error: 'Tumbuhan tidak ditemukan.' });
  const plants = listPlants.all();
  const edibleCategories = new Set(['sayuran', 'buah', 'pangan']);
  const sameUseGroup = (plant) => {
    const category = plant.kategori.toLocaleLowerCase('id');
    const benefits = String(plant.manfaat || '').toLocaleLowerCase('id');
    return edibleCategories.has(category) ? 'pangan' : category === 'tanaman hias' || benefits.includes('hias') ? 'hias' : null;
  };
  const related = plants
    .filter((plant) => plant.id !== row.id && (
      plant.kategori_id === row.kategori_id ||
      (sameUseGroup(plant) && sameUseGroup(plant) === sameUseGroup(row)) ||
      plant.kebutuhan_cahaya === row.kebutuhan_cahaya ||
      plant.kebutuhan_air === row.kebutuhan_air
    ))
    .sort((a, b) => {
      const score = (plant) =>
        Number(plant.kategori_id === row.kategori_id) * 100 +
        Number(sameUseGroup(plant) && sameUseGroup(plant) === sameUseGroup(row)) * 50 +
        Number(plant.kebutuhan_cahaya === row.kebutuhan_cahaya) * 2 +
        Number(plant.kebutuhan_air === row.kebutuhan_air);
      return score(b) - score(a);
    })
    .slice(0, 3)
    .map((plant) => {
      const photo = selectPhotos.get(plant.id);
      return {
        kode: plant.kode,
        nama_lokal: plant.nama_lokal,
        nama_latin: plant.nama_latin,
        kategori: plant.kategori,
        foto_url: plant.foto_url || (photo ? photoPayload(photo).thumbnail_url : null)
      };
    });
  res.json({ ...plantPayload(row), terkait: related });
});

app.get('/api/kategori', (req, res) => res.json(db.prepare('SELECT id,nama,slug FROM kategori ORDER BY nama').all()));
app.get('/api/zona', (req, res) => {
  const zones = db.prepare('SELECT id,kode,nama,deskripsi FROM zona ORDER BY kode').all();
  const count = db.prepare('SELECT COUNT(*) AS jumlah FROM tumbuhan_zona WHERE zona_id=?');
  res.json(zones.map((zone) => ({ ...zone, jumlah_tumbuhan: count.get(zone.id).jumlah })));
});

app.post('/api/admin/login', loginLimiter, (req, res, next) => {
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 16 || process.env.ADMIN_PASSWORD.startsWith('GANTI')) {
    console.warn('[admin-login] ADMIN_PASSWORD tidak dikonfigurasi atau tidak memenuhi kebijakan');
    return res.status(503).json({ error: 'Atur ADMIN_PASSWORD unik minimal 16 karakter di .env sebelum masuk.' });
  }
  const expectedUsername = process.env.ADMIN_USERNAME || 'pengelola';
  const suppliedUsername = Buffer.from(typeof req.body.username === 'string' ? req.body.username : '');
  const expectedUsernameBuffer = Buffer.from(expectedUsername);
  const suppliedPassword = Buffer.from(typeof req.body.password === 'string' ? req.body.password : '');
  const expectedPassword = Buffer.from(process.env.ADMIN_PASSWORD);
  const usernameMatches = suppliedUsername.length === expectedUsernameBuffer.length && crypto.timingSafeEqual(suppliedUsername, expectedUsernameBuffer);
  const passwordMatches = suppliedPassword.length === expectedPassword.length && crypto.timingSafeEqual(suppliedPassword, expectedPassword);
  if (!usernameMatches || !passwordMatches) {
    console.warn(`[admin-login] ${usernameMatches ? 'password salah' : 'username salah'}`);
    return res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
  }
  req.session.regenerate((error) => {
    if (error) {
      console.error('[admin-login] gagal membuat sesi');
      return next(error);
    }
    req.session.admin = true;
    req.session.save((saveError) => {
      if (saveError) {
        console.error('[admin-login] gagal menyimpan sesi');
        return next(saveError);
      }
      res.json({ berhasil: true });
    });
  });
});
app.post('/api/admin/logout', adminOnly, (req, res) => req.session.destroy(() => res.json({ berhasil: true })));
app.get('/api/admin/session', (req, res) => res.json({ masuk: Boolean(req.session.admin) }));

app.post('/api/admin/wallpaper', adminOnly, upload.single('wallpaper'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Pilih gambar dari galeri terlebih dahulu.' });
    const metadata = await sharp(req.file.buffer, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format)) return res.status(415).json({ error: 'Wallpaper harus berformat JPG, PNG, atau WebP.' });
    fs.mkdirSync(wallpaperDir, { recursive: true });
    const temporaryPath = `${wallpaperPath}.tmp`;
    await sharp(req.file.buffer, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 2400, height: 1800, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(temporaryPath);
    fs.renameSync(temporaryPath, wallpaperPath);
    res.json({ berhasil: true, wallpaper: `/media/hero.jpg?v=${Date.now()}` });
  } catch (error) { next(error); }
});

app.post('/api/admin/tumbuhan', adminOnly, (req, res) => {
  const missing = validatePlant(req.body);
  if (missing.length) return res.status(400).json({ error: `Lengkapi bidang: ${missing.join(', ')}.` });
  try {
    const insert = db.prepare(`INSERT INTO tumbuhan
      (kode,nama_lokal,nama_latin,kategori_id,deskripsi,manfaat,kebutuhan_cahaya,kebutuhan_air,umur_panen,tips_perawatan,status_konservasi,foto_url,
       kerajaan,divisi,kelas,ordo,famili,genus,spesies)
      VALUES (@kode,@nama_lokal,@nama_latin,@kategori_id,@deskripsi,@manfaat,@kebutuhan_cahaya,@kebutuhan_air,@umur_panen,@tips_perawatan,@status_konservasi,@foto_url,
       @kerajaan,@divisi,@kelas,@ordo,@famili,@genus,@spesies)`);
    const result = insert.run({
      ...req.body,
      ...taxonomyFromBody(req.body),
      kode: String(req.body.kode).trim().toUpperCase(),
      kategori_id: Number(req.body.kategori_id),
      umur_panen: req.body.umur_panen || null,
      status_konservasi: req.body.status_konservasi || 'Belum dievaluasi',
      foto_url: req.body.foto_url || null
    });
    const zoneIds = Array.isArray(req.body.zona_ids) ? [...new Set(req.body.zona_ids.map(Number))] : [];
    const assignZone = db.prepare('INSERT OR IGNORE INTO tumbuhan_zona (tumbuhan_id,zona_id) VALUES (?,?)');
    db.transaction(() => zoneIds.forEach((zoneId) => assignZone.run(result.lastInsertRowid, zoneId)))();
    res.status(201).json({ id: result.lastInsertRowid, kode: String(req.body.kode).toUpperCase() });
  } catch (error) {
    res.status(error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 409 : 400).json({ error: error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 'Kode tumbuhan sudah digunakan.' : 'Data tumbuhan tidak valid.' });
  }
});

app.put('/api/admin/tumbuhan/:kode', adminOnly, (req, res) => {
  const missing = validatePlant(req.body);
  if (missing.length) return res.status(400).json({ error: `Lengkapi bidang: ${missing.join(', ')}.` });
  const plant = db.prepare('SELECT id FROM tumbuhan WHERE kode=?').get(req.params.kode);
  if (!plant) return res.status(404).json({ error: 'Tumbuhan tidak ditemukan.' });
  try {
    db.transaction(() => {
      db.prepare(`UPDATE tumbuhan SET kode=@kode,nama_lokal=@nama_lokal,nama_latin=@nama_latin,kategori_id=@kategori_id,
        deskripsi=@deskripsi,manfaat=@manfaat,kebutuhan_cahaya=@kebutuhan_cahaya,kebutuhan_air=@kebutuhan_air,
        umur_panen=@umur_panen,tips_perawatan=@tips_perawatan,status_konservasi=@status_konservasi,foto_url=@foto_url,
        kerajaan=@kerajaan,divisi=@divisi,kelas=@kelas,ordo=@ordo,famili=@famili,genus=@genus,spesies=@spesies WHERE id=@id`)
        .run({
          ...req.body,
          ...taxonomyFromBody(req.body),
          id: plant.id,
          kode: String(req.body.kode).trim().toUpperCase(),
          kategori_id: Number(req.body.kategori_id),
          umur_panen: req.body.umur_panen || null,
          status_konservasi: req.body.status_konservasi || 'Belum dievaluasi',
          foto_url: req.body.foto_url || null
        });
      db.prepare('DELETE FROM tumbuhan_zona WHERE tumbuhan_id=?').run(plant.id);
      const assignZone = db.prepare('INSERT OR IGNORE INTO tumbuhan_zona (tumbuhan_id,zona_id) VALUES (?,?)');
      if (Array.isArray(req.body.zona_ids)) [...new Set(req.body.zona_ids.map(Number))].forEach((zoneId) => assignZone.run(plant.id, zoneId));
    })();
    res.json({ berhasil: true });
  } catch (error) {
    res.status(error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 409 : 400).json({ error: 'Perubahan tidak dapat disimpan. Periksa kode dan kategori.' });
  }
});

app.delete('/api/admin/tumbuhan/:kode', adminOnly, (req, res) => {
  const result = db.prepare('DELETE FROM tumbuhan WHERE kode=?').run(req.params.kode);
  if (!result.changes) return res.status(404).json({ error: 'Tumbuhan tidak ditemukan.' });
  res.json({ berhasil: true });
});

app.post('/api/admin/tumbuhan/:kode/foto', adminOnly, upload.single('foto'), async (req, res, next) => {
  try {
    const plant = db.prepare('SELECT id,kode FROM tumbuhan WHERE kode=?').get(req.params.kode);
    if (!plant) return res.status(404).json({ error: 'Tumbuhan tidak ditemukan.' });
    if (!req.file) return res.status(400).json({ error: 'Pilih foto berformat JPG, PNG, atau WebP (maksimal 5 MB).' });
    const metadata = await sharp(req.file.buffer, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format)) return res.status(415).json({ error: 'Format foto harus JPG, PNG, atau WebP.' });
    const file = nextPhotoFilename(plant.kode);
    await savePhotoVariants(req.file.buffer, file);
    const currentCount = selectPhotos.all(plant.id).length;
    db.prepare('INSERT INTO foto_tumbuhan (tumbuhan_id,file,keterangan,urutan) VALUES (?,?,?,?)')
      .run(plant.id, file, req.body.keterangan || null, currentCount);
    if (!db.prepare('SELECT foto_url FROM tumbuhan WHERE id=?').get(plant.id).foto_url) {
      db.prepare('UPDATE tumbuhan SET foto_url=? WHERE id=?').run(`/foto/${encodeURIComponent(file)}`, plant.id);
    }
    res.status(201).json({ file, thumbnail_url: `/foto/thumbnail/${encodeURIComponent(file)}` });
  } catch (error) { next(error); }
});

app.put('/api/admin/tumbuhan/:kode/foto/:fotoId', adminOnly, upload.single('foto'), async (req, res, next) => {
  try {
    const plant = db.prepare('SELECT id,kode FROM tumbuhan WHERE kode=?').get(req.params.kode);
    if (!plant) return res.status(404).json({ error: 'Tumbuhan tidak ditemukan.' });
    const photo = db.prepare('SELECT id,file FROM foto_tumbuhan WHERE id=? AND tumbuhan_id=?').get(Number(req.params.fotoId), plant.id);
    if (!photo) return res.status(404).json({ error: 'Foto tidak ditemukan.' });
    if (!req.file) return res.status(400).json({ error: 'Pilih foto pengganti dari galeri.' });
    const metadata = await sharp(req.file.buffer, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format)) return res.status(415).json({ error: 'Format foto harus JPG, PNG, atau WebP.' });
    const file = nextPhotoFilename(plant.kode, photo.id);
    await savePhotoVariants(req.file.buffer, file);
    db.transaction(() => {
      db.prepare('UPDATE foto_tumbuhan SET file=?,keterangan=? WHERE id=? AND tumbuhan_id=?')
        .run(file, req.body.keterangan || null, photo.id, plant.id);
      const oldUrl = `/foto/${encodeURIComponent(photo.file)}`;
      const newUrl = `/foto/${encodeURIComponent(file)}`;
      db.prepare('UPDATE tumbuhan SET foto_url=? WHERE id=? AND foto_url=?').run(newUrl, plant.id, oldUrl);
    })();
    if (photo.file !== file) removePhotoVariants(photo.file);
    res.json({ berhasil: true, file, thumbnail_url: `/foto/thumbnail/${encodeURIComponent(file)}` });
  } catch (error) { next(error); }
});

app.use('/foto/thumbnail', express.static(path.join(photoDir, 'thumbnail'), { fallthrough: true, maxAge: '7d' }));
app.use('/foto/besar', express.static(path.join(photoDir, 'besar'), { fallthrough: true, maxAge: '7d' }));
app.use('/foto', express.static(photoDir, { fallthrough: true, maxAge: '7d' }));
if (dataDir) app.use('/media', express.static(wallpaperDir, { fallthrough: true, maxAge: '7d' }));
app.use(express.static(publicDir, { extensions: ['html'] }));
app.get('/tumbuhan/:kode', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(publicDir, 'admin.html')));
app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
app.use((req, res) => res.status(404).sendFile(path.join(publicDir, '404.html')));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
  res.status(tooLarge ? 413 : 500).json({ error: tooLarge ? 'Ukuran foto melebihi 5 MB.' : 'Terjadi kesalahan. Silakan coba kembali.' });
});

module.exports = app;

function normalizeOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : null;
  } catch {
    return null;
  }
}
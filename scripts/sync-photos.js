require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const db = require('../server/db');

const root = path.resolve(__dirname, '..');
const photoDir = path.join(root, 'public/foto');
const thumbnailDir = path.join(photoDir, 'thumbnail');
const largeDir = path.join(photoDir, 'besar');
const plants = db.prepare('SELECT id,kode FROM tumbuhan').all();
const byCode = new Map(plants.map((plant) => [plant.kode.toUpperCase(), plant]));
const insertPhoto = db.prepare(`INSERT INTO foto_tumbuhan (tumbuhan_id,file,keterangan,urutan)
  VALUES (?,?,?,?) ON CONFLICT(tumbuhan_id,file) DO NOTHING`);
const setPrimary = db.prepare("UPDATE tumbuhan SET foto_url=? WHERE id=? AND (foto_url IS NULL OR foto_url='')");

function parseFilename(filename) {
  const parsed = path.parse(filename);
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(parsed.ext.toLowerCase())) return null;
  const match = parsed.name.match(/^(TMB-[A-Z0-9]+?)(?:-(\d+))?$/i);
  if (!match) return null;
  return { code: match[1].toUpperCase(), order: match[2] ? Number(match[2]) - 1 : 0 };
}

async function main() {
  fs.mkdirSync(thumbnailDir, { recursive: true });
  fs.mkdirSync(largeDir, { recursive: true });
  const files = fs.readdirSync(photoDir, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
  let synced = 0;
  for (const filename of files) {
    const parsed = parseFilename(filename);
    if (!parsed) continue;
    const plant = byCode.get(parsed.code);
    if (!plant) {
      console.warn(`Kode tidak ditemukan, dilewati: ${filename}`);
      continue;
    }
    const sourcePath = path.join(photoDir, filename);
    const image = sharp(sourcePath).rotate();
    await image.clone().resize({ width: 520, height: 420, fit: 'cover', withoutEnlargement: true }).jpeg({ quality: 78 }).toFile(path.join(thumbnailDir, `${path.parse(filename).name}.jpg`));
    await image.clone().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(path.join(largeDir, `${path.parse(filename).name}.jpg`));
    const relativeFile = path.relative(photoDir, sourcePath).split(path.sep).join('/');
    db.transaction(() => {
      insertPhoto.run(plant.id, relativeFile, null, parsed.order);
      setPrimary.run(`/foto/${encodeURIComponent(relativeFile)}`, plant.id);
    })();
    synced += 1;
    console.log(`${filename} -> ${plant.kode}`);
  }
  console.log(`${synced} foto disinkronkan; versi thumbnail dan besar dibuat.`);
}

main().catch((error) => {
  console.error(`Sinkronisasi foto gagal: ${error.message}`);
  process.exitCode = 1;
}).finally(() => db.close());
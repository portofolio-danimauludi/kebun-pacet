PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS kebun (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  deskripsi TEXT NOT NULL,
  lokasi TEXT NOT NULL,
  ketinggian_mdpl INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS kategori (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS zona (
  id INTEGER PRIMARY KEY,
  kode TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  deskripsi TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tumbuhan (
  id INTEGER PRIMARY KEY,
  kode TEXT NOT NULL UNIQUE,
  nama_lokal TEXT NOT NULL,
  nama_latin TEXT NOT NULL,
  kategori_id INTEGER NOT NULL REFERENCES kategori(id),
  deskripsi TEXT NOT NULL,
  manfaat TEXT NOT NULL,
  kebutuhan_cahaya TEXT NOT NULL,
  kebutuhan_air TEXT NOT NULL,
  umur_panen TEXT,
  tips_perawatan TEXT NOT NULL,
  status_konservasi TEXT NOT NULL DEFAULT 'Belum dievaluasi',
  foto_url TEXT
);
CREATE TABLE IF NOT EXISTS tumbuhan_zona (
  tumbuhan_id INTEGER NOT NULL REFERENCES tumbuhan(id) ON DELETE CASCADE,
  zona_id INTEGER NOT NULL REFERENCES zona(id) ON DELETE CASCADE,
  PRIMARY KEY (tumbuhan_id, zona_id)
);
CREATE TABLE IF NOT EXISTS jadwal_perawatan (
  id INTEGER PRIMARY KEY,
  tumbuhan_id INTEGER NOT NULL REFERENCES tumbuhan(id) ON DELETE CASCADE,
  aktivitas TEXT NOT NULL,
  frekuensi TEXT NOT NULL,
  catatan TEXT
);

INSERT OR IGNORE INTO kebun VALUES
  (1, 'SasanaHinggil', 'Ruang belajar tumbuhan di dataran tinggi lereng Welirang-Arjuno, dengan udara sejuk dan lanskap hijau.', 'Kecamatan Pacet, Kabupaten Mojokerto, Jawa Timur', 700);
INSERT OR IGNORE INTO kategori VALUES
  (1, 'Sayuran', 'sayuran'), (2, 'Buah', 'buah'), (3, 'Herbal', 'herbal'),
  (4, 'Tanaman hias', 'tanaman-hias'), (5, 'Pangan', 'pangan');
INSERT OR IGNORE INTO zona VALUES
  (1, 'Z-01', 'Ladang Sejuk', 'Area terbuka untuk sayuran dan tanaman pangan yang menyukai cahaya. '),
  (2, 'Z-02', 'Kebun Buah', 'Koleksi tanaman buah dan pohon produktif.'),
  (3, 'Z-03', 'Taman Herbal', 'Tanaman aromatik dan berkhasiat yang mudah dikenali.'),
  (4, 'Z-04', 'Rumah Teduh', 'Tanaman hias dan koleksi yang menyukai naungan.');

INSERT OR IGNORE INTO tumbuhan
(id,kode,nama_lokal,nama_latin,kategori_id,deskripsi,manfaat,kebutuhan_cahaya,kebutuhan_air,umur_panen,tips_perawatan,status_konservasi,foto_url) VALUES
(1,'TMB-001','Kubis','Brassica oleracea var. capitata',1,'Sayuran daun berlapis yang tumbuh baik di udara sejuk.','Bahan pangan kaya serat dan vitamin.','Matahari penuh','Sedang','90–120 hari','Jaga tanah lembap dan gembur; hindari genangan.','Belum dievaluasi',NULL),
(2,'TMB-002','Wortel','Daucus carota subsp. sativus',1,'Umbi akar berwarna jingga yang berkembang di tanah gembur.','Sumber beta-karoten dan serat.','Matahari penuh','Sedang','70–100 hari','Gemburkan tanah dalam dan siram merata.','Belum dievaluasi',NULL),
(3,'TMB-003','Kentang','Solanum tuberosum',5,'Tanaman umbi yang menyukai suhu sejuk dataran tinggi.','Sumber karbohidrat untuk berbagai olahan.','Matahari penuh','Sedang','90–120 hari','Timbun pangkal batang saat tanaman bertambah tinggi.','Belum dievaluasi',NULL),
(4,'TMB-004','Brokoli','Brassica oleracea var. italica',1,'Sayuran dengan kuntum bunga padat berwarna hijau.','Dikonsumsi sebagai sayuran kaya serat.','Matahari penuh','Sedang','60–90 hari','Panen kuntum sebelum bunga mekar.','Belum dievaluasi',NULL),
(5,'TMB-005','Bunga kol','Brassica oleracea var. botrytis',1,'Sayuran sejuk dengan kumpulan bunga putih yang rapat.','Bahan masakan dan sumber serat.','Matahari penuh','Sedang','70–100 hari','Jaga kelembapan dan lindungi bunga dari terik berlebih.','Belum dievaluasi',NULL),
(6,'TMB-006','Selada','Lactuca sativa',1,'Sayuran daun yang renyah dan cepat tumbuh.','Lalapan dan campuran hidangan segar.','Matahari sebagian','Sedang','45–60 hari','Panen daun luar bertahap dan siram pagi hari.','Belum dievaluasi',NULL),
(7,'TMB-007','Daun bawang','Allium fistulosum',1,'Tanaman berdaun panjang dengan aroma khas bawang.','Bumbu dan pelengkap beragam masakan.','Matahari penuh','Sedang','60–90 hari','Pangkas daun tua dan jaga area tetap bebas gulma.','Belum dievaluasi',NULL),
(8,'TMB-008','Stroberi','Fragaria × ananassa',2,'Buah merah dengan rasa manis-asam yang cocok di dataran tinggi.','Dikonsumsi segar atau diolah menjadi selai.','Matahari penuh','Sedang','3–4 bulan','Gunakan mulsa bersih dan hindari membasahi buah.','Belum dievaluasi',NULL),
(9,'TMB-009','Alpukat','Persea americana',2,'Pohon buah tropis yang dapat tumbuh di area sejuk.','Buah sumber lemak tak jenuh dan serat.','Matahari penuh','Sedang','3–5 tahun','Pastikan drainase baik dan beri ruang untuk tajuk.','Belum dievaluasi',NULL),
(10,'TMB-010','Jambu biji','Psidium guajava',2,'Pohon kecil dengan buah beraroma dan biji yang banyak.','Buah segar sumber vitamin C.','Matahari penuh','Sedang','2–3 tahun','Pangkas cabang rapat dan siram saat kemarau.','Belum dievaluasi',NULL),
(11,'TMB-011','Jeruk keprok','Citrus reticulata',2,'Pohon jeruk dengan buah berkulit mudah dikupas.','Buah segar dengan rasa manis dan segar.','Matahari penuh','Sedang','2–4 tahun','Jaga drainase dan pantau hama pada daun muda.','Belum dievaluasi',NULL),
(12,'TMB-012','Markisa','Passiflora edulis',2,'Tanaman merambat yang menghasilkan buah beraroma khas.','Daging buah untuk minuman dan olahan.','Matahari penuh','Sedang','8–12 bulan','Sediakan rambatan kuat dan pangkas setelah panen.','Belum dievaluasi',NULL),
(13,'TMB-013','Pisang','Musa acuminata',2,'Herba besar yang menghasilkan tandan buah tropis.','Buah sumber energi dan bahan pangan.','Matahari penuh','Tinggi','9–12 bulan','Sisakan satu anakan sehat dan buang daun kering.','Belum dievaluasi',NULL),
(14,'TMB-014','Jahe','Zingiber officinale',3,'Rimpang aromatik yang tumbuh baik di tanah gembur.','Bumbu dapur dan bahan minuman tradisional.','Matahari sebagian','Sedang','8–10 bulan','Gunakan tanah kaya bahan organik dan hindari genangan.','Belum dievaluasi',NULL),
(15,'TMB-015','Kunyit','Curcuma longa',3,'Tanaman rimpang dengan daging berwarna jingga.','Pewarna alami dan bumbu masakan.','Matahari sebagian','Sedang','8–10 bulan','Tambahkan kompos dan kurangi penyiraman saat dorman.','Belum dievaluasi',NULL),
(16,'TMB-016','Serai','Cymbopogon citratus',3,'Rumput berumpun dengan aroma sitrus pada batangnya.','Bumbu dan bahan minuman beraroma.','Matahari penuh','Sedang','6–8 bulan','Pangkas daun kering dan bagi rumpun bila terlalu padat.','Belum dievaluasi',NULL),
(17,'TMB-017','Mint','Mentha spicata',3,'Herba berdaun harum yang menyebar melalui rimpang.','Penyedap minuman dan hidangan.','Matahari sebagian','Tinggi','2–3 bulan','Tanam dalam wadah agar pertumbuhannya terkendali.','Belum dievaluasi',NULL),
(18,'TMB-018','Lavender','Lavandula angustifolia',4,'Semak aromatik dengan bunga ungu dan daun keperakan.','Tanaman hias dan sumber aroma.','Matahari penuh','Rendah','Berbunga 1–2 tahun','Pilih media porous dan hindari penyiraman berlebih.','Belum dievaluasi',NULL),
(19,'TMB-019','Begonia','Begonia semperflorens',4,'Tanaman hias kompak dengan bunga cerah dan daun menarik.','Mempercantik area teduh.','Teduh terang','Sedang','Berbunga 3–4 bulan','Jaga media lembap tetapi tidak basah pada daun.','Belum dievaluasi',NULL),
(20,'TMB-020','Paku sarang burung','Asplenium nidus',4,'Paku epifit dengan susunan daun lebar menyerupai sarang.','Koleksi hias untuk suasana tropis teduh.','Teduh','Tinggi','Tidak dipanen','Letakkan di tempat lembap dengan cahaya tersaring.','Belum dievaluasi',NULL),
(21,'TMB-021','Kopi arabika','Coffea arabica',2,'Perdu kopi yang sesuai dengan lingkungan sejuk dataran tinggi.','Biji diolah menjadi minuman kopi.','Matahari sebagian','Sedang','3–4 tahun','Pelihara naungan ringan dan jaga tanah kaya organik.','Belum dievaluasi',NULL),
(22,'TMB-022','Vanili','Vanilla planifolia',3,'Anggrek merambat yang menghasilkan polong harum setelah penyerbukan.','Polong menjadi bahan perisa alami.','Matahari sebagian','Sedang','2–3 tahun','Sediakan rambatan dan kelembapan stabil dengan sirkulasi udara.','Belum dievaluasi',NULL);

INSERT OR IGNORE INTO tumbuhan_zona
SELECT id, CASE WHEN kategori_id=1 OR kategori_id=5 THEN 1 WHEN kategori_id=2 THEN 2 WHEN kategori_id=3 THEN 3 ELSE 4 END FROM tumbuhan;
INSERT OR IGNORE INTO jadwal_perawatan (id,tumbuhan_id,aktivitas,frekuensi,catatan)
SELECT id,tumbuhan_id,'Pemeriksaan kondisi tanaman','Mingguan','Sesuaikan penyiraman dengan cuaca dan kelembapan media.'
FROM (SELECT id AS tumbuhan_id, id FROM tumbuhan);

CREATE VIEW IF NOT EXISTS v_tumbuhan_lengkap AS
SELECT t.*, k.nama AS kategori, GROUP_CONCAT(DISTINCT z.nama) AS zona
FROM tumbuhan t
JOIN kategori k ON k.id=t.kategori_id
LEFT JOIN tumbuhan_zona tz ON tz.tumbuhan_id=t.id
LEFT JOIN zona z ON z.id=tz.zona_id
GROUP BY t.id;
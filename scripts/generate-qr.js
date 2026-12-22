require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const QRCode = require('qrcode');
const db = require('../server/db');

const root = path.resolve(__dirname, '..');
const outputDir = path.join(root, 'public/qr');
const publicUrl = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');
const plants = db.prepare('SELECT kode FROM tumbuhan ORDER BY kode').all();
fs.mkdirSync(outputDir, { recursive: true });

(async () => {
  for (const plant of plants) {
    const url = `${publicUrl}/tumbuhan/${encodeURIComponent(plant.kode)}`;
    await QRCode.toFile(path.join(outputDir, `${plant.kode}.png`), url, {
      width: 720,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#263a2d', light: '#ffffff' }
    });
    console.log(`${plant.kode} -> ${url}`);
  }
  console.log(`${plants.length} QR code disimpan di public/qr/.`);
})().catch((error) => {
  console.error(`Pembuatan QR gagal: ${error.message}`);
  process.exitCode = 1;
}).finally(() => db.close());
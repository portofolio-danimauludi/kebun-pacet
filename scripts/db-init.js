require('dotenv').config();
process.umask(0o077);
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const databasePath = path.resolve(root, process.env.DB_PATH || './db/kebun_pacet.sqlite');
const sourcePath = path.join(root, 'kebun_pacet.sql');
const fallbackPath = path.join(root, 'db/sample.sql');

fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const isNewDatabase = !fs.existsSync(databasePath) || fs.statSync(databasePath).size === 0;
const database = new Database(databasePath);
database.pragma('foreign_keys = ON');
try { fs.chmodSync(databasePath, 0o600); } catch {}

try {
  if (isNewDatabase) {
    const seedPath = fs.existsSync(sourcePath) ? sourcePath : fallbackPath;
    database.exec(fs.readFileSync(seedPath, 'utf8'));
    console.log(`Database dimuat dari ${path.relative(root, seedPath)}.`);
  }

  const migrationsDir = path.join(root, 'db/migrations');
  const migrations = fs.readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
  for (const migration of migrations) database.exec(fs.readFileSync(path.join(migrationsDir, migration), 'utf8'));
  console.log(`Database siap: ${path.relative(root, databasePath)}`);
} catch (error) {
  console.error(`Inisialisasi database gagal: ${error.message}`);
  process.exitCode = 1;
} finally {
  database.close();
}
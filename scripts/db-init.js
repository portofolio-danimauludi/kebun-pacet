require('dotenv').config();
process.umask(0o077);
const fs = require('node:fs');
const path = require('node:path');
const {
  ensureDatabaseDirectory,
  openDatabase,
  resolveDatabaseConfig
} = require('../server/database-path');

const root = path.resolve(__dirname, '..');
const { path: databasePath, source } = resolveDatabaseConfig();
const sourcePath = path.join(root, 'kebun_pacet.sql');
const fallbackPath = path.join(root, 'db/sample.sql');

let database;
try {
  ensureDatabaseDirectory(databasePath);
  const isNewDatabase = !fs.existsSync(databasePath);
  database = openDatabase(databasePath);
  database.pragma('foreign_keys = ON');
  fs.chmodSync(databasePath, 0o600);

  if (isNewDatabase) {
    const seedPath = fs.existsSync(sourcePath) ? sourcePath : fallbackPath;
    database.exec(fs.readFileSync(seedPath, 'utf8'));
  }

  const migrationsDir = path.join(root, 'db/migrations');
  const migrations = fs.readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
  for (const migration of migrations) {
    if (migration === 'migrasi_002_taksonomi.sql') {
      const applyTaxonomy = database.transaction(() => {
        const columns = new Set(database.prepare('PRAGMA table_info(tumbuhan)').all().map((column) => column.name));
        const taxonomyColumns = ['kerajaan', 'divisi', 'kelas', 'ordo', 'genus', 'spesies'];
        const present = taxonomyColumns.filter((column) => columns.has(column));
        if (present.length === taxonomyColumns.length) {
          if (!columns.has('famili')) database.exec('ALTER TABLE tumbuhan ADD COLUMN famili TEXT');
          return;
        }
        if (present.length) throw new Error('Migrasi taksonomi terpasang sebagian; periksa skema tabel tumbuhan.');
        database.exec(fs.readFileSync(path.join(migrationsDir, migration), 'utf8'));
        if (!columns.has('famili')) database.exec('ALTER TABLE tumbuhan ADD COLUMN famili TEXT');
      });
      applyTaxonomy();
      continue;
    }
    database.exec(fs.readFileSync(path.join(migrationsDir, migration), 'utf8'));
  }
  console.log(`Database siap: ${databasePath} (sumber: ${source})`);
} catch (error) {
  console.error(`Inisialisasi database gagal: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (database) database.close();
}
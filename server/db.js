require('dotenv').config();
const fs = require('node:fs');
const {
  ensureDatabaseDirectory,
  openDatabase,
  resolveDatabaseConfig
} = require('./database-path');

const { path: databasePath, source } = resolveDatabaseConfig();
ensureDatabaseDirectory(databasePath);
const db = openDatabase(databasePath);
try {
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  fs.chmodSync(databasePath, 0o600);
} catch (error) {
  db.close();
  throw new Error(`Database tidak dapat disiapkan di ${databasePath}: ${error.message}`, { cause: error });
}

console.log(`Database siap: ${databasePath} (sumber: ${source})`);

module.exports = db;
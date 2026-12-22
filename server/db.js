require('dotenv').config();
const path = require('node:path');
const fs = require('node:fs');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const databasePath = path.resolve(root, process.env.DB_PATH || './db/kebun_pacet.sqlite');
fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const db = new Database(databasePath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
try { fs.chmodSync(databasePath, 0o600); } catch {}

module.exports = db;
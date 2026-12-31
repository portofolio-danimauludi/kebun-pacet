const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');

function resolveDatabaseConfig(env = process.env) {
  if (env.DB_PATH) {
    return { path: path.resolve(root, env.DB_PATH), source: 'DB_PATH' };
  }
  if (env.DATA_DIR) {
    return {
      path: path.resolve(root, env.DATA_DIR, 'kebun_pacet.sqlite'),
      source: 'DATA_DIR'
    };
  }
  return {
    path: path.resolve(root, './db/kebun_pacet.sqlite'),
    source: 'bawaan'
  };
}

function ensureDatabaseDirectory(databasePath) {
  const directory = path.dirname(databasePath);
  try {
    fs.mkdirSync(directory, { recursive: true });
    fs.accessSync(directory, fs.constants.W_OK | fs.constants.X_OK);
  } catch (error) {
    throw new Error(
      `Direktori database tidak dapat dibuat atau ditulis (${directory}): ${error.code || error.message}`,
      { cause: error }
    );
  }
}

function openDatabase(databasePath) {
  try {
    return new Database(databasePath);
  } catch (error) {
    throw new Error(`Database tidak dapat dibuka di ${databasePath}: ${error.message}`, { cause: error });
  }
}

module.exports = { ensureDatabaseDirectory, openDatabase, resolveDatabaseConfig };

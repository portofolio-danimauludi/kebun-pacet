const session = require('express-session');

class SQLiteSessionStore extends session.Store {
  constructor(db) {
    super();
    db.exec(`CREATE TABLE IF NOT EXISTS web_sessions (
      sid TEXT PRIMARY KEY,
      sess TEXT NOT NULL,
      expires INTEGER NOT NULL
    ); CREATE INDEX IF NOT EXISTS idx_web_sessions_expires ON web_sessions(expires);`);
    this.db = db;
    this.getStatement = db.prepare('SELECT sess,expires FROM web_sessions WHERE sid=?');
    this.setStatement = db.prepare('INSERT INTO web_sessions (sid,sess,expires) VALUES (?,?,?) ON CONFLICT(sid) DO UPDATE SET sess=excluded.sess,expires=excluded.expires');
    this.destroyStatement = db.prepare('DELETE FROM web_sessions WHERE sid=?');
    this.touchStatement = db.prepare('UPDATE web_sessions SET expires=? WHERE sid=?');
    this.cleanupStatement = db.prepare('DELETE FROM web_sessions WHERE expires<=?');
    this.cleanupTimer = setInterval(() => this.cleanupStatement.run(Date.now()), 15 * 60 * 1000);
    this.cleanupTimer.unref();
  }

  get(sid, callback) {
    try {
      const row = this.getStatement.get(sid);
      if (!row) return callback(null, null);
      if (row.expires <= Date.now()) {
        this.destroyStatement.run(sid);
        return callback(null, null);
      }
      callback(null, JSON.parse(row.sess));
    } catch (error) { callback(error); }
  }

  set(sid, value, callback = () => {}) {
    try {
      const expiry = value.cookie?.expires ? new Date(value.cookie.expires).getTime() : Date.now() + (value.cookie?.maxAge || 8 * 60 * 60 * 1000);
      this.setStatement.run(sid, JSON.stringify(value), expiry);
      callback(null);
    } catch (error) { callback(error); }
  }

  touch(sid, value, callback = () => {}) {
    try {
      const expiry = value.cookie?.expires ? new Date(value.cookie.expires).getTime() : Date.now() + (value.cookie?.maxAge || 8 * 60 * 60 * 1000);
      this.touchStatement.run(expiry, sid);
      callback(null);
    } catch (error) { callback(error); }
  }

  destroy(sid, callback = () => {}) {
    try { this.destroyStatement.run(sid); callback(null); }
    catch (error) { callback(error); }
  }
}

module.exports = SQLiteSessionStore;
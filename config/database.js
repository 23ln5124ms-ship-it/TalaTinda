const fs = require('fs');
const path = require('path');

const SCHEMA = path.join(__dirname, '..', 'database', 'schema.sql');

// Prefer better-sqlite3; fall back to Node's built-in sqlite (Node 22.5+) if it
// could not be installed/compiled on this machine.
function openRaw(file) {
  try {
    const Database = require('better-sqlite3');
    return new Database(file);
  } catch (err) {
    try {
      const { DatabaseSync } = require('node:sqlite');
      return new DatabaseSync(file);
    } catch (_) {
      throw err;
    }
  }
}

// Adds columns introduced after the first release to existing database files.
function migrate(db) {
  const cols = db.prepare('PRAGMA table_info(products)').all();
  if (!cols.some((c) => c.name === 'image')) db.exec('ALTER TABLE products ADD COLUMN image TEXT');
}

function createDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = openRaw(file);
  db.exec('PRAGMA foreign_keys = ON');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));
  migrate(db);
  return db;
}

let instance = null;
function getDb() {
  if (!instance) instance = createDb(process.env.DB_PATH || path.join(__dirname, '..', 'data', 'tindahan.db'));
  return instance;
}

// Runs fn inside one database transaction: everything is saved, or nothing is.
function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch (_) { /* already rolled back */ }
    throw err;
  }
}

module.exports = { createDb, getDb, transaction };

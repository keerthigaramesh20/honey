/**
 * HoneyChain — Database Setup (sql.js — pure JS SQLite)
 * sql.js runs SQLite entirely in JavaScript. No native compilation needed.
 * Database is loaded from / saved to disk as a binary file.
 */
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'honeychain.db');

let db = null;

// ── Persistence helpers ────────────────────────────────────────
function saveDb() {
  if (!db) return;
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.error('⚠️  DB save error:', err.message);
  }
}

// Auto-save every 30 seconds
setInterval(saveDb, 30000);
process.on('exit', saveDb);
process.on('SIGINT', () => { saveDb(); process.exit(0); });
process.on('SIGTERM', () => { saveDb(); process.exit(0); });

// ── Init (async — must be awaited at startup) ──────────────────
async function initDb() {
  if (db) return db;

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('📂 Loaded existing database from disk.');
  } else {
    db = new SQL.Database();
    console.log('🆕 Created new in-memory database.');
  }

  db.run('PRAGMA foreign_keys = ON;');
  createSchema();
  migrateSchema();
  saveDb();
  return db;
}

function createSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS farmers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      farmer_code TEXT UNIQUE NOT NULL,
      location TEXT NOT NULL,
      phone TEXT
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS hives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hive_code TEXT UNIQUE NOT NULL,
      farmer_id INTEGER NOT NULL,
      latitude REAL,
      longitude REAL,
      temperature REAL DEFAULT 32.0,
      humidity REAL DEFAULT 65.0,
      colony_status TEXT DEFAULT 'Healthy',
      disease_status TEXT DEFAULT 'Normal',
      last_inspection DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS honey_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT UNIQUE NOT NULL,
      hive_id INTEGER NOT NULL,
      farmer_id INTEGER NOT NULL,
      honey_type TEXT NOT NULL,
      flower_source TEXT NOT NULL,
      harvest_date DATE NOT NULL,
      quantity REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'LAB_PENDING',
      qr_token TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS lab_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL,
      moisture REAL,
      hmf REAL,
      sugar_profile TEXT,
      adulteration_status TEXT,
      result TEXT,
      lab_name TEXT,
      notes TEXT,
      tested_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS supply_chain_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL,
      actor_id INTEGER,
      event_type TEXT NOT NULL,
      location TEXT,
      description TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS blockchain_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_number INTEGER NOT NULL,
      batch_id INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      event_data TEXT NOT NULL,
      previous_hash TEXT NOT NULL,
      current_hash TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

// ── Migrations ──────────────────────────────────────────────────
// Adds columns to an already-existing database file without losing data.
// Safe to run every time the server starts — errors are swallowed if the
// column already exists (sql.js throws on a duplicate ALTER TABLE).
function migrateSchema() {
  const migrations = [
    "ALTER TABLE hives ADD COLUMN weight REAL DEFAULT 20.0",
    "ALTER TABLE hives ADD COLUMN frequency REAL DEFAULT 220.0"
  ];
  migrations.forEach(sql => {
    try { db.run(sql); } catch (e) { /* column already exists — ignore */ }
  });
}

// ── Query helpers ──────────────────────────────────────────────

/**
 * Run a SELECT and return ALL rows as plain objects.
 */
function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

/**
 * Run a SELECT and return the FIRST row (or null).
 */
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Execute INSERT / UPDATE / DELETE.
 * Returns { lastInsertRowid }.
 */
function run(sql, params = []) {
  db.run(sql, params);
  const result = db.exec('SELECT last_insert_rowid()');
  const lastInsertRowid = result.length > 0 ? result[0].values[0][0] : null;
  return { lastInsertRowid };
}

/**
 * Execute raw SQL (multi-statement schema setup, deletes, etc.)
 */
function exec(sql) {
  db.run(sql);
}

function getDb() {
  return db;
}

module.exports = { initDb, getDb, queryAll, queryOne, run, exec, saveDb };

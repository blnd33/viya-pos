import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','cashier')),
  password TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  barcode TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS items_barcode ON items(barcode) WHERE deleted = 0 AND barcode IS NOT NULL;
CREATE TABLE IF NOT EXISTS shifts (
  id INTEGER PRIMARY KEY,
  number INTEGER NOT NULL CHECK (number IN (1, 2)),
  business_date TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  opened_at INTEGER NOT NULL,
  opening_counts TEXT NOT NULL,
  opening_counted INTEGER NOT NULL,
  opening_expected INTEGER,
  closed_at INTEGER,
  closed_by INTEGER REFERENCES users(id),
  closing_counts TEXT,
  closing_counted INTEGER,
  closing_expected INTEGER,
  note TEXT NOT NULL DEFAULT ''
) STRICT;
-- There is one drawer, so the database itself allows only one open shift.
CREATE UNIQUE INDEX IF NOT EXISTS one_open_shift ON shifts((closed_at IS NULL)) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS shifts_date ON shifts(business_date);
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY,
  client_id TEXT NOT NULL UNIQUE,
  shift_id INTEGER NOT NULL REFERENCES shifts(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  sold_at INTEGER NOT NULL,
  hour TEXT NOT NULL,
  total INTEGER NOT NULL,
  received INTEGER NOT NULL,
  voided_at INTEGER,
  voided_by INTEGER REFERENCES users(id)
) STRICT;
CREATE INDEX IF NOT EXISTS sales_shift ON sales(shift_id);
CREATE TABLE IF NOT EXISTS sale_lines (
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  item_id INTEGER NOT NULL REFERENCES items(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS sale_lines_sale ON sale_lines(sale_id);
CREATE TABLE IF NOT EXISTS movements (
  id INTEGER PRIMARY KEY,
  client_id TEXT NOT NULL UNIQUE,
  shift_id INTEGER REFERENCES shifts(id),
  business_date TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('in','out')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS movements_shift ON movements(shift_id);
CREATE INDEX IF NOT EXISTS movements_date ON movements(business_date);
`;

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  return db;
}

/** Runs `fn` as one unit: either every write in it lands, or none do. */
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

import type { DatabaseSync } from 'node:sqlite';

// Versions are one-based indexes in this list. Append migrations, never replay a seed on upgrade.
const migrations = [
  `
    CREATE TABLE brands (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL
    ) STRICT;
    INSERT INTO brands VALUES ('filo', 'Filó Professional');

    CREATE TABLE categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sort INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE products (
      slug TEXT PRIMARY KEY,
      brand TEXT NOT NULL DEFAULT 'filo' REFERENCES brands(id),
      name TEXT NOT NULL,
      categoryId TEXT NOT NULL REFERENCES categories(id),
      line TEXT NOT NULL,
      task TEXT NOT NULL,
      description TEXT NOT NULL,
      ingredients TEXT NOT NULL,
      usage TEXT NOT NULL,
      visible INTEGER NOT NULL CHECK (visible IN (0,1)),
      sort INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE variants (
      sku TEXT PRIMARY KEY COLLATE NOCASE,
      product TEXT NOT NULL REFERENCES products(slug) ON UPDATE CASCADE ON DELETE CASCADE,
      volume TEXT NOT NULL,
      retail INTEGER CHECK (retail BETWEEN 0 AND 100000000),
      wholesale INTEGER CHECK (wholesale BETWEEN 0 AND 100000000),
      available INTEGER NOT NULL CHECK (available IN (0,1)),
      sort INTEGER NOT NULL,
      UNIQUE (product, sort)
    ) STRICT;

    CREATE TABLE product_images (
      product TEXT NOT NULL REFERENCES products(slug) ON UPDATE CASCADE ON DELETE CASCADE,
      path TEXT NOT NULL,
      sort INTEGER NOT NULL,
      PRIMARY KEY (product, sort),
      UNIQUE (product, path)
    ) STRICT;

    CREATE TABLE settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data TEXT NOT NULL CHECK (json_valid(data))
    ) STRICT;
  `,
];

function version(db: DatabaseSync) {
  return Number(db.prepare('PRAGMA user_version').get()?.user_version);
}

export function transaction<T>(db: DatabaseSync, write: boolean, work: () => T): T {
  db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

export function migrate(db: DatabaseSync, onCreate: () => void) {
  if (version(db) === migrations.length) return;
  transaction(db, true, () => {
    // Another server process may have initialized this file while we waited for the lock.
    const current = version(db);
    if (current > migrations.length) throw new Error('Для этой базы нужна более новая версия сайта.');
    for (let i = current; i < migrations.length; i++) {
      db.exec(migrations[i]);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    }
    if (!current) onCreate();
  });
}

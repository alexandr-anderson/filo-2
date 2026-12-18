import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// The app never mutates a photo after upload. Snapshot SQLite first, then its files.
export function copyMedia(source, target) {
  for (const dir of ['uploads', 'images']) {
    const from = join(source, dir);
    const to = join(target, dir);
    mkdirSync(to);
    if (!existsSync(from)) continue;
    if (!lstatSync(from).isDirectory()) throw new Error('Invalid media directory');
    for (const file of readdirSync(from, { withFileTypes: true })) {
      if (!file.isFile()) throw new Error('Expected flat media directories');
      copyFileSync(join(from, file.name), join(to, file.name));
    }
  }
}

export function signature(dir) {
  const files = ['filo.db'];
  for (const folder of ['uploads', 'images']) {
    const path = join(dir, folder);
    if (!lstatSync(path).isDirectory()) throw new Error('Invalid media directory');
    for (const name of readdirSync(path).sort()) files.push(folder + '/' + name);
  }
  const hash = createHash('sha256');
  for (const file of files) {
    const path = join(dir, file);
    if (!lstatSync(path).isFile()) throw new Error('Invalid snapshot entry');
    hash.update(JSON.stringify(file)).update(createHash('sha256').update(readFileSync(path)).digest());
  }
  return hash.digest('hex');
}

export function verifyDatabase(path) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (!db.prepare("SELECT 1 FROM settings WHERE id=1").get() ||
        db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
        db.prepare('PRAGMA foreign_key_check').get()) {
      throw new Error('SQLite integrity check failed');
    }
  } finally {
    db.close();
  }
}

import { backup, DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { argv, env, exit, umask } from 'node:process';
import { log } from 'node:console';
import { copyMedia, signature, verifyDatabase } from './backup-lib.mjs';

umask(0o077);
const dbPath = resolve(env.DATABASE_URL || './storage/filo.db');
const root = resolve(env.BACKUP_DIR || join(dirname(dbPath), 'backups'));
const hour = 3600000;
const stamp = date => 'filo-' + date.toISOString().replaceAll(':', '-');

function snapshots() {
  return readdirSync(root, { withFileTypes: true })
    .filter(f => f.isDirectory() && /^filo-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z$/.test(f.name))
    .map(f => f.name).filter(name => existsSync(join(root, name, 'sha256'))).sort();
}

async function create() {
  const name = stamp(new Date());
  const temp = join(root, '.' + name + '.partial');
  const target = join(temp, 'filo.db');
  mkdirSync(temp);
  const db = new DatabaseSync(dbPath, { readOnly: true, timeout: 5000 });
  try {
    await backup(db, target);
  } finally {
    db.close();
  }
  verifyDatabase(target);
  copyMedia(dirname(dbPath), temp);
  writeFileSync(join(temp, 'sha256'), signature(temp));
  renameSync(temp, join(root, name));
  log('Verified snapshot:', name);
}

mkdirSync(root, { recursive: true });
if (argv.includes('--check')) {
  const last = snapshots().at(-1);
  exit(last && last > stamp(new Date(Date.now() - 26 * hour)) ? 0 : 1);
}
if (!argv.includes('--daily')) {
  await create();
} else {
  for (;;) {
    const last = snapshots().at(-1);
    if (!last || last < stamp(new Date(Date.now() - 24 * hour))) {
      await create();
      // Keep at least 14 days. Never remove unrelated directories or partial runs.
      const oldest = stamp(new Date(Date.now() - 14 * 24 * hour));
      for (const name of snapshots()) {
        if (name < oldest) rmSync(join(root, name), { recursive: true });
      }
    }
    await sleep(15 * 60 * 1000);
  }
}

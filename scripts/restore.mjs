import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { argv, umask } from 'node:process';
import { log } from 'node:console';
import { copyMedia, signature, verifyDatabase } from './backup-lib.mjs';

if (argv.length !== 4) throw new Error('Usage: node scripts/restore.mjs SNAPSHOT EMPTY_DIRECTORY');
umask(0o077);
const source = resolve(argv[2]);
const target = resolve(argv[3]);
if (existsSync(target) && (!lstatSync(target).isDirectory() || readdirSync(target).length)) {
  throw new Error('Refusing to overwrite an existing file or nonempty directory');
}
const expected = readFileSync(join(source, 'sha256'), 'utf8');
if (signature(source) !== expected) throw new Error('Snapshot checksum mismatch');
verifyDatabase(join(source, 'filo.db'));

mkdirSync(target, { recursive: true });
copyMedia(source, target);
copyFileSync(join(source, 'filo.db'), join(target, 'filo.db'));
if (signature(target) !== expected) throw new Error('Restored files failed verification');
verifyDatabase(join(target, 'filo.db'));
log('Verified restored database and media:', target);

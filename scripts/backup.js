// Copies the live database to a dated file. Safe to run while the POS is in use.
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';

if (existsSync('.env')) process.loadEnvFile('.env');
const dir = process.env.DATA_DIR ?? 'data';
const target = process.argv[2] ?? join(dir, 'backups');
mkdirSync(target, { recursive: true });
const file = join(target, `viya-pos-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.db`);
await backup(new DatabaseSync(join(dir, 'viya-pos.db'), { readOnly: true }), file);
console.log(`Backup saved: ${file}`);

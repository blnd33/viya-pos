// Gives a user a new random password, for when the only admin forgot theirs.
// Usage on the server: npm run reset-password -- <username>
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '../src/db.js';
import { createServices } from '../src/services.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const username = process.argv[2];
const file = join(process.env.DATA_DIR ?? 'data', 'viya-pos.db');
if (!username || !existsSync(file)) {
  console.error(username ? `No database at ${file}. Check DATA_DIR.` : 'Usage: npm run reset-password -- <username>');
  process.exit(1);
}
const password = randomBytes(9).toString('base64url');
try {
  await createServices(openDb(file)).accounts.resetPassword(username, password);
  console.log(`New password for ${username} (shown once, change it after signing in): ${password}`);
} catch (err) {
  console.error(err.code === 'not_found' ? `No user called ${username}.` : err);
  process.exit(1);
}

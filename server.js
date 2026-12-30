import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from './src/db.js';
import { createServices } from './src/services.js';
import { createApp } from './src/app.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const { PORT = 3000, DATA_DIR = 'data', TIME_ZONE = 'Asia/Baghdad', ADMIN_USERNAME = 'admin', NODE_ENV } = process.env;

const db = openDb(join(DATA_DIR, 'viya-pos.db'));
const services = createServices(db, { timeZone: TIME_ZONE });

const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url');
if (await services.accounts.ensureAdmin({ username: ADMIN_USERNAME, password })) {
  console.log(`First start: created the super admin "${ADMIN_USERNAME}".`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Password (shown once, change it after signing in): ${password}`);
}

const server = createApp(services, { secure: NODE_ENV === 'production' })
  .listen(PORT, (err) => {
    if (err) throw err;
    console.log(`VIYA POS is running on http://localhost:${PORT}`);
  });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => { db.close(); process.exit(0); }));
}

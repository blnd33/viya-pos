import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createServices } from '../src/services.js';
import { createApp } from '../src/app.js';

const PW = 'test-only-pass-1';

async function start(t) {
  const clock = { t: Date.now() };
  const services = createServices(openDb(':memory:'), { now: () => clock.t, timeZone: 'Asia/Baghdad' });
  await services.accounts.ensureAdmin({ username: 'boss', password: PW });
  const server = createApp(services).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    return async (method, path, body, headers = {}) => {
      const res = await fetch(base + path, {
        method, headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const text = await res.text();
      let json; try { json = JSON.parse(text); } catch { json = null; }
      return { status: res.status, body: json, text, set, headers: res.headers };
    };
  };
  const admin = client();
  await admin('POST', '/api/login', { username: 'boss', password: PW });
  const user = (await admin('POST', '/api/users', { username: 'ali', name: 'Ali', role: 'cashier', password: PW })).body;
  const ali = client();
  await ali('POST', '/api/login', { username: 'ali', password: PW });
  return { client, admin, ali, user, clock };
}

test('nothing is readable without signing in', async (t) => {
  const { client } = await start(t);
  for (const p of ['/api/me', '/api/catalog', '/api/drawer', '/api/users', '/api/reports/summary']) {
    assert.equal((await client()('GET', p)).status, 401, p);
  }
});

test('cashiers are refused every admin route', async (t) => {
  const { ali } = await start(t);
  const q = '?from=2026-01-01&to=2026-01-01';
  for (const [m, p] of [['GET', '/api/users'], ['POST', '/api/users'], ['PUT', '/api/users/1'], ['POST', '/api/items'], ['PUT', '/api/items/1'],
    ['DELETE', '/api/items/1'], ['POST', '/api/categories'], ['PUT', '/api/categories/1'], ['DELETE', '/api/categories/1'], ['GET', '/api/reports/summary' + q],
    ['GET', '/api/reports/shifts' + q], ['GET', '/api/reports/shifts/1'], ['POST', '/api/sales/1/void']]) {
    assert.equal((await ali(m, p, m === 'GET' ? undefined : {})).status, 403, `${m} ${p}`);
  }
});

test('a whole shift works over HTTP and hides expected cash until counted', async (t) => {
  const { admin, ali } = await start(t);
  const cat = (await admin('POST', '/api/categories', { name_en: 'Food', name_ar: 'طعام' })).body;
  const item = (await admin('POST', '/api/items', { category_id: cat.id, name_en: 'Bun', name_ar: 'خبز', price: 750 })).body;
  assert.equal((await ali('POST', '/api/drawer/open', { number: 1, counts: { 1000: 1 } })).status, 200);
  const sale = await ali('POST', '/api/sales', { client_id: 'a', lines: [{ item_id: item.id, qty: 1 }], total: 750, received: 1000 });
  assert.equal(sale.body.change, 250);
  assert.equal((await ali('GET', '/api/drawer')).body.live, undefined);
  assert.equal((await admin('GET', '/api/drawer')).body.live.expected, 1750);
  assert.equal((await ali('POST', '/api/drawer/close', { counts: { 250: 7 } })).body.difference, 0);
});

test('repeated wrong passwords lock the account for that address, then expire', async (t) => {
  const { client, clock } = await start(t);
  const c = client();
  for (let i = 0; i < 5; i++) assert.equal((await c('POST', '/api/login', { username: 'ali', password: 'wrong' })).status, 401);
  assert.equal((await c('POST', '/api/login', { username: 'ali', password: PW })).status, 429);
  clock.t += 6 * 60_000;
  assert.equal((await c('POST', '/api/login', { username: 'ali', password: PW })).status, 200);
});

test('disabling a user or changing their password signs them out', async (t) => {
  const { admin, ali, user, client } = await start(t);
  await admin('PUT', `/api/users/${user.id}`, { password: 'another-test-pass' });
  assert.equal((await ali('GET', '/api/me')).status, 401);
  await admin('PUT', `/api/users/${user.id}`, { active: false });
  assert.equal((await client()('POST', '/api/login', { username: 'ali', password: 'another-test-pass' })).status, 401);
});

test('the last active admin cannot be removed', async (t) => {
  const { admin } = await start(t);
  const me = (await admin('GET', '/api/me')).body;
  for (const change of [{ active: false }, { role: 'cashier' }]) {
    const r = await admin('PUT', `/api/users/${me.id}`, change);
    assert.equal(r.body.error, 'last_admin');
  }
});

test('usernames are unique ignoring case, and passwords need 8 characters', async (t) => {
  const { admin } = await start(t);
  assert.equal((await admin('POST', '/api/users', { username: 'ALI', name: 'x', role: 'cashier', password: PW })).body.error, 'username_taken');
  assert.equal((await admin('POST', '/api/users', { username: 'new', name: 'x', role: 'cashier', password: 'short' })).body.error, 'weak_password');
});

test('session cookie is protected and password hashes never leave the server', async (t) => {
  const { client, admin } = await start(t);
  const r = await client()('POST', '/api/login', { username: 'boss', password: PW });
  assert.match(r.set, /HttpOnly/);
  assert.match(r.set, /SameSite=Strict/);
  assert.equal(/password|scrypt/.test(r.text + (await admin('GET', '/api/users')).text), false);
});

test('sign out ends the session', async (t) => {
  const { ali } = await start(t);
  await ali('POST', '/api/logout', {});
  assert.equal((await ali('GET', '/api/me')).status, 401);
});

test('broken JSON and unknown routes give clean errors', async (t) => {
  const { admin, client } = await start(t);
  assert.equal((await admin('GET', '/api/nope')).status, 404);
  const r = await client()('POST', '/api/login', { username: { a: 1 }, password: ['x'] });
  assert.equal(r.status, 401);
  assert.equal((await client()('GET', '/')).headers.get('content-security-policy')?.includes("default-src 'self'"), true);
});

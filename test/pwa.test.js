import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const read = (p) => readFileSync(join(PUBLIC, p));

/** Loads sw.js with a stand-in for the browser, and returns its handlers and cache. */
function loadWorker(fetchImpl) {
  const handlers = {};
  const store = new Map();
  const cache = {
    addAll: async (list) => { for (const u of list) store.set(u, `cached ${u}`); },
    put: async (req, res) => { store.set(new URL(req.url).pathname, res); },
  };
  const caches = {
    open: async () => cache, keys: async () => [], delete: async () => true,
    match: async (key) => store.get(typeof key === 'string' ? key : new URL(key.url).pathname),
  };
  const self = {
    location: { origin: 'https://pos.test' }, skipWaiting: async () => {}, clients: { claim: async () => {} },
    addEventListener: (type, fn) => { handlers[type] = fn; },
  };
  new Function('self', 'caches', 'fetch', read('sw.js').toString())(self, caches, fetchImpl);
  const request = async (path, { method = 'GET', mode = 'cors' } = {}) => {
    let answer;
    handlers.fetch({ request: { url: `https://pos.test${path}`, method, mode }, respondWith: (p) => { answer = p; }, waitUntil: () => {} });
    return answer && await answer;
  };
  const install = async () => { let p; handlers.install({ waitUntil: (x) => { p = x; } }); await p; };
  return { store, request, install };
}
const offline = async () => { throw new TypeError('offline'); };

test('the manifest names the app and its icons have the stated sizes', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, '/');
  for (const icon of m.icons) {
    const png = read(icon.src);
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
});

test('every file the screens need is saved for offline', async () => {
  const w = loadWorker(offline);
  await w.install();
  const needed = readdirSync(PUBLIC, { recursive: true }).map((f) => `/${f.replaceAll('\\', '/')}`)
    .filter((f) => statSync(join(PUBLIC, f)).isFile() && /\.(js|css|svg|woff2)$/.test(f) && f !== '/sw.js');
  for (const f of [...needed, '/']) assert.ok(w.store.has(f), `${f} is missing from sw.js`);
});

test('the app opens from the saved copy when offline', async () => {
  const w = loadWorker(offline);
  await w.install();
  assert.equal(await w.request('/', { mode: 'navigate' }), 'cached /');
  assert.equal(await w.request('/css/app.css'), 'cached /css/app.css');
});

test('a new version is used as soon as the server has it', async () => {
  const fresh = { ok: true, clone: () => 'new copy' };
  const w = loadWorker(async () => fresh);
  await w.install();
  assert.equal(await w.request('/css/app.css'), fresh);
  await new Promise((r) => setImmediate(r));
  assert.equal(w.store.get('/css/app.css'), 'new copy');
});

test('sales, cash and reports never touch the saved copy', async () => {
  const w = loadWorker(offline);
  await w.install();
  assert.equal(await w.request('/api/drawer'), undefined);
  assert.equal(await w.request('/api/sales', { method: 'POST' }), undefined);
});

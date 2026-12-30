import express from 'express';
import { fileURLToPath } from 'node:url';
import { check, PosError } from './errors.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const COOKIE = 'viya_session';

const token = (req) => (req.headers.cookie ?? '').split(/;\s*/)
  .find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export function createApp({ accounts, catalog, drawer, reports, today, timeZone }, { secure = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (secure) app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...(secure ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
    });
    next();
  });
  app.use(express.static(PUBLIC, { cacheControl: true, maxAge: 0 }));

  const api = express.Router();
  api.use(express.json({ limit: '100kb' }));
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  const cookie = { httpOnly: true, sameSite: 'strict', secure, path: '/' };
  const session = (user) => ({ ...user, today: today(), time_zone: timeZone });

  api.post('/login', async (req, res) => {
    const { username, password } = req.body ?? {};
    const r = await accounts.login({ username, password, address: req.ip });
    res.cookie(COOKIE, r.token, { ...cookie, maxAge: r.maxAge }).json(session(r.user));
  });

  api.use((req, res, next) => {
    req.user = accounts.fromToken(token(req));
    check(req.user, 'signed_out', 401);
    req.body ??= {};
    next();
  });
  const admin = (req, res, next) => { check(req.user.role === 'admin', 'forbidden', 403); next(); };
  const id = (req) => Number(req.params.id);

  api.post('/logout', (req, res) => { accounts.logout(token(req)); res.clearCookie(COOKIE, cookie).json({ ok: true }); });
  api.get('/me', (req, res) => res.json(session(req.user)));

  api.get('/catalog', (req, res) => res.json(catalog.list({ all: req.user.role === 'admin' && req.query.all === '1' })));
  api.get('/drawer', (req, res) => res.json(drawer.status(req.user)));
  api.post('/drawer/open', (req, res) => res.json(drawer.openShift(req.user, req.body)));
  api.post('/drawer/close', (req, res) => res.json(drawer.closeShift(req.user, req.body)));
  api.post('/drawer/move', (req, res) => res.json(drawer.move(req.user, req.body)));
  api.post('/sales', (req, res) => res.json(drawer.sell(req.user, req.body)));
  api.post('/sales/:id/void', admin, (req, res) => res.json(drawer.voidSale(req.user, id(req))));

  api.post('/categories', admin, (req, res) => res.json(catalog.saveCategory({ ...req.body, id: undefined })));
  api.put('/categories/:id', admin, (req, res) => res.json(catalog.saveCategory({ ...req.body, id: id(req) })));
  api.delete('/categories/:id', admin, (req, res) => { catalog.deleteCategory(id(req)); res.json({ ok: true }); });
  api.post('/items', admin, (req, res) => res.json(catalog.saveItem({ ...req.body, id: undefined })));
  api.put('/items/:id', admin, (req, res) => res.json(catalog.saveItem({ ...req.body, id: id(req) })));
  api.delete('/items/:id', admin, (req, res) => { catalog.deleteItem(id(req)); res.json({ ok: true }); });

  api.get('/users', admin, (req, res) => res.json(accounts.list()));
  api.post('/users', admin, async (req, res) => res.json(await accounts.create(req.body)));
  api.put('/users/:id', admin, async (req, res) => res.json(await accounts.update(id(req), req.body)));

  api.get('/reports/summary', admin, (req, res) => res.json(reports.summary(req.query.from, req.query.to)));
  api.get('/reports/shifts', admin, (req, res) => res.json(reports.shifts(req.query.from, req.query.to)));
  api.get('/reports/shifts/:id', admin, (req, res) => res.json(reports.shift(id(req))));

  api.use(() => { throw new PosError('not_found', 404); });
  app.use('/api', api);

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof PosError) return res.status(err.status).json({ error: err.code });
    if (err.type?.startsWith('entity.')) return res.status(400).json({ error: 'invalid_input' });
    console.error(err);
    res.status(500).json({ error: 'server_error' });
  });
  return app;
}

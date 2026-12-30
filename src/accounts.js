import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { tx } from './db.js';
import { check, isId, PosError, text } from './errors.js';

const scrypt = promisify(scryptCb);
const SESSION_MS = 16 * 60 * 60_000;
const LOCK_MS = 5 * 60_000;
const MAX_TRIES = 5;
// Every till at the institute shares one internet address, so this one is roomier.
const MAX_TRIES_PER_ADDRESS = 30;

const sha = (v) => createHash('sha256').update(v).digest('hex');

async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await scrypt(password, Buffer.from(salt, 'hex'), 64), Buffer.from(hash, 'hex'));
}
const publicUser = (u) => u && { id: u.id, username: u.username, name: u.name, role: u.role, active: !!u.active };

export function createAccounts({ db, now }) {
  const byId = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const failures = new Map();

  /** Counts a try before the slow password check, so parallel guesses cannot slip past the limit. */
  function countTry(key, max) {
    let f = failures.get(key);
    if (!f || now() > f.until) f = { count: 0, until: 0 };
    check(f.count < max, 'too_many_tries', 429);
    failures.set(key, { count: f.count + 1, until: now() + LOCK_MS });
  }
  const decoy = hashPassword(randomBytes(16).toString('hex'));

  function clean(input, { creating }) {
    const out = {};
    if (creating || input.username !== undefined) {
      out.username = text(input.username, 40);
      check(/^[\p{L}\p{N}._-]{2,40}$/u.test(out.username), 'invalid_username');
    }
    if (creating || input.name !== undefined) {
      out.name = text(input.name, 60);
      check(out.name, 'name_required');
    }
    if (creating || input.role !== undefined) {
      check(['admin', 'cashier'].includes(input.role));
      out.role = input.role;
    }
    if (input.active !== undefined) {
      check(typeof input.active === 'boolean');
      out.active = input.active ? 1 : 0;
    }
    if (creating || input.password) {
      check(typeof input.password === 'string' && input.password.length >= 8 && input.password.length <= 200, 'weak_password');
    }
    return out;
  }

  function unique(fn) {
    try {
      return fn();
    } catch (err) {
      if (/UNIQUE.*users\.username/.test(err.message)) throw new PosError('username_taken', 409);
      throw err;
    }
  }

  async function create(input) {
    const u = clean(input, { creating: true });
    const password = await hashPassword(input.password);
    const { lastInsertRowid } = unique(() => db
      .prepare('INSERT INTO users (username, name, role, password, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(u.username, u.name, u.role, password, now()));
    return publicUser(byId(lastInsertRowid));
  }

  return {
    create,

    list: () => db.prepare('SELECT * FROM users ORDER BY active DESC, role, name').all().map(publicUser),

    async update(id, input) {
      check(isId(id) && byId(id), 'not_found', 404);
      const change = clean(input, { creating: false });
      if (input.password) change.password = await hashPassword(input.password);
      return tx(db, () => {
        const next = { ...byId(id), ...change };
        unique(() => db.prepare('UPDATE users SET username=?, name=?, role=?, active=?, password=? WHERE id=?')
          .run(next.username, next.name, next.role, next.active, next.password, id));
        const admins = db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin' AND active = 1").get().n;
        check(admins > 0, 'last_admin', 409);
        if (change.password || !next.active) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
        return publicUser(next);
      });
    },

    /** For the person who runs the server, when the only admin forgot their password. */
    async resetPassword(username, password) {
      const user = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      check(user, 'not_found', 404);
      return this.update(user.id, { password, active: true });
    },

    /** Creates the first admin. Returns false when any user already exists. */
    async ensureAdmin({ username, password }) {
      if (db.prepare('SELECT 1 FROM users LIMIT 1').get()) return false;
      await create({ username, name: username, role: 'admin', password });
      return true;
    },

    async login({ username, password, address }) {
      const name = text(username, 40);
      const key = `${address}|${name.toLowerCase()}`;
      if (failures.size > 1000) for (const [k, f] of failures) if (now() > f.until) failures.delete(k);
      countTry(key, MAX_TRIES);
      countTry(address, MAX_TRIES_PER_ADDRESS);

      const user = name && db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').get(name);
      const ok = await verifyPassword(typeof password === 'string' ? password.slice(0, 200) : '', user ? user.password : await decoy);
      check(user && ok, 'wrong_login', 401);

      failures.delete(key);
      failures.get(address).count--;
      const token = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha(token), user.id, now() + SESSION_MS);
      return { token, maxAge: SESSION_MS, user: publicUser(user) };
    },

    fromToken(token) {
      if (!token) return null;
      return publicUser(db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`).get(sha(token), now()));
    },

    logout: (token) => { if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token)); },
  };
}

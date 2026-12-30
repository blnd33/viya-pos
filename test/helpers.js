import { openDb } from '../src/db.js';
import { createServices } from '../src/services.js';

/** Real services on an in-memory database, with a clock the test controls. */
export function setup(start = '2026-03-10T06:00:00Z') {
  const clock = { t: Date.parse(start) };
  const db = openDb(':memory:');
  const s = createServices(db, { now: () => clock.t, timeZone: 'Asia/Baghdad' });
  const at = (iso) => { clock.t = Date.parse(iso); };
  const user = (username, role = 'cashier') => {
    const { lastInsertRowid } = db
      .prepare("INSERT INTO users (username, name, role, password, created_at) VALUES (?, ?, ?, 'x', 0)")
      .run(username, username, role);
    return { id: Number(lastInsertRowid), username, name: username, role };
  };
  const admin = user('boss', 'admin');
  const ali = user('ali');
  const sara = user('sara');
  const cat = s.catalog.saveCategory({ name_en: 'Drinks', name_ar: 'مشروبات' });
  const tea = s.catalog.saveItem({ category_id: cat.id, name_en: 'Tea', name_ar: 'شاي', price: 500 });
  const water = s.catalog.saveItem({ category_id: cat.id, name_en: 'Water', name_ar: 'ماء', price: 250 });
  let n = 0;
  const sell = (u, item, qty = 1, extra = {}) => s.drawer.sell(u, {
    client_id: `sale-${++n}`, lines: [{ item_id: item.id, qty }],
    total: item.price * qty, received: item.price * qty, ...extra,
  });
  return { ...s, db, at, user, admin, ali, sara, cat, tea, water, sell };
}

export const code = (c) => (e) => e.code === c;

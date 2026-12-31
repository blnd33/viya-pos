// Runs the POS with made-up data in its own folder, to try it or show it. Never touches real data.
import { rmSync } from 'node:fs';
import { openDb } from '../src/db.js';
import { createServices } from '../src/services.js';
import { createApp } from '../src/app.js';

const PORT = process.argv[2] ?? process.env.PORT ?? 3100;
// One folder per port, so two demos can run side by side.
const DIR = `data/demo-${Number(PORT)}`;
const DEMO_PASSWORD = 'viya-demo-2026';

rmSync(DIR, { recursive: true, force: true });
const db = openDb(`${DIR}/demo.db`);
let clock = 0;
const past = createServices(db, { now: () => clock });
await past.accounts.ensureAdmin({ username: 'admin', password: DEMO_PASSWORD });
const admin = past.accounts.list()[0];
const [ahmed, sara] = await Promise.all([['ahmed', 'Ahmed'], ['sara', 'Sara']]
  .map(([username, name]) => past.accounts.create({ username, name, role: 'cashier', password: DEMO_PASSWORD })));

const MENU = [
  ['Food', 'طعام', [['Falafel sandwich', 'سندويش فلافل', 1000], ['Chicken sandwich', 'سندويش دجاج', 2500], ['Cheese pastry', 'فطيرة جبن', 750], ['Burger', 'برغر', 3000], ['Pizza slice', 'قطعة بيتزا', 1500], ['French fries', 'بطاطا مقلية', 1500]]],
  ['Drinks', 'مشروبات', [['Tea', 'شاي', 250], ['Coffee', 'قهوة', 1000], ['Water', 'ماء', 250], ['Orange juice', 'عصير برتقال', 1500], ['Cola', 'كولا', 500], ['Ayran', 'لبن عيران', 500]]],
  ['Snacks', 'وجبات خفيفة', [['Potato chips', 'شيبس', 500], ['Chocolate bar', 'شوكولاتة', 750], ['Biscuits', 'بسكويت', 500]]],
  ['Market', 'ماركت', [['Notebook', 'دفتر', 1500], ['Blue pen', 'قلم أزرق', 250, '6901234567892'], ['Tissues', 'مناديل ورقية', 1000]]],
];
const items = MENU.flatMap(([en, ar, list]) => {
  const c = past.catalog.saveCategory({ name_en: en, name_ar: ar });
  return list.map(([name_en, name_ar, price, barcode]) => past.catalog.saveItem({ category_id: c.id, name_en, name_ar, price, barcode }));
});

// A fixed sequence, so every demo looks the same.
let seed = 7;
const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
const toNotes = (amount) => {
  const counts = {};
  for (const n of [25000, 10000, 5000, 1000, 500, 250]) { if (amount >= n) counts[n] = Math.floor(amount / n); amount %= n; }
  return counts;
};
let id = 0;
let left = 50000;
const midnight = Date.parse(`${new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00+03:00`);
db.exec('PRAGMA synchronous = OFF');
for (let day = 45; day >= 1; day--) {
  const start = midnight - day * 86_400_000;
  if (new Date(start + 12 * 3600_000).getUTCDay() === 5) continue; // Closed on Fridays
  for (const [number, user, from] of [[1, ahmed, 8], [2, sara, 14]]) {
    clock = start + from * 3600_000;
    past.drawer.openShift(user, { number, counts: toNotes(left) });
    let sum = left;
    for (let i = 0, n = 10 + random(14); i < n; i++) {
      clock += (60 + random(1000)) * 1000;
      const lines = [...new Set(Array.from({ length: 1 + random(3) }, () => items[random(items.length)]))].map((x) => ({ x, qty: 1 + random(3) }));
      const total = lines.reduce((a, l) => a + l.x.price * l.qty, 0);
      past.drawer.sell(user, { client_id: `d${id++}`, lines: lines.map((l) => ({ item_id: l.x.id, qty: l.qty })), total, received: total });
      sum += total;
    }
    if (random(4) === 0) { past.drawer.move(user, { client_id: `d${id++}`, type: 'out', amount: 15000, reason: 'Bread supplier' }); sum -= 15000; }
    const slip = [0, 0, 0, 0, -500, 0, 250, 0][random(8)];
    clock = start + (from + 6) * 3600_000 - 60_000;
    left = sum + slip;
    past.drawer.closeShift(user, { counts: toNotes(left) });
  }
  clock += 30_000;
  past.drawer.move(admin, { client_id: `d${id++}`, type: 'out', amount: left - 50000, reason: 'Taken to the safe' });
  left = 50000;
}

createApp(createServices(db)).listen(PORT, '127.0.0.1', (err) => {
  if (err) throw err;
  console.log(`Demo on http://localhost:${PORT}  users: admin, ahmed, sara  password: ${DEMO_PASSWORD}`);
});

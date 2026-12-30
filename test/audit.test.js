import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, code } from './helpers.js';

test('random weeks: every total agrees with an independent calculation', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let r = seed * 7919;
    const rnd = (n) => { r = (r * 48271) % 2147483647; return r % n; };
    const x = setup();
    const { drawer, reports, admin, tea, water } = x;
    const book = { sales: 0, count: 0, voided: 0, in: 0, out: 0, short: 0, over: 0 };
    let cash = null; // What is really expected in the drawer, tracked by hand.
    let id = 0;
    const move = (user) => {
      const type = rnd(2) ? 'in' : 'out';
      const amount = 250 * (1 + rnd(20));
      drawer.move(user, { client_id: `m${id++}`, type, amount, reason: 'x' });
      cash += type === 'in' ? amount : -amount;
      book[type] += amount;
    };
    const gap = (d) => { if (d < 0) book.short -= d; if (d > 0) book.over += d; };
    for (let day = 0; day < 7; day++) for (const n of [1, 2]) {
      x.at(new Date(Date.UTC(2026, 2, 10 + day, n === 1 ? 5 : 12)).toISOString());
      const user = rnd(2) ? x.ali : x.sara;
      const opening = 250 * rnd(200);
      const o = drawer.openShift(user, { number: n, counts: { 250: opening / 250 } });
      assert.equal(o.expected, cash);
      if (cash !== null) gap(opening - cash);
      cash = opening;
      for (let i = rnd(12); i > 0; i--) {
        const item = rnd(2) ? tea : water;
        const qty = 1 + rnd(4);
        const s = x.sell(rnd(5) ? user : admin, item, qty);
        if (rnd(6) === 0) { drawer.voidSale(admin, s.id); book.voided += s.total; } else { cash += s.total; book.sales += s.total; book.count++; }
        if (rnd(4) === 0) move(user);
      }
      assert.equal(drawer.status(admin).live.expected, cash);
      const counted = Math.max(0, cash + 250 * (rnd(5) - 2));
      const c = drawer.closeShift(user, { counts: { 250: counted / 250 } });
      assert.equal(c.expected, cash);
      gap(counted - cash);
      cash = counted;
      if (rnd(3) === 0) { x.at(new Date(Date.UTC(2026, 2, 10 + day, n === 1 ? 11 : 18)).toISOString()); move(admin); }
      assert.equal(drawer.status(admin).balance, cash);
    }
    const s = reports.summary('2026-03-01', '2026-03-31');
    assert.deepEqual(
      { sales: s.total, count: s.count, voided: s.voided_total, in: s.cash_in, out: s.cash_out, short: s.short, over: s.over }, book);
    for (const k of ['series', 'by_category', 'items', 'by_cashier', 'by_shift']) {
      assert.equal(s[k].reduce((a, p) => a + p.total, 0), book.sales, k);
    }
  }
});

test('a closing count sent again after a dropped connection gives the same result', () => {
  const { drawer, ali, tea, sell } = setup();
  const { shift_id } = drawer.openShift(ali, { number: 1, counts: {} });
  sell(ali, tea);
  const first = drawer.closeShift(ali, { shift_id, counts: { 250: 1 } });
  assert.deepEqual(drawer.closeShift(ali, { shift_id, counts: { 250: 1 } }), first);
  assert.throws(() => drawer.closeShift(ali, { shift_id, counts: { 500: 1 } }), code('shift_closed'));
});

test('an opening count sent again after a dropped connection gives the same result', () => {
  const { drawer, ali, sara } = setup();
  const count = { number: 1, counts: { 5000: 1 } };
  const first = drawer.openShift(ali, count);
  assert.deepEqual(drawer.openShift(ali, count), first);
  assert.throws(() => drawer.openShift(ali, { number: 1, counts: {} }), code('shift_already_open'));
  assert.throws(() => drawer.openShift(sara, count), code('shift_already_open'));
});

test('an old screen cannot close a newer shift', () => {
  const { drawer, admin, ali, sara } = setup();
  const old = drawer.openShift(ali, { number: 1, counts: {} }).shift_id;
  drawer.closeShift(ali, { shift_id: old, counts: {} });
  drawer.openShift(sara, { number: 2, counts: {} });
  assert.throws(() => drawer.closeShift(admin, { shift_id: old, counts: { 250: 1 } }), code('shift_closed'));
  assert.equal(drawer.status(admin).shift.user_name, 'sara');
});

test('an unconfirmed sale can be confirmed by the next person to sign in on the till', () => {
  const { drawer, admin, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  const a = sell(ali, tea, 1, { client_id: 'dropped' });
  assert.equal(sell(admin, tea, 1, { client_id: 'dropped' }).id, a.id);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, code } from './helpers.js';

test('a count that equals opening cash plus sales is correct', () => {
  const { drawer, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: { 5000: 2 } });
  sell(ali, tea, 3);
  const r = drawer.closeShift(ali, { counts: { 10000: 1, 500: 3 } });
  assert.equal(r.expected, 11500);
  assert.equal(r.counted, 11500);
  assert.equal(r.difference, 0);
});

test('missing cash is reported as a negative difference', () => {
  const { drawer, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: { 5000: 1 } });
  sell(ali, tea, 2);
  assert.equal(drawer.closeShift(ali, { counts: { 5000: 1 } }).difference, -1000);
});

test('cash in and cash out change the expected amount', () => {
  const { drawer, ali } = setup();
  drawer.openShift(ali, { number: 1, counts: { 10000: 1 } });
  drawer.move(ali, { client_id: 'm1', type: 'out', amount: 3000, reason: 'Bread' });
  drawer.move(ali, { client_id: 'm2', type: 'in', amount: 1000, reason: 'Change' });
  assert.equal(drawer.closeShift(ali, { counts: { 1000: 8 } }).difference, 0);
});

test('a retried cash movement is recorded once', () => {
  const { drawer, ali } = setup();
  drawer.openShift(ali, { number: 1, counts: { 10000: 1 } });
  const m = { client_id: 'm1', type: 'out', amount: 3000, reason: 'Bread' };
  drawer.move(ali, m);
  drawer.move(ali, m);
  assert.equal(drawer.closeShift(ali, { counts: {} }).expected, 7000);
});

test('cash can go in and out without a reason', () => {
  const { drawer, ali } = setup();
  drawer.openShift(ali, { number: 1, counts: { 10000: 1 } });
  drawer.move(ali, { client_id: 'm1', type: 'out', amount: 3000, reason: '' });
  drawer.move(ali, { client_id: 'm2', type: 'in', amount: 1000 });
  assert.equal(drawer.closeShift(ali, { counts: {} }).expected, 8000);
});

test('a voided sale leaves the expected amount', () => {
  const { drawer, admin, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  const sale = sell(ali, tea, 2);
  sell(ali, tea, 1);
  drawer.voidSale(admin, sale.id);
  assert.throws(() => drawer.voidSale(admin, sale.id), code('already_voided'));
  assert.equal(drawer.closeShift(ali, { counts: { 500: 1 } }).difference, 0);
});

test('cashiers cannot void and closed shifts cannot be changed', () => {
  const { drawer, admin, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  const sale = sell(ali, tea);
  assert.throws(() => drawer.voidSale(ali, sale.id), code('forbidden'));
  drawer.closeShift(ali, { counts: { 500: 1 } });
  assert.throws(() => drawer.voidSale(admin, sale.id), code('shift_closed'));
});

test('the second shift opening count is checked against what the first left', () => {
  const { drawer, ali, sara } = setup();
  const first = drawer.openShift(ali, { number: 1, counts: { 10000: 1 } });
  assert.equal(first.expected, null);
  drawer.closeShift(ali, { counts: { 10000: 1 } });
  const second = drawer.openShift(sara, { number: 2, counts: { 5000: 1 } });
  assert.equal(second.expected, 10000);
  assert.equal(second.difference, -5000);
});

test('cash the admin takes between shifts is not blamed on the next cashier', () => {
  const { drawer, admin, ali, sara } = setup();
  drawer.openShift(ali, { number: 1, counts: { 50000: 1 } });
  drawer.closeShift(ali, { counts: { 50000: 1 } });
  assert.throws(() => drawer.move(sara, { client_id: 'x', type: 'out', amount: 250, reason: 'a' }), code('no_open_shift'));
  drawer.move(admin, { client_id: 'y', type: 'out', amount: 40000, reason: 'Safe' });
  assert.equal(drawer.status(admin).balance, 10000);
  assert.equal(drawer.openShift(sara, { number: 2, counts: { 10000: 1 } }).difference, 0);
});

test('only one shift can be open', () => {
  const { drawer, ali, sara } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  assert.throws(() => drawer.openShift(sara, { number: 2, counts: {} }), code('shift_already_open'));
});

test('another cashier cannot sell on or close a shift, but the admin can close it', () => {
  const { drawer, admin, ali, sara, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  assert.throws(() => sell(sara, tea), code('not_your_shift'));
  assert.throws(() => drawer.closeShift(sara, { counts: {} }), code('not_your_shift'));
  assert.equal(drawer.closeShift(admin, { counts: {} }).difference, 0);
});

test('a cashier never sees expected cash or sales totals while the shift is open', () => {
  const { drawer, admin, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: { 5000: 1 } });
  sell(ali, tea, 2);
  const seen = drawer.status(ali);
  assert.equal(seen.shift.mine, true);
  assert.equal('live' in seen, false);
  assert.equal('balance' in seen, false);
  assert.equal(JSON.stringify(seen).includes('6000'), false);
  assert.deepEqual(drawer.status(admin).live, {
    sales_total: 1000, sales_count: 1, cash_in: 0, cash_out: 0, expected: 6000,
  });
});

test('a retried sale is recorded once', () => {
  const { drawer, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  const a = sell(ali, tea, 1, { client_id: 'same' });
  const b = sell(ali, tea, 1, { client_id: 'same' });
  assert.equal(a.id, b.id);
  assert.equal(drawer.closeShift(ali, { counts: {} }).expected, 500);
});

test('change is worked out from the cash received', () => {
  const { drawer, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  assert.equal(sell(ali, tea, 3, { received: 5000 }).change, 3500);
  assert.throws(() => sell(ali, tea, 3, { received: 1000 }), code('not_enough_cash'));
});

test('a sale is refused when the price changed since the screen loaded', () => {
  const { drawer, catalog, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  catalog.saveItem({ ...tea, price: 750 });
  assert.throws(() => sell(ali, tea), code('prices_changed'));
});

test('bad quantities, hidden items and no shift are refused', () => {
  const { drawer, catalog, ali, tea, water, sell } = setup();
  assert.throws(() => sell(ali, tea), code('no_open_shift'));
  drawer.openShift(ali, { number: 1, counts: {} });
  for (const qty of [0, -1, 1.5, '2', 1e9]) assert.throws(() => sell(ali, tea, qty), code('invalid_input'));
  assert.throws(() => drawer.sell(ali, { client_id: 'e', lines: [], total: 0, received: 0 }), code('invalid_input'));
  catalog.saveItem({ ...water, active: false });
  assert.throws(() => sell(ali, water), code('item_unavailable'));
});

test('counts must use real notes and whole quantities', () => {
  const { drawer, ali } = setup();
  for (const counts of [{ 300: 1 }, { 250: -1 }, { 250: 1.5 }, { 250: '1' }, null, [1]]) {
    assert.throws(() => drawer.openShift(ali, { number: 1, counts }), code('invalid_input'));
  }
  assert.throws(() => drawer.openShift(ali, { number: 3, counts: {} }), code('invalid_input'));
});

test('the counted money can be typed as one total', () => {
  const { drawer, db, ali, tea, sell } = setup();
  const start = drawer.openShift(ali, { number: 1, counted: 50000 });
  assert.equal(start.counted, 50000);
  sell(ali, tea, 2);
  const end = drawer.closeShift(ali, { shift_id: start.shift_id, counted: 50750 });
  assert.deepEqual([end.counted, end.expected, end.difference], [50750, 51000, -250]);
  assert.equal(db.prepare('SELECT closing_counts FROM shifts').get().closing_counts, '{}');
  // The next shift is compared with the typed total. An empty drawer is a valid count.
  assert.equal(drawer.openShift(ali, { number: 2, counted: 0 }).difference, -50750);
});

test('a typed total must be real money and cannot be mixed with notes', () => {
  const { drawer, ali } = setup();
  for (const counted of [-250, 100, 250.5, '500', null, 1e12]) {
    assert.throws(() => drawer.openShift(ali, { number: 1, counted }), code('invalid_amount'));
  }
  assert.throws(() => drawer.openShift(ali, { number: 1, counted: 500, counts: { 500: 1 } }), code('invalid_input'));
});

test('a repeated typed count must be the same total', () => {
  const { drawer, ali } = setup();
  const first = drawer.openShift(ali, { number: 1, counted: 5000 });
  assert.deepEqual(drawer.openShift(ali, { number: 1, counted: 5000 }), first);
  assert.throws(() => drawer.openShift(ali, { number: 1, counted: 6000 }), code('shift_already_open'));
  const { shift_id } = first;
  const end = drawer.closeShift(ali, { shift_id, counted: 5000 });
  assert.deepEqual(drawer.closeShift(ali, { shift_id, counted: 5000 }), end);
  assert.throws(() => drawer.closeShift(ali, { shift_id, counted: 6000 }), code('shift_closed'));
});

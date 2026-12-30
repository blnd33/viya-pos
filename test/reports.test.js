import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, code } from './helpers.js';

function twoDays() {
  const x = setup('2026-03-10T06:00:00Z');
  x.drawer.openShift(x.ali, { number: 1, counts: {} });
  x.sell(x.ali, x.tea, 2);            // 1000 at 09:00 Baghdad
  x.drawer.closeShift(x.ali, { counts: { 500: 1 } }); // 500 short
  x.at('2026-03-10T20:00:00Z');
  x.drawer.openShift(x.sara, { number: 2, counts: { 500: 1 } });
  x.at('2026-03-10T22:30:00Z');       // 01:30 on the 11th in Baghdad
  x.sell(x.sara, x.water, 1);         // 250, still belongs to the 10th
  x.drawer.closeShift(x.sara, { counts: { 500: 1, 250: 1 } });
  x.at('2026-04-02T06:00:00Z');
  x.drawer.openShift(x.ali, { number: 1, counts: { 500: 1, 250: 1 } });
  x.sell(x.ali, x.tea, 1);            // 500
  const v = x.sell(x.ali, x.tea, 5);
  x.drawer.voidSale(x.admin, v.id);
  return x;
}

test('a day report totals its two shifts, including sales after midnight', () => {
  const r = twoDays().reports.summary('2026-03-10', '2026-03-10');
  assert.equal(r.total, 1250);
  assert.equal(r.count, 2);
  assert.deepEqual([r.short, r.over], [500, 0]);
  assert.equal(r.unit, 'hour');
  assert.equal(r.series.find((p) => p.key === '09').total, 1000);
  assert.equal(r.series.at(-1).key, '01');
  assert.deepEqual(r.by_shift.map((s) => [s.number, s.total]), [[1, 1000], [2, 250]]);
});

test('short and over never cancel out, and gaps found at opening count too', () => {
  const { drawer, reports, ali, sara } = setup();
  drawer.openShift(ali, { number: 1, counts: { 1000: 5 } });
  drawer.closeShift(ali, { counts: { 1000: 4 } });            // 1000 short at closing
  drawer.openShift(sara, { number: 2, counts: { 1000: 3 } }); // 1000 short at opening
  drawer.closeShift(sara, { counts: { 1000: 5 } });           // 2000 over at closing
  const r = reports.summary('2026-03-10', '2026-03-10');
  assert.deepEqual([r.short, r.over], [2000, 2000]);
});

test('voided sales are counted apart from the total', () => {
  const r = twoDays().reports.summary('2026-04-01', '2026-04-30');
  assert.equal(r.total, 500);
  assert.equal(r.voided_total, 2500);
  assert.equal(r.voided_count, 1);
  assert.equal(r.unit, 'day');
  assert.equal(r.series.length, 30);
});

test('a year report has twelve months that add up to the total', () => {
  const r = twoDays().reports.summary('2026-01-01', '2026-12-31');
  assert.equal(r.unit, 'month');
  assert.equal(r.series.length, 12);
  assert.equal(r.series.reduce((a, p) => a + p.total, 0), 1750);
  assert.equal(r.total, 1750);
  for (const k of ['by_category', 'items', 'by_cashier', 'by_shift']) {
    assert.equal(r[k].reduce((a, p) => a + p.total, 0), 1750, k);
  }
});

test('shifts list shows counted, expected and difference', () => {
  const { reports } = twoDays();
  const rows = reports.shifts('2026-03-10', '2026-03-10');
  assert.deepEqual(rows.map((s) => [s.number, s.closing_counted, s.closing_expected, s.closing_difference]), [[2, 750, 750, 0], [1, 500, 1000, -500]]);
  const d = reports.shift(rows[1].id);
  assert.equal(d.sales.length, 1);
  assert.equal(d.sales[0].lines[0].qty, 2);
  assert.deepEqual(d.closing_counts, { 500: 1 });
});

test('invalid or reversed dates are refused', () => {
  const { reports } = setup();
  assert.throws(() => reports.summary('2026-02-30', '2026-03-01'), code('invalid_dates'));
  assert.throws(() => reports.summary('2026-03-02', '2026-03-01'), code('invalid_dates'));
  assert.throws(() => reports.summary('x', undefined), code('invalid_dates'));
});

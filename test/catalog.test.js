import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, code } from './helpers.js';

test('price must be a positive multiple of 250', () => {
  const { catalog, tea } = setup();
  for (const price of [0, -250, 300, 250.5, '500']) {
    assert.throws(() => catalog.saveItem({ ...tea, price }), code('invalid_price'));
  }
});

test('one language is enough and fills the other', () => {
  const { catalog, cat } = setup();
  const item = catalog.saveItem({ category_id: cat.id, name_en: '', name_ar: 'خبز', price: 250 });
  assert.equal(item.name_en, 'خبز');
  assert.throws(() => catalog.saveItem({ category_id: cat.id, name_en: ' ', name_ar: '', price: 250 }), code('name_required'));
});

test('two items cannot share a barcode', () => {
  const { catalog, tea, water } = setup();
  catalog.saveItem({ ...tea, barcode: '123' });
  assert.throws(() => catalog.saveItem({ ...water, barcode: '123' }), code('barcode_taken'));
});

test('a category with items cannot be deleted', () => {
  const { catalog, cat, tea, water } = setup();
  assert.throws(() => catalog.deleteCategory(cat.id), code('category_not_empty'));
  catalog.deleteItem(tea.id);
  catalog.deleteItem(water.id);
  catalog.deleteCategory(cat.id);
  assert.deepEqual(catalog.list({ all: true }), { categories: [], items: [] });
});

test('hidden items are listed for the admin only', () => {
  const { catalog, tea } = setup();
  catalog.saveItem({ ...tea, active: false });
  assert.equal(catalog.list({ all: true }).items.length, 2);
  assert.equal(catalog.list().items.length, 1);
});

test('deleting an item keeps its past sales in reports', () => {
  const { catalog, drawer, reports, ali, tea, sell } = setup();
  drawer.openShift(ali, { number: 1, counts: {} });
  sell(ali, tea, 2);
  catalog.deleteItem(tea.id);
  assert.equal(reports.summary('2026-03-10', '2026-03-10').items[0].name_en, 'Tea');
});

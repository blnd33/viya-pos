import { check, isId, PosError, text } from './errors.js';
import { isAmount } from './money.js';

const names = (input) => {
  const en = text(input.name_en, 80);
  const ar = text(input.name_ar, 80);
  check(en || ar, 'name_required');
  return [en || ar, ar || en];
};
const publicItem = (i) => ({
  id: i.id, category_id: i.category_id, name_en: i.name_en, name_ar: i.name_ar,
  price: i.price, barcode: i.barcode, active: !!i.active,
});

export function createCatalog({ db }) {
  const category = (id) => isId(id) && db.prepare('SELECT id, name_en, name_ar FROM categories WHERE id = ? AND deleted = 0').get(id);
  const item = (id) => isId(id) && db.prepare('SELECT * FROM items WHERE id = ? AND deleted = 0').get(id);

  return {
    /** Items on sale; with `all`, hidden ones too. */
    list: ({ all = false } = {}) => ({
      categories: db.prepare('SELECT id, name_en, name_ar FROM categories WHERE deleted = 0 ORDER BY id').all(),
      items: db.prepare(`SELECT * FROM items WHERE deleted = 0 ${all ? '' : 'AND active = 1'} ORDER BY id`).all().map(publicItem),
    }),

    saveCategory(input) {
      const [en, ar] = names(input);
      if (input.id === undefined) {
        return category(Number(db.prepare('INSERT INTO categories (name_en, name_ar) VALUES (?, ?)').run(en, ar).lastInsertRowid));
      }
      check(category(input.id), 'not_found', 404);
      db.prepare('UPDATE categories SET name_en = ?, name_ar = ? WHERE id = ?').run(en, ar, input.id);
      return category(input.id);
    },

    deleteCategory(id) {
      check(category(id), 'not_found', 404);
      check(!db.prepare('SELECT 1 FROM items WHERE category_id = ? AND deleted = 0').get(id), 'category_not_empty', 409);
      db.prepare('UPDATE categories SET deleted = 1 WHERE id = ?').run(id);
    },

    saveItem(input) {
      const [en, ar] = names(input);
      check(isAmount(input.price), 'invalid_price');
      check(category(input.category_id), 'category_required');
      const barcode = text(input.barcode, 60) || null;
      const active = input.active === false ? 0 : 1;
      if (input.id !== undefined) check(item(input.id), 'not_found', 404);
      try {
        if (input.id === undefined) {
          const r = db.prepare('INSERT INTO items (category_id, name_en, name_ar, price, barcode, active) VALUES (?, ?, ?, ?, ?, ?)')
            .run(input.category_id, en, ar, input.price, barcode, active);
          return publicItem(item(Number(r.lastInsertRowid)));
        }
        db.prepare('UPDATE items SET category_id=?, name_en=?, name_ar=?, price=?, barcode=?, active=? WHERE id=?')
          .run(input.category_id, en, ar, input.price, barcode, active, input.id);
        return publicItem(item(input.id));
      } catch (err) {
        if (/UNIQUE/.test(err.message)) throw new PosError('barcode_taken', 409);
        throw err;
      }
    },

    /** Past sales keep their own copy of the name and price, so reports are unaffected. */
    deleteItem(id) {
      check(item(id), 'not_found', 404);
      db.prepare('UPDATE items SET deleted = 1 WHERE id = ?').run(id);
    },
  };
}

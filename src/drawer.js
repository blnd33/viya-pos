import { tx } from './db.js';
import { check, isId, text } from './errors.js';
import { isAmount, readCount } from './money.js';

const isAdmin = (user) => user.role === 'admin';
const clientId = (v) => { check(typeof v === 'string' && v.length > 0 && v.length <= 64); return v; };

/**
 * The one cash drawer: shifts, sales and cash movements.
 * Cashiers never receive the expected amount until their count is submitted.
 */
export function createDrawer({ db, now, local }) {
  const openRow = () => db.prepare(`SELECT s.*, u.name AS user_name FROM shifts s
    JOIN users u ON u.id = s.user_id WHERE s.closed_at IS NULL`).get();

  function live(shift) {
    const s = db.prepare(`SELECT COALESCE(SUM(total), 0) total, COUNT(*) n FROM sales
      WHERE shift_id = ? AND voided_at IS NULL`).get(shift.id);
    const m = db.prepare(`SELECT COALESCE(SUM(CASE type WHEN 'in' THEN amount END), 0) cash_in,
      COALESCE(SUM(CASE type WHEN 'out' THEN amount END), 0) cash_out FROM movements WHERE shift_id = ?`).get(shift.id);
    return {
      sales_total: s.total, sales_count: s.n, cash_in: m.cash_in, cash_out: m.cash_out,
      expected: shift.opening_counted + s.total + m.cash_in - m.cash_out,
    };
  }

  /** What should be in the drawer while no shift is open; null before the first shift ever. */
  function balanceBetweenShifts() {
    const last = db.prepare('SELECT id, closing_counted FROM shifts ORDER BY id DESC LIMIT 1').get();
    if (!last) return null;
    // Movements without a shift can only be newer than the last shift or already counted into it.
    const moved = db.prepare(`SELECT COALESCE(SUM(CASE type WHEN 'in' THEN amount ELSE -amount END), 0) n
      FROM movements WHERE shift_id IS NULL AND created_at >= (SELECT closed_at FROM shifts WHERE id = ?)`).get(last.id).n;
    return last.closing_counted + moved;
  }

  function myOpenShift(user) {
    const shift = openRow();
    check(shift, 'no_open_shift', 409);
    check(isAdmin(user) || shift.user_id === user.id, 'not_your_shift', 403);
    return shift;
  }

  const openingResult = (s) => ({
    shift_id: s.id, counted: s.opening_counted, expected: s.opening_expected,
    difference: s.opening_expected === null ? null : s.opening_counted - s.opening_expected,
  });
  const closingResult = (s) => ({
    shift_id: s.id, counted: s.closing_counted, expected: s.closing_expected,
    difference: s.closing_counted - s.closing_expected,
  });
  const shiftById = (id) => db.prepare('SELECT * FROM shifts WHERE id = ?').get(id);

  const saleById = (id) => {
    const s = db.prepare('SELECT * FROM sales WHERE id = ?').get(id);
    return { id: s.id, total: s.total, received: s.received, change: s.received - s.total, sold_at: s.sold_at };
  };

  return {
    status(user) {
      const row = openRow();
      const shift = row ? {
        id: row.id, number: row.number, business_date: row.business_date, opened_at: row.opened_at,
        user_name: row.user_name, mine: row.user_id === user.id,
      } : null;
      if (!isAdmin(user)) return { shift };
      return row
        ? { shift: { ...shift, opening_counted: row.opening_counted }, live: live(row) }
        : { shift, balance: balanceBetweenShifts() };
    },

    openShift(user, input) {
      check(input.number === 1 || input.number === 2);
      const { counts, total } = readCount(input);
      return tx(db, () => {
        const open = openRow();
        // The same count again means the first answer was lost on the way back.
        if (open?.user_id === user.id && open.number === input.number
          && open.opening_counted === total && open.opening_counts === JSON.stringify(counts)) return openingResult(open);
        check(!open, 'shift_already_open', 409);
        const expected = balanceBetweenShifts();
        const { lastInsertRowid } = db.prepare(`INSERT INTO shifts
          (number, business_date, user_id, opened_at, opening_counts, opening_counted, opening_expected)
          VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .run(input.number, local().date, user.id, now(), JSON.stringify(counts), total, expected);
        return openingResult(shiftById(Number(lastInsertRowid)));
      });
    },

    /** `shift_id` is the shift the person was looking at, so an old screen cannot close a newer one. */
    closeShift(user, input) {
      const { counts, total } = readCount(input);
      check(input.shift_id === undefined || isId(input.shift_id));
      return tx(db, () => {
        const asked = input.shift_id && shiftById(input.shift_id);
        if (asked?.closed_at) {
          check(asked.closed_by === user.id && asked.closing_counted === total && asked.closing_counts === JSON.stringify(counts), 'shift_closed', 409);
          return closingResult(asked);
        }
        const shift = myOpenShift(user);
        check(!input.shift_id || shift.id === input.shift_id, 'shift_closed', 409);
        const { expected } = live(shift);
        db.prepare(`UPDATE shifts SET closed_at=?, closed_by=?, closing_counts=?, closing_counted=?, closing_expected=?, note=?
          WHERE id=?`).run(now(), user.id, JSON.stringify(counts), total, expected, text(input.note, 300), shift.id);
        return closingResult(shiftById(shift.id));
      });
    },

    /** Cash put in or taken out for anything other than a sale. */
    move(user, input) {
      const id = clientId(input.client_id);
      const reason = text(input.reason, 120);
      check(input.type === 'in' || input.type === 'out');
      check(isAmount(input.amount), 'invalid_amount');
      return tx(db, () => {
        if (db.prepare('SELECT 1 FROM movements WHERE client_id = ?').get(id)) return { ok: true };
        const open = openRow();
        const shift = open || !isAdmin(user) ? myOpenShift(user) : null;
        db.prepare(`INSERT INTO movements (client_id, shift_id, business_date, user_id, type, amount, reason, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, shift?.id ?? null, shift?.business_date ?? local().date, user.id, input.type, input.amount, reason, now());
        return { ok: true };
      });
    },

    sell(user, input) {
      const id = clientId(input.client_id);
      const lines = input.lines;
      check(Array.isArray(lines) && lines.length > 0 && lines.length <= 200);
      for (const l of lines) check(l && isId(l.item_id) && Number.isSafeInteger(l.qty) && l.qty > 0 && l.qty <= 999);
      check(Number.isSafeInteger(input.received) && input.received >= 0 && input.received <= 1_000_000_000);
      return tx(db, () => {
        // Whoever is signed in now may confirm it: the id is random and known only to that till.
        const done = db.prepare('SELECT id FROM sales WHERE client_id = ?').get(id);
        if (done) return saleById(done.id);

        const shift = myOpenShift(user);
        const find = db.prepare('SELECT * FROM items WHERE id = ? AND active = 1 AND deleted = 0');
        const sold = lines.map((l) => {
          const item = find.get(l.item_id);
          check(item, 'item_unavailable', 409);
          return { item, qty: l.qty };
        });
        const total = sold.reduce((sum, l) => sum + l.item.price * l.qty, 0);
        check(total === input.total, 'prices_changed', 409);
        check(input.received >= total, 'not_enough_cash');

        const saleId = Number(db.prepare(`INSERT INTO sales (client_id, shift_id, user_id, sold_at, hour, total, received)
          VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, shift.id, user.id, now(), local().hour, total, input.received).lastInsertRowid);
        const add = db.prepare('INSERT INTO sale_lines VALUES (?, ?, ?, ?, ?, ?, ?)');
        for (const { item, qty } of sold) add.run(saleId, item.id, item.category_id, item.name_en, item.name_ar, item.price, qty);
        return saleById(saleId);
      });
    },

    voidSale(user, id) {
      check(isAdmin(user), 'forbidden', 403);
      return tx(db, () => {
        const sale = isId(id) && db.prepare(`SELECT s.voided_at, h.closed_at FROM sales s
          JOIN shifts h ON h.id = s.shift_id WHERE s.id = ?`).get(id);
        check(sale, 'not_found', 404);
        check(!sale.voided_at, 'already_voided', 409);
        check(!sale.closed_at, 'shift_closed', 409);
        db.prepare('UPDATE sales SET voided_at = ?, voided_by = ? WHERE id = ?').run(now(), user.id, id);
        return { ok: true };
      });
    },
  };
}

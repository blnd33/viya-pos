import { check, isId } from './errors.js';

const DAY = 86_400_000;
const toTime = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN);
const toDate = (t) => new Date(t).toISOString().slice(0, 10);

function checkRange(from, to) {
  const a = toTime(from);
  const b = toTime(to);
  check(a <= b && toDate(a) === from && toDate(b) === to && b - a <= 3700 * DAY, 'invalid_dates');
  return { a, b };
}

/** Every point between the two dates, so quiet days show as zero instead of vanishing. */
function timeline({ a, b }, rows) {
  const totals = new Map(rows.map((r) => [r.key, r.total]));
  const keys = [];
  let unit;
  if (a === b) {
    unit = 'hour';
    // Rows arrive in the order they were sold, so a shift that runs past midnight ends the axis.
    const hours = rows.map((r) => Number(r.key));
    if (hours.length) {
      const span = (hours.at(-1) - hours[0] + 24) % 24;
      for (let i = 0; i <= span; i++) keys.push(String((hours[0] + i) % 24).padStart(2, '0'));
      for (const r of rows) if (!keys.includes(r.key)) keys.push(r.key);
    }
  } else if (b - a <= 62 * DAY) {
    unit = 'day';
    for (let t = a; t <= b; t += DAY) keys.push(toDate(t));
  } else {
    unit = 'month';
    for (let t = a; t <= b; t += DAY) {
      const m = toDate(t).slice(0, 7);
      if (keys.at(-1) !== m) keys.push(m);
    }
  }
  return { unit, series: keys.map((key) => ({ key, total: totals.get(key) ?? 0 })) };
}

export function createReports({ db }) {
  const SOLD = `FROM sales s JOIN shifts h ON h.id = s.shift_id
    WHERE h.business_date BETWEEN $from AND $to AND s.voided_at IS NULL`;
  const SOLD_LINES = `FROM sale_lines l JOIN sales s ON s.id = l.sale_id JOIN shifts h ON h.id = s.shift_id
    JOIN categories c ON c.id = l.category_id
    WHERE h.business_date BETWEEN $from AND $to AND s.voided_at IS NULL`;
  const SHIFTS = `SELECT h.id, h.number, h.business_date, h.opened_at, h.closed_at, u.name AS user_name, c.name AS closed_by_name,
    h.opening_counted, h.opening_expected, h.opening_counted - h.opening_expected AS opening_difference,
    h.closing_counted, h.closing_expected, h.closing_counted - h.closing_expected AS closing_difference, h.note,
    (SELECT COALESCE(SUM(total), 0) FROM sales WHERE shift_id = h.id AND voided_at IS NULL) AS sales_total
    FROM shifts h JOIN users u ON u.id = h.user_id LEFT JOIN users c ON c.id = h.closed_by`;

  return {
    summary(from, to) {
      const range = checkRange(from, to);
      const p = { from, to };
      const one = (sql) => db.prepare(sql).get(p);
      const all = (sql) => db.prepare(sql).all(p);
      const key = range.a === range.b ? 's.hour' : range.b - range.a <= 62 * DAY ? 'h.business_date' : 'substr(h.business_date, 1, 7)';
      return {
        from, to,
        ...one(`SELECT COALESCE(SUM(s.total), 0) total, COUNT(*) count ${SOLD}`),
        ...one(`SELECT COALESCE(SUM(s.total), 0) voided_total, COUNT(*) voided_count FROM sales s
          JOIN shifts h ON h.id = s.shift_id WHERE h.business_date BETWEEN $from AND $to AND s.voided_at IS NOT NULL`),
        ...one(`SELECT COALESCE(SUM(CASE type WHEN 'in' THEN amount END), 0) cash_in,
          COALESCE(SUM(CASE type WHEN 'out' THEN amount END), 0) cash_out FROM movements WHERE business_date BETWEEN $from AND $to`),
        // Kept apart: a short and an over of the same size are two problems, not none.
        ...one(`SELECT COALESCE(SUM(CASE WHEN d < 0 THEN -d END), 0) short, COALESCE(SUM(CASE WHEN d > 0 THEN d END), 0) over FROM (
          SELECT closing_counted - closing_expected AS d FROM shifts WHERE business_date BETWEEN $from AND $to
          UNION ALL SELECT opening_counted - opening_expected FROM shifts WHERE business_date BETWEEN $from AND $to)`),
        ...timeline(range, all(`SELECT ${key} AS key, SUM(s.total) total ${SOLD} GROUP BY ${key} ORDER BY MIN(s.sold_at)`)),
        by_category: all(`SELECT c.name_en, c.name_ar, SUM(l.qty) qty, SUM(l.qty * l.price) total ${SOLD_LINES}
          GROUP BY c.id ORDER BY total DESC`),
        items: all(`SELECT i.name_en, i.name_ar, SUM(l.qty) qty, SUM(l.qty * l.price) total
          ${SOLD_LINES.replace('JOIN categories c ON c.id = l.category_id', 'JOIN items i ON i.id = l.item_id')}
          GROUP BY i.id ORDER BY total DESC`),
        by_cashier: all(`SELECT u.name, COUNT(*) count, SUM(s.total) total
          ${SOLD.replace('WHERE', 'JOIN users u ON u.id = s.user_id WHERE')} GROUP BY u.id ORDER BY total DESC`),
        by_shift: all(`SELECT h.number, COUNT(*) count, SUM(s.total) total ${SOLD} GROUP BY h.number ORDER BY h.number`),
        movements: all(`SELECT m.id, m.type, m.amount, m.reason, m.created_at, u.name AS user_name FROM movements m
          JOIN users u ON u.id = m.user_id WHERE m.business_date BETWEEN $from AND $to ORDER BY m.id DESC LIMIT 200`),
      };
    },

    shifts(from, to) {
      checkRange(from, to);
      return db.prepare(`${SHIFTS} WHERE h.business_date BETWEEN ? AND ? ORDER BY h.id DESC`).all(from, to);
    },

    shift(id) {
      const row = isId(id) && db.prepare(`${SHIFTS} WHERE h.id = ?`).get(id);
      check(row, 'not_found', 404);
      const counts = db.prepare('SELECT opening_counts, closing_counts FROM shifts WHERE id = ?').get(id);
      const sales = db.prepare(`SELECT s.id, s.sold_at, s.total, s.received, s.voided_at, u.name AS user_name, v.name AS voided_by_name
        FROM sales s JOIN users u ON u.id = s.user_id LEFT JOIN users v ON v.id = s.voided_by
        WHERE s.shift_id = ? ORDER BY s.id DESC`).all(id);
      const lines = Map.groupBy(
        db.prepare(`SELECT l.sale_id, l.name_en, l.name_ar, l.price, l.qty FROM sale_lines l
          JOIN sales s ON s.id = l.sale_id WHERE s.shift_id = ?`).all(id),
        (l) => l.sale_id,
      );
      return {
        ...row,
        opening_counts: JSON.parse(counts.opening_counts),
        closing_counts: counts.closing_counts && JSON.parse(counts.closing_counts),
        sales: sales.map((s) => ({ ...s, lines: lines.get(s.id) ?? [] })),
        movements: db.prepare(`SELECT m.id, m.type, m.amount, m.reason, m.created_at, u.name AS user_name FROM movements m
          JOIN users u ON u.id = m.user_id WHERE m.shift_id = ? ORDER BY m.id DESC`).all(id),
      };
    },
  };
}

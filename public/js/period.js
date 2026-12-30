import { dateText, getLang, t } from './i18n.js';
import { actions, html, icon, render } from './ui.js';

const DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const shiftDay = (d, by) => iso(Date.parse(`${d}T00:00:00Z`) + by * DAY);
const monthEnd = (m) => { const [y, n] = m.split('-').map(Number); return iso(Date.UTC(y, n, 0)); };

let period = null;

/** The first and last day covered by the chosen period. */
export function bounds(p = period) {
  if (p.kind === 'day') return { from: p.day, to: p.day };
  if (p.kind === 'month') return { from: `${p.month}-01`, to: monthEnd(p.month) };
  if (p.kind === 'year') return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
  return { from: p.from, to: p.to };
}

/** The day / month / year / date range filter, shared by Reports and Shifts. */
export function periodPicker(el, today, onChange) {
  period ??= { kind: 'day', day: today, month: today.slice(0, 7), year: Number(today.slice(0, 4)), from: `${today.slice(0, 7)}-01`, to: today };

  const label = () => ({
    day: () => dateText(period.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    // Browsers show the month field in their own language, so Arabic gets it spelled out.
    month: () => (getLang() === 'ar' ? dateText(`${period.month}-01`, { month: 'long', year: 'numeric' }) : ''),
    year: () => '',
    range: () => '',
  })[period.kind]();

  function draw() {
    const { kind } = period;
    const input = {
      day: () => html`<input type="date" data-p="day" value="${period.day}" aria-label="${t('day')}">`,
      month: () => html`<input type="month" data-p="month" value="${period.month}" aria-label="${t('month')}">`,
      year: () => html`<input type="number" data-p="year" value="${period.year}" min="2020" max="2100" aria-label="${t('year')}">`,
      range: () => html`<label>${t('from')} <input type="date" data-p="from" value="${period.from}"></label><label>${t('to')} <input type="date" data-p="to" value="${period.to}"></label>`,
    }[kind]();
    render(el, html`<div class="segments" role="group">${['day', 'month', 'year', 'range'].map((k) => html`<button data-do="kind" data-kind="${k}" aria-pressed="${k === kind}">${t(k)}</button>`)}</div>
      <div class="period-input">${kind !== 'range' && html`<button class="step prev" data-do="step" data-by="-1" aria-label="${t('previous')}">${icon('chevron')}</button>`}
        ${input}${kind !== 'range' && html`<button class="step next" data-do="step" data-by="1" aria-label="${t('next')}">${icon('chevron')}</button>`}</div>
      ${label() && html`<p class="period-label">${label()}</p>`}`);
  }
  const changed = () => { draw(); onChange(); };

  actions(el, {
    kind: ({ kind }) => { period.kind = kind; changed(); },
    step: ({ by }) => {
      const n = Number(by);
      if (period.kind === 'day') period.day = shiftDay(period.day, n);
      if (period.kind === 'year') period.year += n;
      if (period.kind === 'month') { const [y, m] = period.month.split('-').map(Number); period.month = iso(Date.UTC(y, m - 1 + n, 1)).slice(0, 7); }
      changed();
    },
  });
  el.addEventListener('change', (e) => {
    const key = e.target.dataset.p;
    if (!key) return;
    const v = e.target.value.trim();
    const ok = { month: /^\d{4}-(0[1-9]|1[0-2])$/, year: /^20\d\d$/ }[key] ?? /^\d{4}-\d{2}-\d{2}$/;
    if (!ok.test(v)) { draw(); return; }
    period[key] = key === 'year' ? Number(v) : v;
    if (period.from > period.to) period[key === 'from' ? 'to' : 'from'] = v;
    changed();
  });
  draw();
}

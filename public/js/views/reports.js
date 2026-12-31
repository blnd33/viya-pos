import { api } from '../api.js';
import { dateText, nameOf, num, t, time } from '../i18n.js';
import { actions, confirmDialog, html, money, openDialog, render, toast, verdict } from '../ui.js';
import { equation, NOTES } from '../count.js';
import { bounds, periodPicker } from '../period.js';

/** Runs `load` for the chosen period and ignores answers that arrive after a newer choice. */
function periodPage(el, { user, active }, title, load) {
  render(el, html`<div class="page"><div class="page-head"><h1>${title}</h1></div><div class="period"></div><div class="body" aria-live="polite"></div></div>`);
  const body = el.querySelector('.body');
  let latest = 0;
  const refresh = async () => {
    const mine = ++latest;
    body.classList.add('busy');
    const { from, to } = bounds();
    try {
      const markup = await load(`?from=${from}&to=${to}`);
      if (mine === latest && active()) render(body, markup);
    } finally {
      if (mine === latest) body.classList.remove('busy');
    }
  };
  const safely = () => refresh().catch((err) => {
    if (!active()) return;
    render(body, html`<div class="empty"><p>${t(`e_${err.code ?? 'server_error'}`)}</p><button class="btn" data-do="retry">${t('try_again')}</button></div>`);
  });
  periodPicker(el.querySelector('.period'), user.today, safely);
  return { refresh: safely };
}

function niceMax(v) {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 10].map((m) => m * p).find((m) => m >= v);
}

function chart({ unit, series }) {
  const max = niceMax(Math.max(...series.map((p) => p.total)));
  const short = { hour: (k) => `${k}:00`, day: (k) => String(Number(k.slice(8))), month: (k) => dateText(`${k}-01`, { month: 'short' }) }[unit];
  const long = { hour: (k) => `${k}:00`, day: (k) => dateText(k), month: (k) => dateText(`${k}-01`, { month: 'long', year: 'numeric' }) }[unit];
  const every = Math.ceil(series.length / 16);
  return html`<section class="panel chart-panel"><h2>${t(`sales_by_${unit}`)}</h2>
    <div class="chart"><div class="axis" aria-hidden="true">${[1, 0.5, 0].map((f) => html`<span style="bottom:${f * 100}%">${money(max * f)}</span>`)}</div>
      <div class="bars" role="list">${series.map((p, i) => html`<div class="bar-slot" role="listitem" tabindex="0" aria-label="${long(p.key)}: ${num(p.total)}">
        <div class="col" style="height:${(p.total / max) * 100}%"></div><span class="tip" aria-hidden="true">${long(p.key)}<b>${money(p.total)}</b></span>
        ${i % every === 0 && html`<span class="tick-label" aria-hidden="true">${short(p.key)}</span>`}</div>`)}</div></div></section>`;
}

const breakdown = (title, rows, label, count) => {
  const max = Math.max(...rows.map((r) => r.total), 1);
  return html`<section class="panel"><h2>${title}</h2><table class="breakdown"><thead><tr><th></th><th class="n">${count}</th><th class="n">${t('total')}</th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><th scope="row">${label(r)}<i style="inline-size:${(r.total / max) * 100}%"></i></th>
      <td class="n">${money(r.qty ?? r.count)}</td><td class="n">${money(r.total)}</td></tr>`)}</tbody></table></section>`;
};

const movementRows = (rows) => html`<ul class="moves">${rows.map((m) => html`<li><span class="move-type">${t(m.type === 'in' ? 'cash_in' : 'cash_out')}</span>
  <span class="grow">${m.reason}<small>${m.user_name}${t('comma')}${time(m.created_at)}</small></span><b>${money(m.amount)}</b></li>`)}</ul>`;

export async function reportsView(el, ctx) {
  const page = periodPage(el, ctx, t('reports'), async (q) => {
    const r = await api.get(`/reports/summary${q}`);
    return html`<section class="figures">
        <div class="figure-main"><p>${t('total_sales')}</p><strong>${money(r.total)} <small>${t('iqd')}</small></strong></div>
        <dl><div><dt>${t('sales_count')}</dt><dd>${money(r.count)}</dd></div>
          <div><dt>${t('average')}</dt><dd>${money(r.count ? Math.round(r.total / r.count) : 0)}</dd></div>
          <div><dt>${t('cash_in')}</dt><dd>${money(r.cash_in)}</dd></div>
          <div><dt>${t('cash_out')}</dt><dd>${money(r.cash_out)}</dd></div>
          <div><dt>${t('voided')} (${num(r.voided_count)})</dt><dd>${money(r.voided_total)}</dd></div>
          <div><dt>${t('drawer_difference')}</dt><dd class="verdicts">${r.short > 0 && verdict(-r.short)}${r.over > 0 && verdict(r.over)}${!r.short && !r.over && verdict(0)}</dd></div></dl></section>
      ${r.count ? html`${chart(r)}<div class="columns"><div>
        ${breakdown(t('by_item'), r.items, nameOf, t('qty'))}</div><div>
        ${breakdown(t('by_category'), r.by_category, nameOf, t('qty'))}
        ${breakdown(t('by_shift'), r.by_shift, (s) => t('shift_n', { n: s.number }), t('sales'))}
        ${breakdown(t('by_cashier'), r.by_cashier, (c) => c.name, t('sales'))}</div></div>` : html`<div class="empty"><p>${t('no_sales')}</p></div>`}
      ${r.movements.length > 0 && html`<section class="panel"><h2>${t('movements')}</h2>${movementRows(r.movements)}${r.movements.length === 200 && html`<p class="muted small">${t('latest_only', { n: 200 })}</p>`}</section>`}`;
  });
  actions(el, { retry: page.refresh });
  await page.refresh();
}

function shiftMarkup(s) {
  const moved = (type) => s.movements.filter((m) => m.type === type).reduce((a, m) => a + m.amount, 0);
  return html`<div class="page-head"><div><h2>${t('shift_n', { n: s.number })}${t('comma')}${dateText(s.business_date)}</h2>
      <p>${t('shift_open_since', { name: s.user_name, time: time(s.opened_at) })}${s.closed_at && html`<br>${t('closed_by', { name: s.closed_by_name })}${t('comma')}${time(s.closed_at)}`}</p></div>
      <button class="btn" data-close>${t('close')}</button></div>
    ${equation({ opening: s.opening_counted, sales: s.sales_total, cash_in: moved('in'), cash_out: moved('out') })}
    <table class="checks"><thead><tr><th></th><th class="n">${t('counted_total')}</th><th class="n">${t('expected')}</th><th>${t('result')}</th></tr></thead><tbody>
      <tr><th scope="row">${t('opening_check')}</th><td class="n">${money(s.opening_counted)}</td><td class="n">${s.opening_expected === null ? '-' : money(s.opening_expected)}</td><td>${verdict(s.opening_difference)}</td></tr>
      ${s.closed_at && html`<tr><th scope="row">${t('closing_check')}</th><td class="n">${money(s.closing_counted)}</td><td class="n">${money(s.closing_expected)}</td><td>${verdict(s.closing_difference)}</td></tr>`}</tbody></table>
    ${s.note && html`<p><b>${t('note')}:</b> ${s.note}</p>`}
    ${s.closing_counted > 0 && html`<h3>${t('notes_counted')}</h3>${!Object.keys(s.closing_counts).length && html`<p class="muted">${t('total_typed')}</p>`}<div class="notes-counted">${NOTES.filter((n) => s.closing_counts[n]).map((n) => html`<span class="note-${n}"><bdi dir="ltr">${num(n)} × ${s.closing_counts[n]}</bdi></span>`)}</div>`}
    ${s.movements.length > 0 && html`<h3>${t('movements')}</h3>${movementRows(s.movements)}`}
    <h3>${t('sales')} (${s.sales.filter((x) => !x.voided_at).length})</h3>
    ${s.sales.length ? html`<ul class="sales">${s.sales.map((x) => html`<li class="${x.voided_at ? 'void' : ''}"><time>${time(x.sold_at)}</time>
      <span class="grow">${x.lines.map((l) => `${l.qty} × ${nameOf(l)}`).join(t('comma'))}${x.voided_at && html`<small>${t('voided_by', { name: x.voided_by_name })}</small>`}</span>
      <b>${money(x.total)}</b>${!s.closed_at && !x.voided_at && html`<button class="link" data-do="void" data-id="${x.id}" data-n="${x.total}">${t('void')}</button>`}</li>`)}</ul>` : html`<p class="muted">${t('no_sales')}</p>`}`;
}

export async function shiftsView(el, ctx) {
  const page = periodPage(el, ctx, t('shifts'), async (q) => {
    const rows = await api.get(`/reports/shifts${q}`);
    if (!rows.length) return html`<div class="empty"><p>${t('no_shifts')}</p></div>`;
    return html`<section class="panel"><div class="scroll"><table class="list"><thead><tr><th>${t('date')}</th><th>${t('shift')}</th><th>${t('cashier')}</th><th>${t('time')}</th>
      <th class="n">${t('sales')}</th><th class="n">${t('counted_total')}</th><th class="n">${t('expected')}</th><th>${t('result')}</th></tr></thead><tbody>
      ${rows.map((s) => html`<tr data-do="shift" data-id="${s.id}"><td><button class="link">${dateText(s.business_date)}</button></td><td>${t('shift_n', { n: s.number })}</td><td>${s.user_name}</td>
        <td><bdi>${time(s.opened_at)}</bdi>${s.closed_at && html` - <bdi>${time(s.closed_at)}</bdi>`}</td><td class="n">${money(s.sales_total)}</td>
        <td class="n">${s.closed_at ? money(s.closing_counted) : '-'}</td><td class="n">${s.closed_at ? money(s.closing_expected) : '-'}</td>
        <td>${s.closed_at ? verdict(s.closing_difference) : html`<span class="verdict live">${t('open_now')}</span>`}</td></tr>`)}</tbody></table></div></section>`;
  });

  async function openShift({ id }) {
    const d = openDialog(shiftMarkup(await api.get(`/reports/shifts/${id}`)), { kind: 'wide' });
    actions(d, {
      void: async ({ id: sale, n }) => {
        if (!await confirmDialog({ title: t('void_title', { n: num(n) }), body: t('void_body'), yes: t('void') })) return;
        await api.post(`/sales/${sale}/void`);
        render(d, shiftMarkup(await api.get(`/reports/shifts/${id}`)));
        toast(t('saved'));
        page.refresh();
      },
    });
  }
  actions(el, { retry: page.refresh, shift: openShift });
  await page.refresh();
}

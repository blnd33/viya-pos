import { api, newId } from '../api.js';
import { errorText, nameOf, num, t } from '../i18n.js';
import { actions, html, icon, money, render, toast } from '../ui.js';

const KEY = 'viya-sale';
const NOTES = [1000, 5000, 10000, 25000, 50000];
const empty = () => ({ id: newId(), lines: [], received: null, pending: null });

// The sale survives a page refresh, together with its id, so a retry is never recorded twice.
let sale = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? empty(); } catch { return empty(); } })();
const keep = () => localStorage.setItem(KEY, JSON.stringify(sale));
/** True while a sale was sent but the server's answer never arrived. */
export const saleUnconfirmed = () => Boolean(sale.pending);
export const forgetSale = () => { sale = empty(); localStorage.removeItem(KEY); };

export async function sellView(el, { user, go, active }) {
  const [{ shift }, first] = await Promise.all([api.get('/drawer'), api.get('/catalog')]);
  if (!active()) return;
  if (!shift || (!shift.mine && user.role !== 'admin')) { go('drawer'); return; }

  let catalog = first;
  let category = 0;
  let query = '';
  let finished = null;
  const itemById = (id) => catalog.items.find((i) => i.id === id);

  render(el, html`<section class="shop">
      <div class="shop-top"><input type="search" class="search" placeholder="${t('search_items')}" aria-label="${t('search_items')}">
        <div class="tabs" role="group" aria-label="${t('categories')}"></div></div>
      <div class="tiles"></div><button class="btn primary to-ticket" data-do="to-ticket" hidden></button></section>
    <aside class="ticket" aria-label="${t('ticket')}"></aside>`);
  const search = el.querySelector('.search');
  const ticket = el.querySelector('.ticket');

  const total = () => sale.lines.reduce((sum, l) => sum + (itemById(l.item_id)?.price ?? 0) * l.qty, 0);

  function dropMissing() {
    if (sale.pending) return;
    sale.lines = sale.lines.filter((l) => itemById(l.item_id));
    keep();
  }

  function drawTabs() {
    const used = catalog.categories.filter((c) => catalog.items.some((i) => i.category_id === c.id));
    render(el.querySelector('.tabs'), html`${[{ id: 0 }, ...used].map((c) => html`<button data-do="category" data-id="${c.id}"
      aria-pressed="${c.id === category}">${c.id ? nameOf(c) : t('all')}</button>`)}`);
  }

  function drawTiles() {
    const q = query.trim().toLowerCase();
    const found = catalog.items.filter((i) => (q
      ? `${i.name_en} ${i.name_ar} ${i.barcode ?? ''}`.toLowerCase().includes(q)
      : !category || i.category_id === category));
    const box = el.querySelector('.tiles');
    if (!found.length) {
      const none = q ? html`<p>${t('no_match', { q: query })}</p>`
        : user.role === 'admin' ? html`<p>${t('no_items')}</p><a class="btn primary" href="#/items">${t('add_items')}</a>`
          : html`<p>${t('no_items_cashier')}</p>`;
      render(box, html`<div class="empty">${none}</div>`);
      return;
    }
    render(box, html`${found.map((i) => {
      const qty = sale.lines.find((l) => l.item_id === i.id)?.qty;
      return html`<button class="tile ${qty ? 'picked' : ''}" data-do="add" data-id="${i.id}"><span class="tile-name">${nameOf(i)}</span>
        <span class="tile-price">${money(i.price)}</span>${qty && html`<span class="tile-qty">${qty}</span>`}</button>`;
    })}`);
  }

  function drawTicket() {
    const jump = el.querySelector('.to-ticket');
    jump.hidden = !sale.lines.length;
    render(jump, html`<span>${t('ticket')}</span>${money(sale.pending?.total ?? total())}`);
    if (finished) {
      render(ticket, html`<div class="paid"><div class="tick">${icon('check')}</div><p>${t('sale_done')}</p>
        ${finished.change ? html`<h2>${t('give_change')}</h2><div class="paid-change">${money(finished.change)}</div>` : html`<h2>${t('no_change')}</h2>`}
        <button class="btn big" data-do="next">${t('next_sale')}</button></div>`);
      return;
    }
    if (sale.pending) {
      render(ticket, html`<div class="paid pending" role="alert"><h2>${t('pending_title')}</h2><p>${t('pending_body')}</p>
        <div class="paid-change">${money(sale.pending.total)}</div><button class="btn charge" data-do="charge">${t('try_again')}</button></div>`);
      return;
    }
    const sum = total();
    const paid = sale.received ?? sum;
    const scroll = ticket.querySelector('.lines')?.scrollTop ?? 0;
    render(ticket, html`<div class="ticket-head"><h2>${t('ticket')}</h2>${sale.lines.length > 0 && html`<button class="link" data-do="clear">${t('clear')}</button>`}</div>
      <ul class="lines">${sale.lines.length ? sale.lines.map((l) => {
        const i = itemById(l.item_id);
        return html`<li><div class="line-name">${nameOf(i)}<small>${money(i.price)}</small></div>
          <div class="stepper"><button class="step" data-do="less" data-id="${i.id}" aria-label="${t('remove_one')}, ${nameOf(i)}">${icon('minus')}</button>
          <b>${l.qty}</b><button class="step" data-do="add" data-id="${i.id}" aria-label="${t('add_one')}, ${nameOf(i)}">${icon('plus')}</button></div>
          <div class="line-total">${money(i.price * l.qty)}</div></li>`;
      }) : html`<li class="none">${t('ticket_empty')}</li>`}</ul>
      <div class="pay"><div class="pay-total"><span>${t('total')}</span><strong>${money(sum)} <small>${t('iqd')}</small></strong></div>
        <div class="cash" role="group" aria-label="${t('received')}"><span class="cash-label">${t('received')}<b>${sum > 0 && money(paid)}</b></span>
          <button data-do="received" data-n="" aria-pressed="${sale.received === null}">${t('exact')}</button>
          ${NOTES.map((n) => html`<button class="note-${n}" data-do="received" data-n="${n}" aria-label="+${num(n)}">${money(n)}</button>`)}</div>
        <div class="pay-change ${paid < sum ? 'low' : ''}"><span>${t(paid < sum ? 'still_needed' : 'change')}</span><strong>${money(Math.abs(paid - sum))}</strong></div>
        <button class="btn charge" data-do="charge" ${sale.lines.length && paid >= sum ? '' : html`disabled`}>${t('charge', { n: num(sum) })}</button></div>`);
    ticket.querySelector('.lines').scrollTop = scroll;
  }

  const draw = () => { keep(); drawTiles(); drawTicket(); };
  const reload = async () => { catalog = await api.get('/catalog'); dropMissing(); drawTabs(); draw(); };

  function change(id, by) {
    if (sale.pending) return;
    finished = null;
    const line = sale.lines.find((l) => l.item_id === id);
    if (line) line.qty = Math.min(999, line.qty + by); else if (by > 0) sale.lines.push({ item_id: id, qty: 1 });
    sale.lines = sale.lines.filter((l) => l.qty > 0);
    if (!sale.lines.length) sale.received = null;
    draw();
  }

  async function charge() {
    const sum = total();
    const payload = sale.pending ?? { client_id: sale.id, lines: sale.lines, total: sum, received: sale.received ?? sum };
    sale.pending = payload;
    keep();
    try {
      finished = await api.post('/sales', payload);
      forgetSale();
    } catch (err) {
      if (err.code === 'signed_out') throw err;
      if (!err.unsure) sale.pending = null;
      // An unconfirmed sale explains itself in the ticket.
      if (!err.unsure) toast(errorText(err), 'bad');
      if (['prices_changed', 'item_unavailable'].includes(err.code)) { keep(); await reload(); return; }
      if (['no_open_shift', 'not_your_shift'].includes(err.code)) { keep(); go('drawer'); return; }
    }
    if (active()) draw();
  }

  actions(el, {
    category: ({ id }) => { category = Number(id); query = search.value = ''; drawTabs(); drawTiles(); },
    add: ({ id }) => change(Number(id), 1),
    less: ({ id }) => change(Number(id), -1),
    clear: () => { forgetSale(); draw(); },
    // Notes add up as they are handed over: 10,000 then 5,000 is 15,000. "Exact" starts again.
    received: ({ n }) => { sale.received = n ? (sale.received ?? 0) + Number(n) : null; draw(); },
    charge,
    'to-ticket': () => ticket.scrollIntoView({ block: 'end' }),
    next: () => { finished = null; draw(); },
  });

  search.addEventListener('input', () => { query = search.value; drawTiles(); });
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const code = search.value.trim();
    const item = code && catalog.items.find((i) => i.barcode === code);
    if (!item) return;
    query = search.value = '';
    change(item.id, 1);
  });
  // A barcode scanner types like a keyboard, so send stray typing to the search box.
  const onKey = (e) => {
    if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input, dialog')) search.focus();
  };
  document.addEventListener('keydown', onKey);

  dropMissing();
  drawTabs();
  draw();
  // On a phone the shortcut to the sale steps aside once the sale itself is in view.
  const seen = new IntersectionObserver(([x]) => el.querySelector('.to-ticket').classList.toggle('seen', x.isIntersecting), { rootMargin: '0px 0px -180px' });
  seen.observe(ticket);
  return () => { document.removeEventListener('keydown', onKey); seen.disconnect(); };
}

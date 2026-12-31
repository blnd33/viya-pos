import { api, newId } from '../api.js';
import { num, t, time } from '../i18n.js';
import { actions, confirmDialog, field, formDialog, html, money, readAmount, render, toast } from '../ui.js';
import { saleUnconfirmed } from './sell.js';
import { countResult, countTray, equation, wireTray } from '../count.js';

const REFRESH_MS = 15_000;

export function moveDialog(type, after) {
  const id = newId();
  const d = formDialog({
    title: t(`move_title_${type}`),
    body: html`<p class="muted">${t('move_help')}</p>${field(t('amount'), 'amount', '', 'inputmode="numeric" required')}
      <label class="field"><span>${t('reason')}</span><input name="reason" maxlength="120" placeholder="${t('reason_ph')}" autocomplete="off"></label>`,
    onSubmit: async (data, form) => {
      try {
        await api.post('/drawer/move', { client_id: id, type, amount: readAmount(data.amount), reason: data.reason });
      } catch (err) {
        // It may already be saved: only the very same movement can be sent again.
        if (err.unsure) form.querySelectorAll('input').forEach((i) => { i.readOnly = true; });
        throw err;
      }
      toast(t('saved'));
      after();
    },
  });
  d.querySelector('input').focus();
}

export async function drawerView(el, { user, go, active }) {
  const admin = user.role === 'admin';
  let state = await api.get('/drawer');
  if (!active()) return;
  let counting = false;

  const refresh = async () => { state = await api.get('/drawer'); if (active() && !counting) draw(); };

  async function submit(read, path, body, button, next) {
    const { body: count, total } = read();
    if (total % 250) { toast(t('e_invalid_amount'), 'bad'); return; }
    if (!await confirmDialog({ title: t('confirm_count', { n: num(total) }), body: t('confirm_count_body'), yes: t('submit_count'), no: t('count_again') })) return;
    const result = await api.post(path, { ...body(), ...count });
    onContinue = next;
    counting = true;
    render(el, countResult(result, button));
    el.querySelector('button').focus();
  }
  let onContinue = () => {};
  let read;
  let number = 1;

  function drawStart() {
    counting = true;
    render(el, html`<div class="count-page"><div class="page-head"><div><h1>${t('start_title')}</h1><p>${t('start_body')}</p></div>
      ${admin && html`<button class="btn" data-do="back">${t('back')}</button>`}</div>
      <fieldset class="shift-pick"><legend>${t('which_shift')}</legend><div>${[1, 2].map((n) => html`<label><input type="radio" name="number" value="${n}" ${n === number ? html`checked` : ''}><span>${t('shift_n', { n })}</span></label>`)}</div></fieldset>
      ${countTray()}<div class="row end"><button class="btn primary big" data-do="open">${t('start_shift')}</button></div></div>`);
    read = wireTray(el.querySelector('.tray'));
  }

  function drawEnd() {
    // Its cash is already in the drawer, so the count would be wrong without it.
    if (saleUnconfirmed()) { toast(t('confirm_first'), 'bad'); go('sell'); return; }
    counting = true;
    render(el, html`<div class="count-page"><div class="page-head"><div><h1>${t('end_title', { n: state.shift.number })}</h1><p>${t('end_body')}</p></div>
      <button class="btn" data-do="back">${t('back')}</button></div>
      ${countTray()}<label class="field"><span>${t('note_optional')}</span><input name="note" maxlength="300" autocomplete="off"></label>
      <div class="row end"><button class="btn primary big" data-do="close">${t('submit_count')}</button></div></div>`);
    read = wireTray(el.querySelector('.tray'));
  }

  function draw() {
    counting = false;
    const { shift, live } = state;
    const moves = html`<button class="btn" data-do="move" data-type="in">${t('move_title_in')}</button><button class="btn" data-do="move" data-type="out">${t('move_title_out')}</button>`;
    if (!shift && !admin) { drawStart(); return; }
    if (!shift) {
      render(el, html`<div class="drawer-page"><h1>${t('no_shift')}</h1>
        <div class="till"><p>${t('in_drawer_now')}</p><div class="till-total">${money(state.balance ?? 0)} <small>${t('iqd')}</small></div></div>
        <div class="row"><button class="btn primary" data-do="count-start">${t('start_shift')}</button>${moves}</div><p class="muted">${t('move_help')}</p></div>`);
      return;
    }
    if (!shift.mine && !admin) {
      render(el, html`<div class="empty"><h1>${t('not_yours', { name: shift.user_name, n: shift.number })}</h1>
        <p>${t('not_yours_body', { name: shift.user_name })}</p><button class="btn primary" data-do="refresh">${t('check_again')}</button></div>`);
      return;
    }
    render(el, html`<div class="drawer-page"><div class="page-head"><div><h1>${t('shift_running', { n: shift.number })}</h1>
        <p>${t('shift_open_since', { name: shift.user_name, time: time(shift.opened_at) })}</p></div>
        <button class="btn primary" data-do="count-end">${t('end_shift')}</button></div>
      ${live && html`<div class="till"><p>${t('in_drawer_now')}</p><div class="till-total">${money(live.expected)} <small>${t('iqd')}</small></div>
        ${equation({ opening: shift.opening_counted, sales: live.sales_total, cash_in: live.cash_in, cash_out: live.cash_out })}</div>`}
      <div class="row">${moves}</div><p class="muted">${t('move_help')}</p></div>`);
  }

  actions(el, {
    refresh,
    back: () => refresh(),
    move: ({ type }) => moveDialog(type, () => refresh().catch(() => {})),
    'count-start': drawStart,
    'count-end': drawEnd,
    continue: () => onContinue(),
    open: () => {
      number = Number(el.querySelector('[name=number]:checked').value);
      return submit(read, '/drawer/open', () => ({ number }), t('start_selling'), () => go('sell'));
    },
    close: () => submit(read, '/drawer/close', () => ({ shift_id: state.shift.id, note: el.querySelector('[name=note]').value }), t('done'), refresh),
  });

  draw();
  const timer = admin && setInterval(() => { if (!counting && !document.hidden) refresh().catch(() => {}); }, REFRESH_MS);
  return () => clearInterval(timer);
}

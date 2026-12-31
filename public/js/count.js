import { num, t } from './i18n.js';
import { html, icon, money, verdict } from './ui.js';

export const NOTES = [50000, 25000, 10000, 5000, 1000, 500, 250];

/** The cash drawer: one compartment for each note. */
export const countTray = () => html`<div class="tray">
  <div class="slots">${NOTES.map((n) => html`<div class="slot note-${n}">
    <div class="note"><bdi dir="ltr">${num(n)}</bdi></div>
    <div class="stepper"><button type="button" class="step" data-step="-1" data-note="${n}" aria-label="${t('remove_one')}, ${num(n)}">${icon('minus')}</button>
      <input inputmode="numeric" data-count="${n}" placeholder="0" maxlength="5" aria-label="${t('notes_of', { n: num(n) })}" autocomplete="off">
      <button type="button" class="step" data-step="1" data-note="${n}" aria-label="${t('add_one')}, ${num(n)}">${icon('plus')}</button></div>
    <div class="slot-total" data-sub="${n}">${money(0)}</div>
  </div>`)}</div>
  <div class="tray-lip"><span>${t('counted_total')}</span><strong><span data-counted>${money(0)}</span> <small>${t('iqd')}</small></strong></div>
</div>`;

/** Keeps the tray's totals in step with what is typed. Returns a reader for the current count. */
export function wireTray(root) {
  const inputs = [...root.querySelectorAll('[data-count]')];
  const read = () => {
    const counts = {};
    let total = 0;
    for (const input of inputs) {
      const qty = Number(input.value) || 0;
      if (qty) counts[input.dataset.count] = qty;
      total += qty * input.dataset.count;
    }
    return { counts, total };
  };
  const update = () => {
    for (const input of inputs) {
      const clean = input.value.replace(/\D/g, '');
      if (clean !== input.value) input.value = clean;
      const sub = root.querySelector(`[data-sub="${input.dataset.count}"]`);
      sub.innerHTML = String(money(input.value * input.dataset.count));
      sub.closest('.slot').classList.toggle('filled', Number(input.value) > 0);
    }
    root.querySelector('[data-counted]').innerHTML = String(money(read().total));
  };
  root.addEventListener('input', (e) => { if (e.target.dataset.count) update(); });
  root.addEventListener('focusin', (e) => { if (e.target.dataset.count) e.target.select(); });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.dataset.count) return;
    e.preventDefault();
    inputs[inputs.indexOf(e.target) + 1]?.focus();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const input = root.querySelector(`[data-count="${b.dataset.note}"]`);
    input.value = Math.max(0, Math.min(99999, Number(input.value) + Number(b.dataset.step))) || '';
    update();
  });
  return read;
}

/** What the person sees after submitting: correct, short or over. */
export function countResult(r, button) {
  const kind = r.difference === null ? 'first' : r.difference === 0 ? 'correct' : r.difference < 0 ? 'short' : 'over';
  return html`<section class="result ${kind}">
    <div class="tick">${icon(r.difference ? 'alert' : 'check')}</div>
    <h1>${kind === 'first' ? t('first_count') : t(kind, { n: num(Math.abs(r.difference)) })}</h1>
    <p>${t(`${kind === 'first' ? 'first_count' : kind}_body`)}</p>
    <dl><div><dt>${t('counted_total')}</dt><dd>${money(r.counted)}</dd></div>
      ${r.expected !== null && html`<div><dt>${t('expected')}</dt><dd>${money(r.expected)}</dd></div>`}</dl>
    <button class="btn primary big" data-do="continue">${button}</button>
  </section>`;
}

/** Opening + sales + in - out, written as the sum it is. */
export const equation = (x) => html`<dl class="equation">
  <div><dt>${t('opening')}</dt><dd>${money(x.opening)}</dd></div>
  <div data-op="+"><dt>${t('sales')}</dt><dd>${money(x.sales)}</dd></div>
  <div data-op="+"><dt>${t('cash_in')}</dt><dd>${money(x.cash_in)}</dd></div>
  <div data-op="−"><dt>${t('cash_out')}</dt><dd>${money(x.cash_out)}</dd></div>
</dl>`;
export { verdict };

import { num, t } from './i18n.js';
import { html, icon, money, verdict } from './ui.js';

export const NOTES = [50000, 25000, 10000, 5000, 1000, 500, 250];

/** The cash drawer: one compartment for each note, and the total, which can also be typed. */
export const countTray = () => html`<div class="tray">
  <div class="slots">${NOTES.map((n) => html`<div class="slot note-${n}">
    <div class="note"><bdi dir="ltr">${num(n)}</bdi></div>
    <div class="stepper"><button type="button" class="step" data-step="-1" data-note="${n}" aria-label="${t('remove_one')}, ${num(n)}">${icon('minus')}</button>
      <input inputmode="numeric" data-count="${n}" placeholder="0" maxlength="5" aria-label="${t('notes_of', { n: num(n) })}" autocomplete="off">
      <button type="button" class="step" data-step="1" data-note="${n}" aria-label="${t('add_one')}, ${num(n)}">${icon('plus')}</button></div>
    <div class="slot-total" data-sub="${n}">${money(0)}</div>
  </div>`)}</div>
  <label class="tray-lip"><span>${t('counted_total')}<small>${t('type_total')}</small></span>
    <span class="total"><input data-counted inputmode="numeric" dir="ltr" placeholder="0" autocomplete="off"><small>${t('iqd')}</small></span></label>
</div>`;

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const digits = (v) => v.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d)).replace(/\D/g, '');

/**
 * Keeps the tray's totals in step with what is typed. The last thing used wins: typing a total
 * clears the notes, and counting a note replaces a typed total. Returns a reader for the count.
 */
export function wireTray(root) {
  const inputs = [...root.querySelectorAll('[data-count]')];
  const totalInput = root.querySelector('[data-counted]');
  let typed = null;
  const read = () => {
    if (typed !== null) return { body: { counted: typed }, total: typed };
    const counts = {};
    let total = 0;
    for (const input of inputs) {
      const qty = Number(input.value) || 0;
      if (qty) counts[input.dataset.count] = qty;
      total += qty * input.dataset.count;
    }
    return { body: { counts }, total };
  };
  const update = () => {
    for (const input of inputs) {
      const clean = digits(input.value);
      if (clean !== input.value) input.value = clean;
      const sub = root.querySelector(`[data-sub="${input.dataset.count}"]`);
      sub.innerHTML = String(money(input.value * input.dataset.count));
      sub.closest('.slot').classList.toggle('filled', Number(input.value) > 0);
    }
  };
  const updateFromNotes = () => {
    typed = null;
    update();
    const { total } = read();
    totalInput.value = total ? num(total) : '';
  };
  const updateFromTotal = () => {
    // Keep the caret after the same digit when the commas move.
    const after = digits(totalInput.value.slice(totalInput.selectionStart)).length;
    const clean = digits(totalInput.value).slice(0, 9);
    typed = clean ? Number(clean) : null;
    totalInput.value = clean && num(clean);
    let caret = totalInput.value.length;
    for (let left = after; left > 0 && caret > 0; caret--) if (totalInput.value[caret - 1] !== ',') left--;
    totalInput.setSelectionRange(caret, caret);
    for (const input of inputs) input.value = '';
    update();
  };
  root.addEventListener('input', (e) => { if (e.target === totalInput) updateFromTotal(); else if (e.target.dataset.count) updateFromNotes(); });
  root.addEventListener('focusin', (e) => { if (e.target === totalInput || e.target.dataset.count) e.target.select(); });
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
    updateFromNotes();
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

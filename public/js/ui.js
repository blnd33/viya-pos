import { errorText, num, t } from './i18n.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const part = (v) => {
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  if (v === null || v === undefined || v === false) return '';
  return String(v).replace(/[&<>"']/g, (c) => ESC[c]);
};
/** Builds markup. Every value is escaped unless it was itself built with `html`. */
export const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + part(values[i - 1]) + s));

export const money = (n) => html`<bdi dir="ltr" class="num">${num(n)}</bdi>`;

export const verdict = (difference) => {
  if (difference === null || difference === undefined) return html`<span class="muted">-</span>`;
  const kind = difference === 0 ? 'correct' : difference < 0 ? 'short' : 'over';
  return html`<span class="verdict ${kind}">${t(kind, { n: num(Math.abs(difference)) })}</span>`;
};

const PATHS = {
  sell: '<path d="M4 9h16l-1.5 11h-13zM8 9l3-5M16 9l-3-5M9 13v3M15 13v3"/>',
  drawer: '<path d="M3 6h18v12H3zM3 13h6l1 2h4l1-2h6"/>',
  reports: '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>',
  shifts: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  items: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.800 3.5 5.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', alert: '<path d="M12 6.5v7M12 17.2v.1"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
};
export const icon = (name) => new Safe(`<svg class="icon icon-${name}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`);

export const render = (el, markup) => { el.innerHTML = String(markup); return el; };

/** Handles clicks on `data-do="name"` inside `el`. Buttons are disabled while an async action runs. */
export function actions(el, map) {
  el.addEventListener('click', async (e) => {
    const target = e.target.closest('[data-do]');
    const fn = target && el.contains(target) && map[target.dataset.do];
    if (!fn) return;
    const result = fn(target.dataset, target);
    if (!(result instanceof Promise)) return;
    target.disabled = true;
    try { await result; } catch (err) { toast(errorText(err), 'bad'); if (!err.code) console.error(err); } finally { target.disabled = false; }
  });
}

export function toast(message, kind = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  render(el, html`${icon(kind === 'bad' ? 'alert' : 'check')}<span>${message}</span>`);
  // An open dialog covers the page, so the message has to live inside it to be seen.
  const host = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.getElementById('toasts');
  host.append(el);
  setTimeout(() => el.remove(), kind === 'bad' ? 6000 : 2500);
}

export function openDialog(markup, { kind = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = kind;
  render(d, markup);
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  d.showModal();
  return d;
}

/** Resolves true only when the person presses the confirm button. */
export const confirmDialog = ({ title, body, yes, no = t('cancel') }) => new Promise((resolve) => {
  const d = openDialog(html`<h2>${title}</h2><p>${body}</p>
    <div class="row end"><button class="btn" data-close>${no}</button><button class="btn primary" data-yes>${yes}</button></div>`, { kind: 'alert' });
  let ok = false;
  d.querySelector('[data-yes]').addEventListener('click', () => { ok = true; d.close(); });
  d.addEventListener('close', () => resolve(ok));
});

/** A form in a dialog. Stays open, showing the reason, when saving fails. */
export function formDialog({ title, body, submit = t('save'), extra = '', onSubmit }) {
  const d = openDialog(html`<form novalidate><h2>${title}</h2>${body}<p class="error" role="alert" hidden></p>
    <div class="row end">${extra}<span class="grow"></span><button type="button" class="btn" data-close>${t('cancel')}</button>
    <button class="btn primary">${submit}</button></div></form>`);
  const form = d.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('.primary');
    const error = form.querySelector('.error');
    button.disabled = true;
    error.hidden = true;
    try {
      await onSubmit(Object.fromEntries(new FormData(form)), form);
      d.close();
    } catch (err) {
      if (!err.code) console.error(err);
      error.textContent = errorText(err);
      error.hidden = false;
      button.disabled = false;
    }
  });
  return d;
}

export const field = (label, name, value = '', attrs = '') =>
  html`<label class="field"><span>${label}</span><input name="${name}" value="${value}" autocomplete="off" ${new Safe(attrs)}></label>`;

/** Reads a typed amount such as "12,500". Anything that is not a number becomes 0, which the server refuses. */
export const readAmount = (v) => { const n = Number(String(v).replace(/[,\s]/g, '')); return Number.isFinite(n) ? n : 0; };

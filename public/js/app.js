import { api, whenSignedOut } from './api.js';
import { canInstall, install, startWorker } from './install.js';
import { applyLang, errorText, getLang, setZone, t } from './i18n.js';
import { actions, html, icon, render, toast } from './ui.js';
import { sellView, forgetSale, saleUnconfirmed } from './views/sell.js';
import { drawerView } from './views/drawer.js';
import { reportsView, shiftsView } from './views/reports.js';
import { itemsView } from './views/items.js';
import { usersView } from './views/users.js';

const root = document.getElementById('app');
const VIEWS = { sell: sellView, drawer: drawerView, reports: reportsView, shifts: shiftsView, items: itemsView, users: usersView };
const CASHIER = ['sell', 'drawer'];

let user = null;
let leave = null;
let visit = 0;
let failed = null;

const pages = () => (user.role === 'admin' ? Object.keys(VIEWS) : CASHIER);
const current = () => { const p = location.hash.slice(2); return pages().includes(p) ? p : 'sell'; };
export const go = (page) => { if (location.hash === `#/${page}`) show(); else location.hash = `#/${page}`; };
const switchLang = () => { applyLang(getLang() === 'ar' ? 'en' : 'ar'); connection(); if (user) shell(); else signIn(); };

function connection() {
  const box = document.getElementById('offline');
  box.hidden = navigator.onLine;
  box.textContent = navigator.onLine ? '' : t('offline_bar');
  document.documentElement.classList.toggle('offline', !navigator.onLine);
}

function closeDialogs() { document.querySelectorAll('dialog').forEach((d) => d.close()); }

function signIn(message = '') {
  user = null;
  leave?.();
  leave = null;
  visit++;
  closeDialogs();
  render(root, html`<main class="signin">
    <button class="lang" data-do="lang" lang="${getLang() === 'ar' ? 'en' : 'ar'}">${t('other_language')}</button>
    <form>
      <img class="logo" src="/img/logo.svg" alt="VIYA Institutes &amp; Vocational High Schools" width="270" height="128">
      <h1>${t('sign_in')}</h1>
      <p>${t('sign_in_hint')}</p>
      <div class="joined">
        <label><input name="username" placeholder=" " autocomplete="username" autocapitalize="none" spellcheck="false" required><span>${t('username')}</span></label>
        <label><input name="password" type="password" placeholder=" " autocomplete="current-password" required><span>${t('password')}</span></label>
      </div>
      <p class="error" role="alert" ${message ? '' : html`hidden`}>${message}</p>
      <button class="btn primary big">${t('sign_in')}</button>
      <button type="button" class="link" data-do="install" ${canInstall() ? '' : html`hidden`}>${t('install_app')}</button>
    </form></main>`);
  const form = root.querySelector('form');
  form.username.focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('.primary');
    button.disabled = true;
    try {
      start(await api.post('/login', { username: form.username.value, password: form.password.value }));
    } catch (err) {
      const box = form.querySelector('.error');
      box.textContent = errorText(err);
      box.hidden = false;
      button.disabled = false;
      form.password.select();
    }
  });
}

function shell() {
  closeDialogs();
  render(root, html`<header class="bar">
      <a class="brand" href="#/sell"><img src="/img/logo.svg" alt="VIYA" height="46"></a>
      <nav>${pages().map((p) => html`<a href="#/${p}">${icon(p)}<span>${t(p)}</span></a>`)}</nav>
      <div class="who"><button class="avatar" popovertarget="account" aria-label="${t('account')}">${[...user.name][0].toUpperCase()}</button>
        <div id="account" class="menu" popover><p>${user.name}<small>${t(`role_${user.role}`)}</small></p>
          <button data-do="lang" lang="${getLang() === 'ar' ? 'en' : 'ar'}">${t('other_language')}</button>
          <button class="out" data-do="out">${t('sign_out')}</button></div></div>
    </header><main id="view"></main>`);
  show();
}

async function show() {
  if (!user) return;
  leave?.();
  leave = null;
  failed = null;
  const page = current();
  const mine = ++visit;
  for (const a of root.querySelectorAll('nav a')) {
    if (a.hash === `#/${page}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  // A fresh element per visit drops every listener the last page added.
  const view = document.createElement('main');
  view.id = 'view';
  view.className = `view-${page}`;
  root.querySelector('#view').replaceWith(view);
  try {
    const cleanup = await VIEWS[page](view, { user, go, active: () => mine === visit });
    if (mine === visit) leave = cleanup; else cleanup?.();
  } catch (err) {
    if (mine !== visit) return;
    if (!err.code) console.error(err);
    failed = show;
    render(view, html`<div class="empty"><p>${errorText(err)}</p><button class="btn primary" data-do="retry">${t('try_again')}</button></div>`);
    view.querySelector('button').addEventListener('click', show);
  }
}

function start(session) {
  user = session;
  setZone(session.time_zone);
  shell();
}

actions(root, {
  install,
  boot: () => boot(),
  lang: switchLang,
  out: async () => {
    document.getElementById('account')?.hidePopover();
    if (saleUnconfirmed()) { toast(t('confirm_first'), 'bad'); go('sell'); return; }
    await api.post('/logout'); forgetSale(); location.hash = ''; signIn();
  },
});
whenSignedOut(() => { if (user) signIn(t('e_signed_out')); });
addEventListener('hashchange', show);

async function boot() {
  failed = null;
  try {
    start(await api.get('/me'));
  } catch (err) {
    if (err.code === 'signed_out') { signIn(); return; }
    failed = boot;
    render(root, html`<main class="empty"><img src="/img/logo.svg" alt="VIYA" width="250"><p>${errorText(err)}</p>
      <button class="btn primary" data-do="boot">${t('try_again')}</button></main>`);
  }
}
addEventListener('offline', connection);
// A page that could not load tries again by itself; one that did load is left as it is.
addEventListener('online', () => { connection(); failed?.(); });

applyLang();
connection();
startWorker();
boot();

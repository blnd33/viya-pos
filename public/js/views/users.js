import { api } from '../api.js';
import { t } from '../i18n.js';
import { actions, field, formDialog, html, render, toast } from '../ui.js';

export async function usersView(el, { active }) {
  let users = await api.get('/users');
  if (!active()) return;

  function draw() {
    render(el, html`<div class="page narrow"><div class="page-head"><div><h1>${t('users')}</h1><p>${t('users_help')}</p></div><button class="btn primary" data-do="edit">${t('add_user')}</button></div>
      <section class="panel"><div class="scroll"><table class="list"><thead><tr><th>${t('name')}</th><th>${t('username')}</th><th>${t('role')}</th><th></th></tr></thead><tbody>
      ${users.map((u) => html`<tr data-do="edit" data-id="${u.id}" class="${u.active ? '' : 'off'}"><td><button class="link">${u.name}</button></td><td><bdi>${u.username}</bdi></td>
        <td>${t(`role_${u.role}`)}</td><td>${!u.active && html`<span class="tag">${t('disabled')}</span>`}</td></tr>`)}</tbody></table></div></section></div>`);
  }

  function edit({ id }) {
    const u = users.find((x) => x.id === Number(id));
    formDialog({
      title: t(u ? 'edit_user' : 'add_user'),
      body: html`${field(t('name'), 'name', u?.name ?? '', 'maxlength="60" dir="auto"')}${field(t('username'), 'username', u?.username ?? '', 'maxlength="40" dir="auto" autocapitalize="none" spellcheck="false"')}
        <label class="field"><span>${t(u ? 'new_password' : 'password_new')}</span><input type="password" name="password" autocomplete="new-password"></label>
        <fieldset class="roles"><legend>${t('role')}</legend>${['cashier', 'admin'].map((r) => html`<label class="check"><input type="radio" name="role" value="${r}" ${r === (u?.role ?? 'cashier') ? html`checked` : ''}>
          <span><b>${t(`role_${r}`)}</b>: ${t(`role_${r}_help`)}</span></label>`)}</fieldset>
        ${u && html`<label class="check"><input type="checkbox" name="active" ${u.active ? html`checked` : ''}> ${t('can_sign_in')}</label>`}`,
      onSubmit: async (f) => {
        if (u) await api.put(`/users/${u.id}`, { ...f, active: f.active === 'on' }); else await api.post('/users', f);
        toast(t('saved'));
        users = await api.get('/users');
        if (active()) draw();
      },
    });
  }
  actions(el, { edit });
  draw();
}

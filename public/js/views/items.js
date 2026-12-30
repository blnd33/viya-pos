import { api } from '../api.js';
import { nameOf, t } from '../i18n.js';
import { actions, confirmDialog, field, formDialog, html, money, readAmount, render, toast } from '../ui.js';

export async function itemsView(el, { active }) {
  let data = await api.get('/catalog?all=1');
  if (!active()) return;
  let selected = 0;

  const reload = async () => { data = await api.get('/catalog?all=1'); if (active()) draw(); };
  const names = (x) => html`<div class="two"><label class="field"><span>${t('name_ar')}</span><input name="name_ar" dir="rtl" lang="ar" maxlength="80" value="${x.name_ar ?? ''}" autocomplete="off"></label>
    <label class="field"><span>${t('name_en')}</span><input name="name_en" dir="ltr" lang="en" maxlength="80" value="${x.name_en ?? ''}" autocomplete="off"></label></div><p class="muted small">${t('name_help')}</p>`;

  function draw() {
    if (selected && !data.categories.some((c) => c.id === selected)) selected = 0;
    const items = data.items.filter((i) => !selected || i.category_id === selected);
    const count = (id) => data.items.filter((i) => i.category_id === id).length;
    const catName = Object.fromEntries(data.categories.map((c) => [c.id, nameOf(c)]));
    render(el, html`<div class="page"><div class="page-head"><h1>${t('items')}</h1><div class="row">
        <button class="btn" data-do="category">${t('add_category')}</button>
        ${data.categories.length > 0 && html`<button class="btn primary" data-do="item">${t('add_item')}</button>`}</div></div>
      ${!data.categories.length ? html`<div class="empty"><p>${t('first_category')}</p><button class="btn primary" data-do="category">${t('add_category')}</button></div>` : html`<div class="items-layout">
        <ul class="cat-list" aria-label="${t('categories')}"><li><button data-do="select" data-id="0" aria-pressed="${!selected}">${t('all')} <span>${data.items.length}</span></button></li>
          ${data.categories.map((c) => html`<li><button data-do="select" data-id="${c.id}" aria-pressed="${selected === c.id}">${nameOf(c)} <span>${count(c.id)}</span></button>
            <button class="link" data-do="category" data-id="${c.id}" aria-label="${t('edit_category')}, ${nameOf(c)}">${t('edit')}</button></li>`)}</ul>
        <section class="panel">${items.length ? html`<div class="scroll"><table class="list"><thead><tr><th>${t('name')}</th><th>${t('category')}</th><th class="n">${t('price')}</th><th></th></tr></thead><tbody>
          ${items.map((i) => html`<tr data-do="item" data-id="${i.id}" class="${i.active ? '' : 'off'}"><td><button class="link">${nameOf(i)}</button></td><td>${catName[i.category_id]}</td>
            <td class="n">${money(i.price)}</td><td>${!i.active && html`<span class="tag">${t('hidden')}</span>`}</td></tr>`)}</tbody></table></div>`
      : html`<div class="empty"><p>${t('first_item')}</p><button class="btn primary" data-do="item">${t('add_item')}</button></div>`}</section></div>`}</div>`);
  }

  const save = (path, id, body) => (id ? api.put(`${path}/${id}`, body) : api.post(path, body));
  const saved = async () => { toast(t('saved')); await reload(); };

  function withDelete(d, path, x, body) {
    d.querySelector('[data-delete]')?.addEventListener('click', async () => {
      if (!await confirmDialog({ title: t('delete_item', { n: nameOf(x) }), body, yes: t('delete') })) return;
      try { await api.del(`${path}/${x.id}`); d.close(); await saved(); } catch (err) { toast(t(`e_${err.code}`), 'bad'); }
    });
  }
  const deleteButton = (x) => (x ? html`<button type="button" class="btn danger" data-delete>${t('delete')}</button>` : '');

  function editCategory({ id }) {
    const c = data.categories.find((x) => x.id === Number(id));
    const d = formDialog({
      title: t(c ? 'edit_category' : 'add_category'), body: names(c ?? {}), extra: deleteButton(c),
      onSubmit: async (f) => { const r = await save('/categories', c?.id, f); if (!c) selected = r.id; await saved(); },
    });
    withDelete(d, '/categories', c, t('delete_category_body'));
  }

  function editItem({ id }) {
    const i = data.items.find((x) => x.id === Number(id));
    const cat = i?.category_id ?? (selected || data.categories[0].id);
    const d = formDialog({
      title: t(i ? 'edit_item' : 'add_item'), extra: deleteButton(i),
      body: html`${names(i ?? {})}<div class="two">${field(t('price_iqd'), 'price', i?.price ?? '', 'inputmode="numeric" dir="ltr"')}
        <label class="field"><span>${t('category')}</span><select name="category_id">${data.categories.map((c) => html`<option value="${c.id}" ${c.id === cat ? html`selected` : ''}>${nameOf(c)}</option>`)}</select></label></div>
        ${field(t('barcode'), 'barcode', i?.barcode ?? '', 'dir="ltr" maxlength="60"')}
        <label class="check"><input type="checkbox" name="active" ${!i || i.active ? html`checked` : ''}> ${t('for_sale')}</label>`,
      onSubmit: async (f) => {
        await save('/items', i?.id, { ...f, price: readAmount(f.price), category_id: Number(f.category_id), active: f.active === 'on' });
        await saved();
      },
    });
    // A scanner ends with Enter, which must not save a half-filled form.
    d.querySelector('[name=barcode]').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    withDelete(d, '/items', i, t('delete_item_body'));
  }

  actions(el, { select: ({ id }) => { selected = Number(id); draw(); }, category: editCategory, item: editItem });
  draw();
}

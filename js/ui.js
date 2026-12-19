// Shared interface helpers: translation, formatting, icons, modals, forms, tables.
import { DICT } from './i18n.js';
import { db, parse, plateText } from './store.js';

/* ---------- language ---------- */
let stored = 'fr';
try { stored = localStorage.getItem('atlascar.lang') || 'fr'; } catch (e) {}
export let lang = stored;
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('atlascar.lang', l); } catch (e) {}
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}
export function t(k, v) {
  const e = DICT[k];
  let s = e ? e[lang === 'ar' ? 1 : 0] : k;
  if (v) for (const x in v) s = s.replaceAll('{' + x + '}', v[x]);
  return s;
}
export const L = o => (lang === 'ar' ? o.ar : o.fr) || o.fr;

/* ---------- formatting ---------- */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }), nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num = n => nf.format(Math.round(n));
export const money = n => `<span class="num">${nf.format(Math.round(n))} ${lang === 'ar' ? 'د.م' : 'DH'}</span>`;
export const money2 = n => `${nf2.format(n)} DH`;
const loc = () => lang === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR';
export const fdate = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => s ? new Intl.DateTimeFormat(loc(), o).format(parse(s)) : '—';
export const fshort = s => fdate(s, { day: 'numeric', month: 'short' });
export const arrow = () => (lang === 'ar' ? '←' : '→');
export const initials = n => n.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

/* ---------- icons ---------- */
const I = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  book: '<rect x="8" y="2.5" width="8" height="4" rx="1"/><path d="M16 4.5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h2M9 12h6M9 16h4"/>',
  car: '<path d="M5 17H3.5v-4.5l2-5.5h13l2 5.5V17H19M4 12.5h16M9.5 17h5"/><circle cx="7.3" cy="17" r="2.2"/><circle cx="16.7" cy="17" r="2.2"/>',
  users: '<circle cx="9" cy="8" r="3.8"/><path d="M2 20.5a7 7 0 0 1 14 0M16.5 4.4a3.8 3.8 0 0 1 0 7.2M22 20.5a7 7 0 0 0-4-6.3"/>',
  file: '<path d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5z"/><path d="M14 2.5v5h5M9 13h6M9 17h4"/>',
  receipt: '<path d="M5.5 2.5v19l2.5-1.8 2 1.8 2-1.8 2 1.8 2-1.8 2.5 1.8v-19z"/><path d="M9 8h6M9 12h6"/>',
  wallet: '<rect x="2.5" y="5.5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M16 15h2"/>',
  wrench: '<path d="M14.6 6.4a4.3 4.3 0 0 0 5.2 5.2l-8.900 8.900a2.200 2.200 0 0 1-3.100-3.100z"/><path d="M14.600 6.400a4.300 4.300 0 0 1 5.200-1.900l-3 3 .700 2 2 .700"/>',
  alert: '<path d="M12 3.500 2.500 20h19zM12 10v4.500M12 17.300v.200"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="M4.500 12.500l5 5 10-11"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.500 20.500-4.300-4.300"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  out: '<path d="M7 17 17 7M9 7h8v8"/>', in: '<path d="M17 7 7 17M15 17H7V9"/>',
  print: '<path d="M7 8V3h10v5M7 17H4.500a1.500 1.500 0 0 1-1.500-1.500v-6A1.500 1.500 0 0 1 4.500 8h15A1.500 1.500 0 0 1 21 9.500v6a1.500 1.500 0 0 1-1.500 1.500H17"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  chat: '<path d="M20.500 11.500a8.500 8.500 0 0 1-12.700 7.400L3.500 20.500l1.600-4.300a8.500 8.500 0 1 1 15.400-4.700z"/>',
  down: '<path d="M12 3.500v12M7 11l5 5 5-5M4.500 20.500h15"/>', ban: '<circle cx="12" cy="12" r="9"/><path d="M5.700 5.700l12.600 12.600"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="1.500"/><path d="M9 7.500h.010M15 7.500h.010M9 11.500h.010M15 11.500h.010M10 21v-4h4v4"/>',
  phone: '<path d="M5 3.500h3.500l1.500 4.500-2 1.500a12 12 0 0 0 6.500 6.500l1.500-2 4.500 1.500V19a2 2 0 0 1-2 2A16 16 0 0 1 3 5.500a2 2 0 0 1 2-2z"/>',
  wa: '<path d="M20.500 11.500a8.500 8.500 0 0 1-12.700 7.400L3.500 20.500l1.600-4.300a8.500 8.500 0 1 1 15.400-4.700z"/><path d="M9.300 8.200c-.300 2.300 2.300 5.800 5.700 6.300l1-1.500-1.800-1-.700.800c-.900-.400-1.700-1.200-2.100-2.100l.800-.700-1-1.800z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.500a8 8 0 0 1 16 0"/>', lock: '<rect x="4.500" y="10.500" width="15" height="10" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>', logout: '<path d="M15 4.500h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>', trash: '<path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4.500 20.500h15"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.200 3 14.800 0 18M12 3c-3 3.200-3 14.800 0 18"/>', bolt: '<path d="M13 2.500 5 13.500h6l-1 8 8-11h-6z"/>',
  mountain: '<path d="M2.500 19.500 9 7l3.500 6 2.500-3.500 6.500 10z"/>',
};
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

/* ---------- small components ---------- */
export const plate = c => `<span class="plate" title="${esc(plateText(c))}"><span>${esc(c.plate.n)}</span><span>${esc(c.plate.l)}</span><span>${esc(c.plate.r)}</span></span>`;
export const badge = (label, color = '') => `<span class="badge ${color}">${esc(label)}</span>`;
const RES_COLOR = { pending: 'amber', confirmed: 'blue', active: 'green', done: '', cancelled: 'red', late: 'red' };
export const resBadge = (r, late) => badge(t('st.' + (late ? 'late' : r.status)), RES_COLOR[late ? 'late' : r.status]);
const INV_COLOR = { paid: 'green', partial: 'amber', unpaid: 'blue', overdue: 'red' };
export const invBadge = s => badge(t('inv.' + s), INV_COLOR[s]);
const CAR_COLOR = { available: 'green', rented: 'blue', reserved: 'violet', maintenance: 'amber', off: 'red' };
export const carBadge = s => badge(t('car.' + s), CAR_COLOR[s]);
export const avatar = c => `<span class="avatar ${c.type === 'company' ? 'co' : ''}">${c.type === 'company' ? icon('building') : esc(initials(c.name))}</span>`;
export const who = c => c ? `<span class="who">${avatar(c)}<span><b>${esc(c.name)}</b><small><bdi>${esc(c.type === 'company' ? c.contact || c.city : c.phone)}</bdi></small></span></span>` : '—';

export function carArt(c) {
  const tall = ['suv', 'van'].includes(c.cat);
  const body = tall
    ? 'M10 58c0-10 3-16 12-18l14-3c8-14 20-21 44-21h36c20 0 30 8 40 21l22 4c8 2 12 7 12 15v4c0 3-2 5-5 5H15c-3 0-5-2-5-5z'
    : 'M10 58c0-8 4-13 14-15l24-4c10-12 22-18 44-18h20c18 0 30 6 42 18l22 4c9 2 14 7 14 15v2c0 3-2 5-5 5H15c-3 0-5-2-5-5z';
  const win = tall ? 'M44 37c7-10 17-15 36-15h14v15zM100 22h16c14 0 23 6 30 15h-46z' : 'M56 39c8-9 18-13 36-13h6v13zM104 26h8c14 0 23 5 32 13h-40z';
  const light = /^#(f|e|d)/i.test(c.color);
  return `<svg viewBox="0 0 200 84" role="img" aria-label="${esc(c.brand + ' ' + c.model)}"><ellipse cx="100" cy="76" rx="86" ry="4" fill="#0F1A33" opacity=".1"/><path d="${body}" fill="${esc(c.color)}" ${light ? 'stroke="#C5CBD8" stroke-width="1.5"' : ''}/><path d="${win}" fill="#fff" opacity="${light ? '.9' : '.5'}" ${light ? 'stroke="#C5CBD8"' : ''}/><circle cx="52" cy="63" r="13" fill="#0F1A33"/><circle cx="52" cy="63" r="5.500" fill="#C5CBD8"/><circle cx="150" cy="63" r="13" fill="#0F1A33"/><circle cx="150" cy="63" r="5.500" fill="#C5CBD8"/></svg>`;
}

/* table that becomes stacked cards on a phone */
export function table(cols, rows, { action, empty } = {}) {
  if (!rows.length) return `<div class="empty"><b>${esc(empty?.[0] || t('empty.title'))}</b>${esc(empty?.[1] || t('empty.text'))}</div>`;
  return `<div class="table-wrap"><table class="t"><thead><tr>${cols.map(c => `<th class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
    `<tr ${action ? `data-action="${action}" data-id="${r.id}" tabindex="0"` : ''}>${cols.map((c, i) => `<td class="${c.cls || ''} ${i === 0 ? 'lead' : ''}" data-label="${esc(c.label)}">${c.cell(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- actions (event delegation) ---------- */
const actions = {}, submits = {};
export const on = (name, fn) => { actions[name] = fn; };
export const onSubmit = (name, fn) => { submits[name] = fn; };
let guard = () => true;
export const setGuard = f => { guard = f; };
export const run = (name, data = {}, el, e) => { if (!guard(name)) return toast(t('perm.denied')); return actions[name]?.(data, el, e); };
let refreshFn = () => {};
export const setRefresh = fn => { refreshFn = fn; };
export const refresh = () => refreshFn();
let reshellFn = () => {};
export const setReshell = fn => { reshellFn = fn; };
export const reshell = () => reshellFn();

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const inner = e.target.closest('a[href],button,input,select,label');
  if (inner && inner !== el && el.contains(inner) && !inner.dataset.action) return;
  run(el.dataset.action, el.dataset, el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Enter' && e.target.matches('tr[data-action]')) run(e.target.dataset.action, e.target.dataset, e.target, e);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.dataset.submit;
  if (!guard(name)) return toast(t('perm.denied'));
  if (submits[name]) submits[name](readForm(f), f);
});

/* ---------- overlays ---------- */
const stack = [];
export function openModal({ title, sub = '', body, foot = '', size = '', form }) {
  const o = document.createElement('div');
  o.className = 'overlay' + (size === 'sheet' ? ' sheet-o' : '');
  const inner = `<div class="modal-body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
  o.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true"><header><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="icon-btn" data-action="close-modal" aria-label="${t('close')}">${icon('x')}</button></header>${form ? `<form data-submit="${form}" novalidate>${inner}</form>` : inner}</div>`;
  o.addEventListener('mousedown', e => { if (e.target === o) closeModal(); });
  document.body.append(o); stack.push(o);
  o.querySelector('input:not([type=hidden]),select,textarea')?.focus({ preventScroll: true });
  return o;
}
export function closeModal(all) { do { stack.pop()?.remove(); } while (all && stack.length); }
on('close-modal', () => closeModal());
export function confirmBox(text, yes, fn, danger) {
  openModal({ title: t('confirm.title'), body: `<p style="margin:0">${esc(text)}</p>`, size: 'sm', foot: `<button class="btn" data-action="close-modal">${t('cancel')}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-action="confirm-yes">${esc(yes)}</button>` });
  on('confirm-yes', () => { closeModal(); fn(); });
}
export function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = icon('check', 'draw') + esc(msg);
  document.getElementById('toasts').append(el); setTimeout(() => el.remove(), 2800);
}
export function printDoc() {
  document.body.classList.add('printing');
  try { window.print(); } catch (e) {}
  setTimeout(() => document.body.classList.remove('printing'), 400);
}
on('print', printDoc);

/* ---------- forms ---------- */
export function fields(defs, v = {}) {
  return `<div class="form-grid">${defs.filter(Boolean).map(f => {
    if (f.html) return f.html;
    if (f.type === 'section') return `<h3 class="form-sec">${esc(f.label)}</h3>`;
    const val = v[f.name] ?? f.value ?? '', req = f.required ? 'required' : '';
    let input;
    if (f.type === 'select') input = `<select name="${f.name}" ${req}>${f.options.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea name="${f.name}" ${req}>${esc(val)}</textarea>`;
    else if (f.type === 'checkbox') return `<label class="check ${f.span ? 'span2' : ''}" style="${f.span ? 'grid-column:1/-1' : 'align-self:end'}"><input type="checkbox" name="${f.name}" ${val ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
    else input = `<input type="${f.type || 'text'}" name="${f.name}" value="${esc(val)}" ${req} ${f.attrs || ''} ${f.type === 'number' ? 'inputmode="decimal" min="0"' : ''}>`;
    return `<label class="field ${f.span ? 'span2' : ''} ${f.cls || ''}"><span>${esc(f.label)}</span>${input}</label>`;
  }).join('')}</div>`;
}
export function readForm(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') { if (el.dataset.group) { (o[el.dataset.group] ||= []); if (el.checked) o[el.dataset.group].push(el.name); } else o[el.name] = el.checked; }
    else if (el.type === 'number') o[el.name] = el.value === '' ? 0 : Number(el.value);
    else o[el.name] = el.value.trim();
  }
  return o;
}
/* returns true when required fields are filled; otherwise focuses the first missing one */
export function valid(form) {
  const bad = [...form.elements].find(el => el.required && !el.value.trim());
  if (bad) { bad.focus(); bad.style.borderColor = 'var(--red)'; toast(t('form.required')); return false; }
  return true;
}
export const saveBar = (label = t('save')) => `<button type="button" class="btn" data-action="close-modal">${t('cancel')}</button><button class="btn primary" type="submit">${esc(label)}</button>`;

/* ---------- WhatsApp ---------- */
export const waNumber = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '212' + d.slice(1); return d; };
/* builds a wa.me link from one of the agency's message templates, in the client's language */
export function waLink(k, key, ctx = {}) {
  const tpl = db.settings.wa[key] || { fr: '' };
  const vars = { client: k.contact || k.name, agency: db.settings.name, ...ctx };
  const text = ((k.lang === 'ar' && tpl.ar) || tpl.fr || '').replace(/\{(\w+)\}/g, (m, x) => vars[x] ?? m);
  return `https://wa.me/${waNumber(k.phone)}${text ? '?text=' + encodeURIComponent(text).replace(/'/g, '%27') : ''}`;
}
export const waBtn = (href, label, cls = '') => `<a class="btn wa ${cls}" href="${href}" target="_blank" rel="noopener">${icon('wa')}${esc(label)}</a>`;
export const waIcon = (href, label) => `<a class="icon-btn wa" href="${href}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(label)}" title="WhatsApp · ${esc(label)}">${icon('wa')}</a>`;

/* ---------- theme (brand colour chosen by the agency) ---------- */
const mix = (a, b, w) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - w) + parseInt(b.slice(i, i + 2), 16) * w).toString(16).padStart(2, '0')).join('');
export function applyTheme(c = db.settings.color) {
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) c = '#2546DB';
  const r = document.documentElement.style;
  r.setProperty('--blue', c); r.setProperty('--blue-d', mix(c, '#000000', .22)); r.setProperty('--blue-soft', mix(c, '#ffffff', .9)); r.setProperty('--blue-mid', mix(c, '#ffffff', .72));
}
export const logoImg = (cls = '') => db.settings.logo ? `<img class="${cls}" src="${esc(db.settings.logo)}" alt="${esc(db.settings.name)}">` : '';

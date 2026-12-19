// App shell: sidebar, top bar, routing, global search.
import { load, db, save, alerts, car, client, carName, plateText, me, can, signIn, signOut } from './store.js';
import { t, lang, setLang, icon, esc, on, onSubmit, setRefresh, setReshell, setGuard, run, closeModal, confirmBox, toast, applyTheme, logoImg, initials } from './ui.js';
import { dashboard, planning, reservations, contracts, S } from './views-ops.js';
import { fleet, clients, maintenance, fines, S2 } from './views-assets.js';
import { invoices, payments, settings, S3 } from './views-money.js';
import { portalHTML, setPortalRedraw } from './portal.js';

const ROUTES = { tableau: dashboard, planning, reservations, contrats: contracts, flotte: fleet, clients, entretien: maintenance, amendes: fines, factures: invoices, paiements: payments, parametres: settings };
const NAV = [['nav.g1'], ['tableau', 'grid', 'nav.dashboard'], ['planning', 'calendar', 'nav.planning'], ['reservations', 'book', 'nav.reservations'], ['contrats', 'file', 'nav.contracts'],
  ['nav.g2'], ['flotte', 'car', 'nav.fleet'], ['clients', 'users', 'nav.clients'], ['entretien', 'wrench', 'nav.maintenance'], ['amendes', 'alert', 'nav.fines'],
  ['nav.g3'], ['factures', 'receipt', 'nav.invoices'], ['paiements', 'wallet', 'nav.payments'], ['parametres', 'gear', 'nav.settings']];
const states = [S, S2, S3];
const allowed = () => Object.keys(ROUTES).filter(can);
const route = () => { const h = location.hash.slice(1), ok = allowed(); return ok.includes(h) ? h : ok[0] || 'tableau'; };
/* actions that need a specific right */
const GUARD = { 'pay-new': 'r.pay', 'pay-save': 'r.pay', 'car-new': 'r.fleet', 'car-edit': 'r.fleet', 'car-save': 'r.fleet', 'car-maint': 'r.fleet', 'res-cancel': 'r.delete', 'mt-del': 'r.delete', 'client-black': 'r.delete',
  'inv-new': 'factures', 'inv-save': 'factures', 'inv-export': 'r.finance', 'fine-bill': 'r.pay', 'client-bill': 'r.pay', 'res-bill': 'r.pay' };
Object.assign(GUARD, { 'res-confirm': 'reservations', 'res-refuse': 'reservations' });
const PUBLIC = ['lang', 'close-modal', 'print', 'inv-open', 'login-pick', 'login', 'confirm-yes'];
const portal = () => { const h = location.hash.slice(1); return h === 'portail' || h === 'espace-pro' ? h : ''; };
/* visitors of a portal can only run portal actions; staff actions need the right role */
setGuard(name => (portal() || !me ? name.startsWith('p-') || PUBLIC.includes(name) : !GUARD[name] || can(GUARD[name])));
const MARK = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.500 19 9 7l3.500 6 2.500-3.500L21.500 19"/></svg>`;
const langSwitch = () => `<div class="lang" role="group" aria-label="Langue"><button class="${lang === 'fr' ? 'on' : ''}" data-action="lang" data-l="fr">FR</button><button class="${lang === 'ar' ? 'on' : ''}" data-action="lang" data-l="ar">ع</button></div>`;

function navHTML() {
  const al = alerts(), counts = { factures: al.filter(a => a.kind === 'inv').length, entretien: al.filter(a => a.kind === 'car').length, amendes: db.fines.filter(f => f.status === 'todo').length };
  const cur = route();
  const ok = allowed(), items = NAV.filter((n, i) => n.length === 1 ? NAV.slice(i + 1, NAV.findIndex((x, j) => j > i && x.length === 1) >>> 0).some(x => ok.includes(x[0])) : ok.includes(n[0]));
  return items.map(n => n.length === 1 ? `<div class="nav-group">${t(n[0])}</div>` : `<a href="#${n[0]}" class="${cur === n[0] ? 'on' : ''}" ${cur === n[0] ? 'aria-current="page"' : ''}>${icon(n[1])}<span>${t(n[2])}</span>${counts[n[0]] ? `<span class="count">${counts[n[0]]}</span>` : ''}</a>`).join('');
}
function login(pick) {
  const users = db.users.filter(u => u.active), u = users.find(x => x.id === pick);
  document.getElementById('app').innerHTML = `<div class="login"><div class="login-side"><div class="brand" style="padding:0"><span class="brand-mark">${logoImg() || MARK}</span><span><b>${esc(db.settings.name)}</b><span>${t('brand.sub')}</span></span></div>
      <div><h1>${t('auth.hero')}</h1><p>${t('auth.heroSub')}</p></div><svg class="peaks" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 90 50l60 40 80-80 90 70 70-40 110 60 100-50v70z" fill="#161F42"/></svg></div>
    <div class="login-main"><div class="login-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:22px"><h2>${t('auth.title')}</h2>${langSwitch()}</div><p class="muted" style="margin:0 0 8px">${t('auth.pick')}</p>
      ${users.map(x => `<button class="user-pick ${x.id === pick ? 'on' : ''}" data-action="login-pick" data-id="${x.id}"><span class="avatar">${esc(initials(x.name))}</span><span><b>${esc(x.name)}</b><small>${t('role.' + x.role)}</small></span>${icon('right', 'flip')}</button>`).join('')}
      ${u ? `<form data-submit="login" novalidate><input type="hidden" name="id" value="${u.id}"><div class="pin"><input name="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="PIN" aria-label="PIN ${esc(u.name)}"><button class="btn primary" style="height:46px">${icon('lock')}${t('auth.enter')}</button></div></form>` : ''}
      <p class="note" style="margin-top:18px">${t('auth.demo')}</p>
      <p class="muted small" style="margin:22px 0 8px">${t('portal.entry')}</p><div class="portal-links"><a href="#portail">${icon('globe')}<span><b>${t('portal.b2c')}</b><small>${t('portal.b2cShort')}</small></span></a><a href="#espace-pro">${icon('building')}<span><b>${t('portal.b2b')}</b><small>${t('portal.b2bShort')}</small></span></a></div></div></div></div>`;
  document.querySelector('.pin input')?.focus();
}
on('login-pick', d => login(d.id));
onSubmit('login', v => { const u = db.users.find(x => x.id === v.id); if (!u || u.pin !== v.pin) { toast(t('auth.wrong')); return; } signIn(u.id); location.hash = ''; shell(); });
on('user-menu', () => confirmBox(t('auth.switchAsk', { n: me.name }), t('auth.switch'), () => { signOut(); closeModal(true); shell(); }));

function shell() {
  applyTheme();
  document.body.classList.remove('nav-open');
  if (portal()) { const y = scrollY; document.getElementById('app').innerHTML = portalHTML(portal()); document.title = db.settings.name; scrollTo(0, y); return; }
  if (!me) return login();
  document.getElementById('app').innerHTML = `<div class="shell">
    <aside class="side"><div class="brand"><span class="brand-mark">${logoImg() || MARK}</span><span><b>${esc(db.settings.name)}</b><span>${t('brand.sub')}</span></span></div>
      <nav class="nav" id="nav" aria-label="${t('nav.main')}">${navHTML()}</nav><div class="side-foot">${t('demo.note')}</div></aside>
    <div class="scrim" data-action="nav-close"></div>
    <div class="main"><header class="top"><button class="icon-btn burger" data-action="nav-open" aria-label="${t('nav.main')}">${icon('menu')}</button>
      <div class="search">${icon('search')}<input id="gsearch" type="search" placeholder="${t('search.ph')}" aria-label="${t('search.ph')}" autocomplete="off"><div class="search-pop" id="gpop" hidden></div></div><span class="sp"></span>
      ${langSwitch()}
      <button class="user-chip" data-action="user-menu" aria-label="${t('auth.switch')}"><span class="avatar">${esc(initials(me.name))}</span><span><b>${esc(me.name)}</b><small>${t('role.' + me.role)}</small></span></button>
      ${can('reservations') ? `<button class="btn primary" data-action="res-new" aria-label="${t('act.newRes')}">${icon('plus')}<span>${t('act.newRes')}</span></button>` : ''}</header>
      <main class="view" id="view"></main></div>
    <nav class="tabbar" aria-label="${t('nav.main')}">${[['tableau', 'grid', 'nav.home'], ['planning', 'calendar', 'nav.planning']].filter(x => can(x[0])).map(x => `<a href="#${x[0]}" data-tab="${x[0]}">${icon(x[1])}<span>${t(x[2])}</span></a>`).join('')}
      ${can('reservations') ? `<button class="fab" data-action="res-new" aria-label="${t('act.newRes')}">${icon('plus')}</button><a href="#reservations" data-tab="reservations">${icon('book')}<span>${t('nav.reservations')}</span></a>` : ''}<button data-action="nav-open">${icon('menu')}<span>${t('nav.more')}</span></button></nav></div>`;
  view(true);
}
function countUp(root) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  root.querySelectorAll('.kpi b').forEach(b => { const el = b.querySelector('.num') || b, m = el.textContent.match(/^([\d\s\u202f\u00a0]*\d)(.*)$/); if (!m) return;
    const end = +m[1].replace(/\D/g, ''), tail = m[2], t0 = performance.now(), nf = new Intl.NumberFormat('fr-FR'); if (!end) return;
    const step = now => { const p = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - p, 3); el.textContent = nf.format(Math.round(end * e)) + tail; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); });
}
function view(enter) {
  const v = document.getElementById('view');
  if (!enter) v.classList.remove('enter');
  v.innerHTML = ROUTES[route()].render();
  if (enter) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); countUp(v); const bar = document.getElementById('progress'); bar.classList.remove('run'); void bar.offsetWidth; bar.classList.add('run'); }
  document.querySelectorAll('.tabbar [data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === route()));
  document.getElementById('nav').innerHTML = navHTML();
  const tab = document.querySelector('.set-nav .on'); if (tab && innerWidth < 900) tab.parentElement.scrollLeft = tab.offsetLeft - 40;
  document.title = `${t(NAV.find(n => n[0] === route())[2])} — ${db.settings.name}`;
}
setReshell(() => shell());
setPortalRedraw(() => shell());
setRefresh(() => { const g = document.querySelector('.gantt-wrap'), x = g?.scrollLeft; view(); if (g) document.querySelector('.gantt-wrap').scrollLeft = x; });

on('lang', d => { setLang(d.l); shell(); });
on('nav-open', () => document.body.classList.add('nav-open'));
on('nav-close', () => document.body.classList.remove('nav-open'));
on('tab', d => { const s = states.find(x => d.key in x); s[d.key] = d.val; view(); document.getElementById('view').classList.remove('enter'); });
let wasPortal = portal();
addEventListener('hashchange', () => { closeModal(true); if (portal() || wasPortal || !me) { wasPortal = portal(); shell(); scrollTo(0, 0); return; } document.body.classList.remove('nav-open'); view(true); scrollTo(0, 0); });
/* keyboard: Ctrl/⌘ K or / focuses search, N starts a reservation */
document.addEventListener('keydown', e => { if (!me || portal()) return; const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName); if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); document.getElementById('gsearch')?.focus(); } else if (e.key.toLowerCase() === 'n' && !typing && !e.ctrlKey && !e.metaKey && !document.querySelector('.overlay') && can('reservations')) { e.preventDefault(); run('res-new', {}); } });

/* list filters re-draw only the list, so the keyboard focus stays in the field */
document.addEventListener('input', e => {
  const k = e.target.dataset?.f; if (!k || !me) return;
  states.find(x => k in x)[k] = e.target.value;
  const v = ROUTES[route()]; if (v.list) document.getElementById('list').innerHTML = v.list();
});

/* global search */
document.addEventListener('input', e => {
  if (e.target.id !== 'gsearch') return;
  const q = e.target.value.trim().toLowerCase(), pop = document.getElementById('gpop');
  if (q.length < 2) { pop.hidden = true; return; }
  const hit = (s) => s.toLowerCase().includes(q);
  const out = [
    ...db.cars.filter(c => hit(carName(c) + ' ' + plateText(c))).slice(0, 4).map(c => ['car-open', c.id, 'car', carName(c), plateText(c)]),
    ...db.clients.filter(c => hit([c.name, c.phone, c.cin, c.ice].join(' '))).slice(0, 4).map(c => ['client-open', c.id, 'users', c.name, c.phone]),
    ...db.reservations.filter(r => hit(r.ref + ' ' + (r.contract || ''))).slice(0, 4).map(r => ['res-open', r.id, 'book', r.ref, `${client(r.clientId)?.name} · ${carName(car(r.carId))}`]),
    ...(can('factures') ? db.invoices : []).filter(i => hit(i.number)).slice(0, 3).map(i => ['inv-open', i.id, 'receipt', i.number, client(i.clientId)?.name]),
  ];
  pop.hidden = false;
  pop.innerHTML = out.map(o => `<button data-action="${o[0]}" data-id="${o[1]}">${icon(o[2])}<span>${esc(o[3])}<small>${esc(o[4])}</small></span></button>`).join('') || `<div class="empty" style="padding:18px">${t('search.none')}</div>`;
});
document.addEventListener('click', e => { if (!e.target.closest('.search') || e.target.closest('#gpop button')) { const p = document.getElementById('gpop'); if (p) p.hidden = true; } });

load();
let hadLang = false; try { hadLang = !!localStorage.getItem('atlascar.lang'); } catch (e) {}
setLang(hadLang ? lang : db.settings.lang || 'fr');
shell();

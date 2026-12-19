// App shell: sidebar, top bar, routing, global search.
import { load, db, alerts, car, client, carName, plateText } from './store.js';
import { t, lang, setLang, icon, esc, on, setRefresh, run, closeModal } from './ui.js';
import { dashboard, planning, reservations, contracts, S } from './views-ops.js';
import { fleet, clients, maintenance, fines, S2 } from './views-assets.js';
import { invoices, payments, settings, S3 } from './views-money.js';

const ROUTES = { tableau: dashboard, planning, reservations, contrats: contracts, flotte: fleet, clients, entretien: maintenance, amendes: fines, factures: invoices, paiements: payments, parametres: settings };
const NAV = [['nav.g1'], ['tableau', 'grid', 'nav.dashboard'], ['planning', 'calendar', 'nav.planning'], ['reservations', 'book', 'nav.reservations'], ['contrats', 'file', 'nav.contracts'],
  ['nav.g2'], ['flotte', 'car', 'nav.fleet'], ['clients', 'users', 'nav.clients'], ['entretien', 'wrench', 'nav.maintenance'], ['amendes', 'alert', 'nav.fines'],
  ['nav.g3'], ['factures', 'receipt', 'nav.invoices'], ['paiements', 'wallet', 'nav.payments'], ['parametres', 'gear', 'nav.settings']];
const states = [S, S2, S3];
const route = () => { const h = location.hash.slice(1); return ROUTES[h] ? h : 'tableau'; };

function navHTML() {
  const al = alerts(), counts = { factures: al.filter(a => a.kind === 'inv').length, entretien: al.filter(a => a.kind === 'car').length, amendes: db.fines.filter(f => f.status === 'todo').length };
  const cur = route();
  return NAV.map(n => n.length === 1 ? `<div class="nav-group">${t(n[0])}</div>` : `<a href="#${n[0]}" class="${cur === n[0] ? 'on' : ''}" ${cur === n[0] ? 'aria-current="page"' : ''}>${icon(n[1])}<span>${t(n[2])}</span>${counts[n[0]] ? `<span class="count">${counts[n[0]]}</span>` : ''}</a>`).join('');
}
function shell() {
  document.getElementById('app').innerHTML = `<div class="shell">
    <aside class="side"><div class="brand"><span class="brand-mark"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.500 19 9 7l3.500 6 2.500-3.500L21.500 19"/></svg></span><span><b>${esc(db.settings.name)}</b><span>${t('brand.sub')}</span></span></div>
      <nav class="nav" id="nav" aria-label="${t('nav.main')}">${navHTML()}</nav><div class="side-foot">${t('demo.note')}</div></aside>
    <div class="scrim" data-action="nav-close"></div>
    <div class="main"><header class="top"><button class="icon-btn burger" data-action="nav-open" aria-label="${t('nav.main')}">${icon('menu')}</button>
      <div class="search">${icon('search')}<input id="gsearch" type="search" placeholder="${t('search.ph')}" aria-label="${t('search.ph')}" autocomplete="off"><div class="search-pop" id="gpop" hidden></div></div><span class="sp"></span>
      <div class="lang" role="group" aria-label="Langue"><button class="${lang === 'fr' ? 'on' : ''}" data-action="lang" data-l="fr">FR</button><button class="${lang === 'ar' ? 'on' : ''}" data-action="lang" data-l="ar">ع</button></div>
      <button class="btn primary" data-action="res-new" aria-label="${t('act.newRes')}">${icon('plus')}<span>${t('act.newRes')}</span></button></header>
      <main class="view" id="view"></main></div></div>`;
  view();
}
function view() {
  document.getElementById('view').innerHTML = ROUTES[route()].render();
  document.getElementById('nav').innerHTML = navHTML();
  document.title = `${t(NAV.find(n => n[0] === route())[2])} — ${db.settings.name}`;
}
setRefresh(() => { const g = document.querySelector('.gantt-wrap'), x = g?.scrollLeft; view(); if (g) document.querySelector('.gantt-wrap').scrollLeft = x; });

on('lang', d => { setLang(d.l); shell(); });
on('nav-open', () => document.body.classList.add('nav-open'));
on('nav-close', () => document.body.classList.remove('nav-open'));
on('tab', d => { const s = states.find(x => d.key in x); s[d.key] = d.val; view(); });
addEventListener('hashchange', () => { document.body.classList.remove('nav-open'); closeModal(true); view(); scrollTo(0, 0); });

/* list filters re-draw only the list, so the keyboard focus stays in the field */
document.addEventListener('input', e => {
  const k = e.target.dataset?.f; if (!k) return;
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
    ...db.invoices.filter(i => hit(i.number)).slice(0, 3).map(i => ['inv-open', i.id, 'receipt', i.number, client(i.clientId)?.name]),
  ];
  pop.hidden = false;
  pop.innerHTML = out.map(o => `<button data-action="${o[0]}" data-id="${o[1]}">${icon(o[2])}<span>${esc(o[3])}<small>${esc(o[4])}</small></span></button>`).join('') || `<div class="empty" style="padding:18px">${t('search.none')}</div>`;
});
document.addEventListener('click', e => { if (!e.target.closest('.search') || e.target.closest('#gpop button')) { const p = document.getElementById('gpop'); if (p) p.hidden = true; } });

load();
setLang(lang);
shell();

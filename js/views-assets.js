// Fleet, customers (B2C + B2B), maintenance & expenses, traffic fines.
import { db, save, log, uid, todayISO, addDays, diffDays, car, client, inv, carName, plateText, resDays, resTotal, resLines, isLate, carStatus, createInvoice, invTotals, clientBalance, uninvoiced, fineMatch, alerts, can } from './store.js';
import { waLink, waBtn, waIcon, arrow, t, esc, money, num, fdate, fshort, icon, plate, badge, resBadge, invBadge, carBadge, carArt, who, avatar, table, on, onSubmit, run, refresh, openModal, closeModal, confirmBox, toast, fields, valid, saveBar } from './ui.js';
import { alertRow } from './views-ops.js';

export const S2 = { carTab: 'all', carCat: '', carQ: '', clTab: 'person', clQ: '', mtCar: '', fineTab: 'all' };
const CATS = ['eco', 'city', 'suv', 'premium', 'van'], MT = ['oil', 'tires', 'brakes', 'repair', 'insurance', 'vignette', 'visite', 'wash', 'other'], FT = ['speed', 'parking', 'light', 'other'];
const carOpts = () => db.cars.map(c => [c.id, `${carName(c)} · ${plateText(c)}`]);
const docBadge = d => { const n = diffDays(todayISO(), d); return n < 0 ? badge(t('doc.expired'), 'red') : n <= 30 ? badge(t('doc.inDays', { n }), 'amber') : badge(t('doc.valid'), 'green'); };
const carWarn = c => alerts().some(a => a.kind === 'car' && a.id === c.id);

/* ================= fleet ================= */
export const fleet = {
  render() {
    const n = s => db.cars.filter(c => s === 'all' || carStatus(c) === s).length;
    return `<div class="page-head"><div><h1>${t('nav.fleet')}</h1><p>${t('fleet.sub', { n: db.cars.length })}</p></div><div class="actions">${can('r.fleet') ? `<button class="btn primary" data-action="car-new">${icon('plus')}${t('fleet.add')}</button>` : ''}</div></div>
    <div class="toolbar"><div class="tabs">${['all', 'available', 'rented', 'reserved', 'maintenance'].map(s => `<button class="${S2.carTab === s ? 'on' : ''}" data-action="tab" data-key="carTab" data-val="${s}">${t(s === 'all' ? 'all' : 'car.' + s)}<i>${n(s)}</i></button>`).join('')}</div>
      <select class="filter" data-f="carCat" aria-label="${t('fleet.cat')}"><option value="">${t('fleet.allCats')}</option>${CATS.map(c => `<option value="${c}" ${S2.carCat === c ? 'selected' : ''}>${t('cat.' + c)}</option>`).join('')}</select>
      <input class="filter" type="search" data-f="carQ" value="${esc(S2.carQ)}" placeholder="${t('fleet.search')}" aria-label="${t('fleet.search')}"></div>
    <div id="list">${this.list()}</div>`;
  },
  list() {
    const q = S2.carQ.toLowerCase();
    const rows = db.cars.filter(c => (S2.carTab === 'all' || carStatus(c) === S2.carTab) && (!S2.carCat || c.cat === S2.carCat) && (!q || (carName(c) + plateText(c)).toLowerCase().includes(q)));
    if (!rows.length) return `<div class="card empty"><b>${t('empty.title')}</b>${t('empty.text')}</div>`;
    return `<div class="fleet">${rows.map(c => `<button class="car" data-action="car-open" data-id="${c.id}"><div class="car-art">${carBadge(carStatus(c))}${carWarn(c) ? `<span class="warn" title="${t('dash.alerts')}">${icon('alert')}</span>` : ''}${carArt(c)}</div>
      <div class="car-info"><h3>${esc(carName(c))}</h3><div class="row">${plate(c)}<span class="rate"><b>${num(c.rate)}</b> <small>DH${t('perDay')}</small></span></div>
      <div class="car-meta"><span class="tag">${t('cat.' + c.cat)}</span><span class="tag">${t('fuel.' + c.fuel)}</span><span class="tag">${t('gear.' + c.gear)}</span><span class="tag num">${num(c.km)} km</span></div></div></button>`).join('')}</div>`;
  },
};
on('car-open', d => {
  const c = car(d.id), st = carStatus(c), R = db.reservations.filter(r => r.carId === c.id && r.status !== 'cancelled');
  const rev = R.filter(r => r.status !== 'confirmed').reduce((s, r) => s + resTotal(r), 0), mt = db.maintenance.filter(m => m.carId === c.id), cost = mt.reduce((s, m) => s + m.cost, 0) + c.monthly * 6;
  const next = R.filter(r => r.status === 'confirmed' || r.status === 'active').sort((a, b) => a.start < b.start ? -1 : 1);
  const days = R.filter(r => r.status !== 'confirmed').reduce((s, r) => s + resDays(r), 0);
  openModal({ size: 'sheet', title: esc(carName(c)), sub: `${plate(c)} ${carBadge(st)}`,
    foot: `${can('r.fleet') ? `<button class="btn" data-action="car-edit" data-id="${c.id}">${t('edit')}</button><button class="btn" data-action="car-maint" data-id="${c.id}">${icon('wrench')}${t(c.state === 'maintenance' ? 'fleet.backService' : 'fleet.toMaint')}</button>` : ''}<button class="btn primary" data-action="res-new" data-car="${c.id}">${icon('plus')}${t('act.reserve')}</button>`,
    body: `<div class="car-art" style="border-radius:14px;padding:18px 80px 8px">${carArt(c)}</div>
    ${can('r.finance') ? `<div class="sec"><h3>${t('fleet.profit')}</h3><div class="stat3"><div><span>${t('fleet.revenue')}</span><b>${money(rev)}</b></div><div><span>${t('fleet.costs')}</span><b>${money(cost)}</b></div><div><span>${t('fleet.margin')}</span><b style="color:${rev - cost >= 0 ? 'var(--green)' : 'var(--red)'}">${money(rev - cost)}</b></div></div>
      <p class="muted small" style="margin:8px 0 0">${t('fleet.profitSub', { d: days, p: Math.min(100, Math.round(days / 180 * 100)) })}</p></div>` : ''}
    <div class="sec"><h3>${t('fleet.docs')}</h3>${['assurance', 'vignette', 'visite'].map(k => `<div class="list-row"><span>${t('doc.' + k)}</span><span><span class="muted small num">${fdate(c.docs[k])}</span> ${docBadge(c.docs[k])}</span></div>`).join('')}
      <div class="list-row"><span>${t('fleet.nextService')}</span><span><span class="muted small num">${num(c.nextServiceKm)} km</span> ${c.nextServiceKm - c.km <= 0 ? badge(t('doc.expired'), 'red') : c.nextServiceKm - c.km <= 1000 ? badge(t('fleet.inKm', { n: num(c.nextServiceKm - c.km) }), 'amber') : badge(t('fleet.inKm', { n: num(c.nextServiceKm - c.km) }), 'green')}</span></div></div>
    <div class="sec"><h3>${t('fleet.specs')}</h3><div class="dl"><div><span>${t('fleet.year')}</span><b>${c.year}</b></div><div><span>${t('fleet.cat')}</span><b>${t('cat.' + c.cat)}</b></div><div><span>${t('fuel')}</span><b>${t('fuel.' + c.fuel)}</b></div><div><span>${t('fleet.gear')}</span><b>${t('gear.' + c.gear)}</b></div><div><span>${t('fleet.km')}</span><b class="num">${num(c.km)} km</b></div><div><span>${t('res.rate')}</span><b>${money(c.rate)}</b></div><div><span>${t('fleet.price')}</span><b>${money(c.price)}</b></div><div><span>${t('fleet.monthly')}</span><b>${c.monthly ? money(c.monthly) : t('none')}</b></div><div style="grid-column:1/-1"><span>${t('fleet.vin')}</span><b>${esc(c.vin)}</b></div></div></div>
    <div class="sec"><h3>${t('fleet.upcoming')}</h3>${next.map(r => `<button class="list-row" data-action="res-open" data-id="${r.id}"><span><b style="font-weight:500">${esc(client(r.clientId)?.name)}</b><br><span class="muted small num">${fshort(r.start)} ${arrow()} ${fshort(r.end)}</span></span>${resBadge(r, isLate(r))}</button>`).join('') || `<p class="muted">${t('fleet.noUpcoming')}</p>`}</div>
    <div class="sec"><h3>${t('nav.maintenance')}</h3>${mt.sort((a, b) => a.date < b.date ? 1 : -1).map(m => `<div class="list-row"><span><b style="font-weight:500">${t('mt.' + m.type)}</b><br><span class="muted small">${fdate(m.date)} · ${esc(m.garage)}</span></span>${money(m.cost)}</div>`).join('') || `<p class="muted">${t('none')}</p>`}
      <button class="btn sm" style="margin-top:8px" data-action="mt-new" data-car="${c.id}">${icon('plus')}${t('mt.add')}</button></div>` });
});
on('car-maint', d => { const c = car(d.id); c.state = c.state === 'maintenance' ? 'ok' : 'maintenance'; log(c.state === 'ok' ? 'log.carBack' : 'log.carMaint', carName(c)); save(); closeModal(true); refresh(); toast(t(c.state === 'ok' ? 'fleet.backDone' : 'fleet.maintDone')); });
function carForm(c) {
  const v = c ? { ...c, pn: c.plate.n, pl: c.plate.l, pr: c.plate.r, ...c.docs } : { year: new Date().getFullYear(), cat: 'eco', fuel: 'diesel', gear: 'manual', seats: 5, color: '#2546DB', pr: '6', assurance: addDays(todayISO(), 365), vignette: addDays(todayISO(), 365), visite: addDays(todayISO(), 365) };
  openModal({ title: c ? t('fleet.editTitle') : t('fleet.add'), size: 'lg', form: 'car-save', foot: saveBar(),
    body: `<input type="hidden" name="id" value="${c?.id || ''}">` + fields([
      { name: 'brand', label: t('fleet.brand'), required: true }, { name: 'model', label: t('fleet.model'), required: true },
      { name: 'year', label: t('fleet.year'), type: 'number' }, { name: 'cat', label: t('fleet.cat'), type: 'select', options: CATS.map(x => [x, t('cat.' + x)]) },
      { name: 'fuel', label: t('fuel'), type: 'select', options: ['diesel', 'essence', 'hybrid', 'electric'].map(x => [x, t('fuel.' + x)]) }, { name: 'gear', label: t('fleet.gear'), type: 'select', options: ['manual', 'auto'].map(x => [x, t('gear.' + x)]) },
      { html: `<div class="field"><span>${t('fleet.plate')}</span><div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:6px;direction:ltr"><input name="pn" required value="${esc(v.pn || '')}" placeholder="12345" inputmode="numeric" aria-label="${t('fleet.plate')} 1"><input name="pl" required value="${esc(v.pl || '')}" placeholder="أ" aria-label="${t('fleet.plate')} 2"><input name="pr" required value="${esc(v.pr || '')}" placeholder="6" inputmode="numeric" aria-label="${t('fleet.plate')} 3"></div></div>` },
      { name: 'color', label: t('fleet.color'), type: 'color' },
      { name: 'km', label: t('fleet.km'), type: 'number', required: true }, { name: 'rate', label: t('res.rate'), type: 'number', required: true },
      { type: 'section', label: t('fleet.docs') },
      { name: 'assurance', label: t('doc.assurance'), type: 'date' }, { name: 'vignette', label: t('doc.vignette'), type: 'date' }, { name: 'visite', label: t('doc.visite'), type: 'date' }, { name: 'nextServiceKm', label: t('fleet.nextService') + ' (km)', type: 'number' },
      { type: 'section', label: t('fleet.secMoney') },
      { name: 'price', label: t('fleet.price') + ' (DH)', type: 'number' }, { name: 'monthly', label: t('fleet.monthly') + ' (DH)', type: 'number' }, { name: 'vin', label: t('fleet.vin'), span: true },
    ], v) });
}
on('car-new', () => carForm()); on('car-edit', d => { closeModal(); carForm(car(d.id)); });
onSubmit('car-save', (v, f) => {
  if (!valid(f)) return;
  const data = { brand: v.brand, model: v.model, year: v.year, cat: v.cat, fuel: v.fuel, gear: v.gear, color: v.color, km: v.km, rate: v.rate, price: v.price, monthly: v.monthly, vin: v.vin, plate: { n: v.pn, l: v.pl, r: v.pr }, docs: { assurance: v.assurance, vignette: v.vignette, visite: v.visite }, nextServiceKm: v.nextServiceKm || v.km + 10000 };
  let c = car(v.id);
  if (c) Object.assign(c, data); else { c = { id: uid(), seats: 5, state: 'ok', ...data }; db.cars.push(c); }
  log(v.id ? 'log.carEdit' : 'log.carNew', carName(c)); save(); closeModal(); refresh(); toast(t('saved'));
});

/* ================= clients ================= */
const clStats = k => { const R = db.reservations.filter(r => r.clientId === k.id && r.status !== 'cancelled'); return { n: R.length, total: R.filter(r => r.status !== 'confirmed').reduce((s, r) => s + resTotal(r), 0), bal: clientBalance(k.id) }; };
export const clients = {
  render() {
    const n = s => db.clients.filter(c => s === 'black' ? c.blacklist : c.type === s).length;
    return `<div class="page-head"><div><h1>${t('nav.clients')}</h1><p>${t('cl.sub')}</p></div><div class="actions"><button class="btn primary" data-action="client-new">${icon('plus')}${t('cl.new')}</button></div></div>
    <div class="toolbar"><div class="tabs">${['person', 'company', 'black'].map(s => `<button class="${S2.clTab === s ? 'on' : ''}" data-action="tab" data-key="clTab" data-val="${s}">${t('cl.tab.' + s)}<i>${n(s)}</i></button>`).join('')}</div>
      <input class="filter" type="search" data-f="clQ" value="${esc(S2.clQ)}" placeholder="${t('cl.search')}" aria-label="${t('cl.search')}"></div><div class="card" id="list">${this.list()}</div>`;
  },
  list() {
    const q = S2.clQ.toLowerCase(), co = S2.clTab === 'company';
    const rows = db.clients.filter(c => (S2.clTab === 'black' ? c.blacklist : c.type === S2.clTab) && (!q || [c.name, c.phone, c.cin, c.ice, c.city, c.contact].join(' ').toLowerCase().includes(q))).map(c => ({ ...c, st: clStats(c) }));
    return table([
      { label: t(co ? 'cl.company' : 'client'), cell: c => `${who(c)}` },
      { label: t('cl.city'), cell: c => esc(c.city) + (c.blacklist ? ' ' + badge(t('cl.black'), 'red') : '') },
      { label: co ? 'ICE' : t('cl.cin'), cell: c => `<span class="num">${esc(co ? c.ice : c.cin)}</span>` },
      { label: t('cl.rentals'), cls: 'end', cell: c => c.st.n },
      { label: t('cl.spent'), cls: 'end', cell: c => money(c.st.total) },
      { label: t('cl.due'), cls: 'end', cell: c => c.st.bal > 0.5 ? `<b style="color:var(--red)">${money(c.st.bal)}</b>` : '<span class="muted">—</span>' },
      { label: 'WhatsApp', cls: 'end', cell: c => c.phone ? waIcon(waLink(c, '_'), c.name) : '' },
    ], rows, { action: 'client-open' });
  },
};
on('client-open', d => {
  const k = client(d.id), st = clStats(k), co = k.type === 'company', un = uninvoiced(k.id), unSum = un.reduce((s, r) => s + resTotal(r), 0);
  const R = db.reservations.filter(r => r.clientId === k.id).slice(0, 8), open = db.invoices.filter(i => i.clientId === k.id && invTotals(i).balance > 0.5);
  const used = st.bal + unSum, pct = co && k.credit ? Math.min(100, Math.round(used / k.credit * 100)) : 0;
  openModal({ size: 'sheet', title: esc(k.name), sub: `${badge(t(co ? 'cl.company' : 'cl.person'), co ? 'amber' : 'blue')} ${k.blacklist ? badge(t('cl.black'), 'red') : ''} <span class="small">${t('cl.since', { d: fdate(k.since, { month: 'long', year: 'numeric' }) })}</span>`,
    foot: `<button class="btn ${k.blacklist ? '' : 'danger'}" data-action="client-black" data-id="${k.id}">${icon('ban')}${t(k.blacklist ? 'cl.unblack' : 'cl.toBlack')}</button><button class="btn" data-action="client-edit" data-id="${k.id}">${t('edit')}</button>${k.blacklist ? '' : `<button class="btn primary" data-action="res-new" data-client="${k.id}">${icon('plus')}${t('act.reserve')}</button>`}`,
    body: `${k.blacklist && k.note ? `<div class="note red" style="margin-bottom:14px">${esc(k.note)}</div>` : ''}
    <div class="wa-row" style="margin-bottom:14px">${waBtn(waLink(k, '_'), 'WhatsApp')}<a class="btn" href="tel:${esc(k.phone.replace(/\s/g, ''))}">${icon('phone')}${t('call')}</a>${st.bal > 0.5 && open[0] ? waBtn(waLink(k, 'invoice', { invoice: open[0].number, total: num(invTotals(open[0]).ttc), balance: num(invTotals(open[0]).balance), due: open[0].due.split('-').reverse().join('/') }), t('inv.remind')) : ''}</div>
    <div class="stat3"><div><span>${t('cl.rentals')}</span><b>${st.n}</b></div><div><span>${t('cl.spent')}</span><b>${money(st.total)}</b></div><div><span>${t('cl.due')}</span><b style="${st.bal > 0.5 ? 'color:var(--red)' : ''}">${money(st.bal)}</b></div></div>
    ${co ? `<div class="sec"><h3>${t('cl.b2b')}</h3><div class="list-row"><span>${t('cl.credit')}</span><span>${money(used)} / ${money(k.credit)}</span></div><div class="meter"><i class="${pct > 85 ? 'red' : ''}" style="width:${pct}%"></i></div>
      <div class="dl" style="margin-top:14px"><div><span>${t('cl.terms')}</span><b>${t('nDays', { n: k.terms })}</b></div><div><span>${t('cl.discount')}</span><b>${k.discount} %</b></div><div><span>${t('cl.billing')}</span><b>${t(k.monthly ? 'cl.billMonthly' : 'cl.billEach')}</b></div><div><span>${t('cl.drivers')}</span><b>${esc((k.drivers || []).join(', ') || '—')}</b></div></div>
      ${un.length ? `<div class="note" style="margin-top:14px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span>${t('cl.unbilled', { n: un.length })} <b>${money(unSum)}</b></span><button class="btn sm dark" data-action="client-bill" data-id="${k.id}">${t('cl.groupBill')}</button></div>` : ''}</div>` : ''}
    <div class="sec"><h3>${t('cl.info')}</h3><div class="dl"><div><span>${t('cl.phone')}</span><b><a href="tel:${esc(k.phone.replace(/\s/g, ''))}" dir="ltr">${esc(k.phone)}</a></b></div><div><span>Email</span><b>${esc(k.email)}</b></div><div><span>${t('cl.city')}</span><b>${esc(k.city)}</b></div><div><span>${t('cl.lang')}</span><b>${t(k.lang === 'ar' ? 'lang.ar' : 'lang.fr')}</b></div>
      ${co ? `<div><span>${t('cl.contact')}</span><b>${esc(k.contact)}</b></div><div><span>ICE</span><b class="num">${esc(k.ice)}</b></div><div><span>RC</span><b>${esc(k.rc)}</b></div><div><span>IF</span><b class="num">${esc(k.idf)}</b></div>`
      : `<div><span>${t('cl.nat')}</span><b>${esc(k.nat)}</b></div><div><span>${t('cl.cin')}</span><b class="num">${esc(k.cin)}</b></div><div><span>${t('cl.permis')}</span><b class="num">${esc(k.permis)}</b></div><div><span>${t('cl.permisExp')}</span><b>${fdate(k.permisExp)} ${k.permisExp < todayISO() ? badge(t('doc.expired'), 'red') : ''}</b></div>`}
      ${k.note && !k.blacklist ? `<div style="grid-column:1/-1"><span>${t('note')}</span><b>${esc(k.note)}</b></div>` : ''}</div></div>
    ${open.length ? `<div class="sec"><h3>${t('cl.openInv')}</h3>${open.map(i => `<button class="list-row" data-action="inv-open" data-id="${i.id}"><span><b style="font-weight:500">${esc(i.number)}</b> ${invBadge(invTotals(i).status)}</span>${money(invTotals(i).balance)}</button>`).join('')}</div>` : ''}
    <div class="sec"><h3>${t('cl.history')}</h3>${R.map(r => `<button class="list-row" data-action="res-open" data-id="${r.id}"><span><b style="font-weight:500">${esc(carName(car(r.carId)))}</b><br><span class="muted small num">${fshort(r.start)} ${arrow()} ${fdate(r.end)}</span></span><span>${money(resTotal(r))}</span></button>`).join('') || `<p class="muted">${t('none')}</p>`}</div>` });
});
on('client-black', d => { const k = client(d.id); k.blacklist = !k.blacklist; log(k.blacklist ? 'log.black' : 'log.unblack', k.name); save(); closeModal(true); refresh(); toast(t('saved')); });
on('client-bill', d => {
  const k = client(d.id), un = uninvoiced(k.id); if (!un.length) return;
  const i = createInvoice({ clientId: k.id, lines: un.flatMap(resLines), resIds: un.map(r => r.id), note: 'Facture groupée' });
  log('log.invNew', i.number); save(); closeModal(true); refresh(); toast(t('inv.created', { n: i.number })); run('inv-open', { id: i.id });
});
function clientForm(k) {
  const v = k ? { ...k, drivers: (k.drivers || []).join(', ') } : { type: S2.clTab === 'company' ? 'company' : 'person', nat: 'MA', terms: 30, discount: 0, credit: 30000, permisExp: addDays(todayISO(), 730) };
  const o = openModal({ title: k ? t('cl.editTitle') : t('cl.new'), size: 'lg', form: 'client-save', foot: saveBar(),
    body: `<input type="hidden" name="id" value="${k?.id || ''}">` + fields([
      { name: 'type', label: t('cl.type'), type: 'select', options: [['person', t('cl.person')], ['company', t('cl.company')]] }, { name: 'name', label: t('cl.name'), required: true },
      { name: 'phone', label: t('cl.phone'), required: true, type: 'tel' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'city', label: t('cl.city') }, { name: 'lang', label: t('cl.lang'), type: 'select', options: [['fr', t('lang.fr')], ['ar', t('lang.ar')]] },
      { name: 'nat', label: t('cl.nat'), cls: 'only-p' }, { name: 'cin', label: t('cl.cin'), cls: 'only-p' }, { name: 'permis', label: t('cl.permis'), cls: 'only-p' }, { name: 'permisExp', label: t('cl.permisExp'), type: 'date', cls: 'only-p' },
      { name: 'contact', label: t('cl.contact'), cls: 'only-c' }, { name: 'ice', label: 'ICE', cls: 'only-c' }, { name: 'rc', label: 'RC', cls: 'only-c' }, { name: 'idf', label: 'IF', cls: 'only-c' },
      { name: 'terms', label: t('cl.terms') + ` (${t('days')})`, type: 'number', cls: 'only-c' }, { name: 'credit', label: t('cl.credit') + ' (DH)', type: 'number', cls: 'only-c' },
      { name: 'discount', label: t('cl.discount') + ' (%)', type: 'number' }, { name: 'drivers', label: t('cl.drivers'), cls: 'only-c' },
      { name: 'portalCode', label: t('portal.code'), cls: 'only-c' },
      { name: 'monthly', label: t('cl.billMonthly'), type: 'checkbox', cls: 'only-c' },
      { name: 'note', label: t('note'), type: 'textarea', span: true },
    ], v) });
  const f = o.querySelector('form'), sync = () => { const co = f.elements.type.value === 'company'; f.querySelectorAll('.only-c').forEach(e => e.hidden = !co); f.querySelectorAll('.only-p').forEach(e => e.hidden = co); f.elements.monthly.closest('label').hidden = !co; };
  f.elements.type.addEventListener('change', sync); sync();
}
on('client-new', () => clientForm()); on('client-edit', d => { closeModal(); clientForm(client(d.id)); });
onSubmit('client-save', (v, f) => {
  if (!valid(f)) return;
  const co = v.type === 'company';
  const data = { type: v.type, name: v.name, phone: v.phone, email: v.email, city: v.city, lang: v.lang, note: v.note, discount: v.discount, ...(co ? { contact: v.contact, ice: v.ice, rc: v.rc, idf: v.idf, terms: v.terms, credit: v.credit, monthly: v.monthly, portalCode: v.portalCode || '1234', drivers: v.drivers.split(',').map(s => s.trim()).filter(Boolean) } : { nat: v.nat, cin: v.cin, permis: v.permis, permisExp: v.permisExp, terms: 0 }) };
  let k = client(v.id);
  if (k) Object.assign(k, data); else { k = { id: uid(), since: todayISO(), ...data }; db.clients.unshift(k); }
  log(v.id ? 'log.clEdit' : 'log.clNew', k.name); save(); closeModal();
  const sel = document.querySelector('form[data-submit="res-save"] select[name="clientId"]');
  if (sel && !v.id) { sel.add(new Option(k.name, k.id, true, true)); sel.dispatchEvent(new Event('change', { bubbles: true })); } else refresh();
  toast(t('saved'));
});

/* ================= maintenance & expenses ================= */
export const maintenance = {
  render() {
    const month = todayISO().slice(0, 7), mSum = db.maintenance.filter(m => m.date.startsWith(month)).reduce((s, m) => s + m.cost, 0), al = alerts().filter(a => a.kind === 'car');
    return `<div class="page-head"><div><h1>${t('nav.maintenance')}</h1><p>${t('mt.sub', { a: num(mSum) })}</p></div><div class="actions"><button class="btn primary" data-action="mt-new">${icon('plus')}${t('mt.add')}</button></div></div>
    <div class="grid g-main"><div><div class="toolbar"><select class="filter" data-f="mtCar" aria-label="${t('vehicle')}"><option value="">${t('mt.allCars')}</option>${carOpts().map(([k, l]) => `<option value="${k}" ${S2.mtCar === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div><div class="card" id="list">${this.list()}</div></div>
    <section class="card" style="align-self:start"><div class="card-h"><h2>${t('mt.todo')}</h2>${badge(al.length, al.length ? 'amber' : '')}</div><div class="card-b">${al.map(alertRow).join('') || `<p class="muted">${t('dash.noAlerts')}</p>`}</div></section></div>`;
  },
  list() {
    const rows = db.maintenance.filter(m => !S2.mtCar || m.carId === S2.mtCar).sort((a, b) => a.date < b.date ? 1 : -1);
    return table([
      { label: t('mt.type'), cell: m => `<b>${t('mt.' + m.type)}</b>${m.note ? `<br><span class="muted small">${esc(m.note)}</span>` : ''}` },
      { label: t('vehicle'), cell: m => `${esc(carName(car(m.carId)))} ${plate(car(m.carId))}` },
      { label: t('date'), cell: m => `<span class="num">${fdate(m.date)}</span>` },
      { label: t('mt.garage'), cell: m => esc(m.garage) },
      { label: t('mt.cost'), cls: 'end', cell: m => money(m.cost) },
      { label: '', cls: 'end', cell: m => `<button class="icon-btn" data-action="mt-del" data-id="${m.id}" aria-label="${t('delete')}">${icon('x')}</button>` },
    ], rows);
  },
};
on('mt-new', d => openModal({ title: t('mt.add'), form: 'mt-save', foot: saveBar(), body: fields([
  { name: 'carId', label: t('vehicle'), type: 'select', options: carOpts(), value: d.car || S2.mtCar, span: true }, { name: 'type', label: t('mt.type'), type: 'select', options: MT.map(x => [x, t('mt.' + x)]) }, { name: 'date', label: t('date'), type: 'date', value: todayISO() },
  { name: 'cost', label: t('mt.cost') + ' (DH)', type: 'number', required: true }, { name: 'garage', label: t('mt.garage') }, { name: 'nextKm', label: t('mt.nextKm'), type: 'number' }, { name: 'note', label: t('note') }]) }));
onSubmit('mt-save', (v, f) => { if (!valid(f)) return; const c = car(v.carId); db.maintenance.push({ id: uid(), carId: v.carId, type: v.type, date: v.date, cost: v.cost, garage: v.garage, note: v.note, km: c.km }); if (v.nextKm) c.nextServiceKm = v.nextKm; else if (v.type === 'oil') c.nextServiceKm = c.km + 10000; log('log.mtNew', `${carName(c)} · ${v.cost} DH`); save(); closeModal(true); refresh(); toast(t('saved')); });
on('mt-del', d => confirmBox(t('mt.delAsk'), t('delete'), () => { db.maintenance = db.maintenance.filter(m => m.id !== d.id); save(); refresh(); }, true));

/* ================= fines ================= */
export const fines = {
  render() {
    const n = s => db.fines.filter(f => s === 'all' || f.status === s).length;
    return `<div class="page-head"><div><h1>${t('nav.fines')}</h1><p>${t('fine.sub')}</p></div><div class="actions"><button class="btn primary" data-action="fine-new">${icon('plus')}${t('fine.add')}</button></div></div>
    <div class="toolbar"><div class="tabs">${['all', 'todo', 'billed', 'paid'].map(s => `<button class="${S2.fineTab === s ? 'on' : ''}" data-action="tab" data-key="fineTab" data-val="${s}">${t(s === 'all' ? 'all' : 'fine.' + s)}<i>${n(s)}</i></button>`).join('')}</div></div><div class="card" id="list">${this.list()}</div>`;
  },
  list() {
    const rows = db.fines.filter(f => S2.fineTab === 'all' || f.status === S2.fineTab).sort((a, b) => a.date < b.date ? 1 : -1);
    return table([
      { label: t('fine.type'), cell: f => `<b>${t('ft.' + f.type)}</b><br><span class="muted small">${esc(f.place)}</span>` },
      { label: t('vehicle'), cell: f => `${esc(carName(car(f.carId)))} ${plate(car(f.carId))}` },
      { label: t('date'), cell: f => `<span class="num">${fdate(f.date)}</span>` },
      { label: t('fine.driver'), cell: f => { const r = f.resId && db.reservations.find(x => x.id === f.resId); return r ? `<button data-action="res-open" data-id="${r.id}" style="color:var(--blue);text-align:start">${esc(client(r.clientId)?.name)}<br><span class="muted small">${esc(r.ref)}</span></button>` : `<span class="muted">${t('fine.noRes')}</span>`; } },
      { label: t('pay.amount'), cls: 'end', cell: f => money(f.amount) },
      { label: t('status'), cell: f => badge(t('fine.' + f.status), { todo: 'amber', billed: 'blue', paid: 'green' }[f.status]) },
      { label: '', cls: 'end', cell: f => f.status === 'todo' && f.resId ? `<button class="btn sm" data-action="fine-bill" data-id="${f.id}">${t('fine.bill')}</button>` : f.status !== 'paid' ? `<button class="btn sm" data-action="fine-paid" data-id="${f.id}">${t('fine.markPaid')}</button>` : '' },
    ], rows);
  },
};
on('fine-new', () => openModal({ title: t('fine.add'), sub: t('fine.autoMatch'), form: 'fine-save', foot: saveBar(), body: fields([
  { name: 'carId', label: t('vehicle'), type: 'select', options: carOpts(), span: true }, { name: 'date', label: t('fine.date'), type: 'date', value: todayISO(), required: true }, { name: 'type', label: t('fine.type'), type: 'select', options: FT.map(x => [x, t('ft.' + x)]) },
  { name: 'amount', label: t('pay.amount') + ' (DH)', type: 'number', required: true }, { name: 'place', label: t('fine.place') }]) }));
onSubmit('fine-save', (v, f) => { if (!valid(f)) return; const r = fineMatch(v.carId, v.date); db.fines.push({ id: uid(), carId: v.carId, date: v.date, type: v.type, amount: v.amount, place: v.place, status: 'todo', resId: r?.id || null }); log('log.fineNew', carName(car(v.carId))); save(); closeModal(); refresh(); toast(r ? t('fine.matched', { n: client(r.clientId).name }) : t('fine.unmatched')); });
on('fine-bill', d => { const f = db.fines.find(x => x.id === d.id), r = db.reservations.find(x => x.id === f.resId), c = car(f.carId);
  const i = createInvoice({ clientId: r.clientId, lines: [{ label: `Refacturation amende du ${f.date.split('-').reverse().join('/')} — ${carName(c)} (${plateText(c)}), ${f.place}`, qty: 1, unit: f.amount }], note: 'Amende' });
  f.status = 'billed'; f.invoiceId = i.id; log('log.fineBill', i.number); save(); refresh(); toast(t('inv.created', { n: i.number })); });
on('fine-paid', d => { db.fines.find(x => x.id === d.id).status = 'paid'; save(); refresh(); toast(t('saved')); });

// Daily operations: dashboard, planning, reservations, departures/returns, contracts.
import { db, save, log, ref, todayISO, addDays, diffDays, parse, car, client, inv, carName, plateText, resDays, resExtras, resTotal, resFees, resLines, isLate, isAvailable, carStatus,
  createReservation, createInvoice, addPayment, invTotals, alerts, can, me } from './store.js';
import { waLink, waBtn, waIcon, logoImg, arrow, t, L, lang, esc, money, num, fdate, fshort, icon, plate, badge, resBadge, invBadge, who, table, on, onSubmit, run, refresh, openModal, closeModal, confirmBox, toast, fields, valid, saveBar, money2 } from './ui.js';

export const S = { resTab: 'all', resQ: '', resLimit: 40, planStart: addDays(todayISO(), -3), ctrQ: '' };
const byStart = (a, b) => a.start < b.start ? -1 : 1;
const FUEL = () => [8, 7, 6, 5, 4, 3, 2, 1, 0].map(n => [n, n === 8 ? t('fuel.full') : n === 0 ? t('fuel.empty') : `${n}/8`]);
export const METHODS = () => ['cash', 'card', 'cheque', 'transfer'].map(m => [m, t('pay.' + m)]);
const SOURCES = ['phone', 'walkin', 'whatsapp', 'web', 'partner'];

const dmy = x => x.split('-').reverse().join('/');
export const resCtx = r => ({ ref: r.ref, car: carName(car(r.carId)), start: dmy(r.start), end: dmy(r.end), total: num(resTotal(r)), pickup: r.pickup || 'Agence' });

/* ================= dashboard ================= */
export const dashboard = {
  render() {
    const T = todayISO(), R = db.reservations;
    const deps = R.filter(r => r.status === 'confirmed' && r.start <= T).sort(byStart);
    const rets = R.filter(r => r.status === 'active' && r.end <= T).sort((a, b) => a.end < b.end ? -1 : 1);
    const rented = db.cars.filter(c => carStatus(c) === 'rented').length;
    const month = T.slice(0, 7);
    const cash = db.payments.filter(p => p.date.startsWith(month)).reduce((s, p) => s + p.amount, 0);
    const unpaid = db.invoices.reduce((s, i) => s + invTotals(i).balance, 0);
    const held = R.filter(r => r.deposit?.state === 'held').reduce((s, r) => s + r.deposit.amount, 0);
    const pend = R.filter(r => r.status === 'pending').sort(byStart);
    const pendCard = !pend.length || !can('reservations') ? '' : `<section class="card pend"><div class="card-h"><h2>${t('dash.requests')}</h2>${badge(pend.length, 'amber')}<span class="muted small">${t('dash.requestsSub')}</span></div><div class="card-b">${pend.map(r => `<div class="move"><span class="dir" style="background:var(--saffron-soft);color:#8A5A00">${icon('globe')}</span>
        <button class="grow" style="text-align:start" data-action="res-open" data-id="${r.id}"><b>${esc(client(r.clientId)?.name)} — ${esc(carName(car(r.carId)))}</b><span class="muted small">${fshort(r.start)} ${arrow()} ${fshort(r.end)} · ${num(resTotal(r))} DH · ${esc(r.ref)}</span></button>
        <button class="btn sm" data-action="res-refuse" data-id="${r.id}">${t('act.refuse')}</button><button class="btn sm primary" data-action="res-confirm" data-id="${r.id}">${t('act.confirm')}</button></div>`).join('')}</div></section>`;
    const quick = [can('reservations') && ['res-new', 'plus', 'act.newRes'], can('clients') && ['client-new', 'users', 'cl.new'], can('entretien') && ['mt-new', 'wrench', 'mt.add'], can('amendes') && ['fine-new', 'alert', 'fine.add']].filter(Boolean);
    const al = alerts().filter(a => a.kind !== 'inv' || can('r.finance')), fin = can('r.finance');
    const months = [...Array(6)].map((_, k) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - k)); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return { key, v: db.invoices.filter(i => i.date.startsWith(key)).reduce((s, i) => s + invTotals(i).ttc, 0) }; });
    const max = Math.max(1, ...months.map(m => m.v));
    const move = (r, kind) => { const c = car(r.carId), late = kind === 'in' && r.end < T;
      return `<div class="move"><span class="dir ${kind === 'in' ? (late ? 'late' : 'in') : ''}">${icon(kind === 'in' ? 'in' : 'out')}</span>
        <button class="grow" style="text-align:start" data-action="res-open" data-id="${r.id}"><b>${esc(carName(c))} ${plate(c)}</b><span class="muted small">${esc(client(r.clientId)?.name)} · ${late ? t('dash.lateBy', { n: diffDays(r.end, T) }) : esc(r.pickup || '')}</span></button>
        ${waIcon(waLink(client(r.clientId), kind === 'in' ? 'back' : 'pickup', resCtx(r)), client(r.clientId).name)}
        <button class="btn sm ${kind === 'in' ? 'ok' : 'primary'}" data-action="${kind === 'in' ? 'checkin' : 'checkout'}" data-id="${r.id}">${t(kind === 'in' ? 'act.checkin' : 'act.checkout')}</button></div>`; };
    return `<div class="page-head"><div><h1>${t('dash.title')}</h1><p>${t('dash.hello', { n: esc(me.name.split(' ')[0]) })} · ${fdate(T, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
      <div class="actions quick">${quick.map((q, i) => `<button class="btn ${i ? '' : 'primary'}" data-action="${q[0]}">${icon(q[1])}${t(q[2])}</button>`).join('')}</div></div>
    ${pendCard}<div class="board">
      <section class="card"><div class="card-h"><h2>${t('dash.departures')}</h2>${badge(deps.length, 'blue')}</div><div class="card-b">${deps.map(r => move(r, 'out')).join('') || `<p class="muted" style="margin:6px 0">${t('dash.noDep')}</p>`}</div></section>
      <section class="card"><div class="card-h"><h2>${t('dash.returns')}</h2>${badge(rets.length, 'green')}</div><div class="card-b">${rets.map(r => move(r, 'in')).join('') || `<p class="muted" style="margin:6px 0">${t('dash.noRet')}</p>`}</div></section>
    </div>
    <div class="kpis">
      <div class="kpi"><span>${t('dash.occupancy')}</span><b>${Math.round(rented / db.cars.length * 100)} %</b><small>${t('dash.carsOut', { a: rented, b: db.cars.length })}</small></div>
      ${fin ? `<div class="kpi"><span>${t('dash.cashMonth')}</span><b>${money(cash)}</b><small>${fdate(T, { month: 'long', year: 'numeric' })}</small></div>
      <div class="kpi"><span>${t('dash.unpaid')}</span><b class="${unpaid ? 'red' : ''}">${money(unpaid)}</b><small>${t('dash.unpaidSub', { n: db.invoices.filter(i => invTotals(i).balance > 0.5).length })}</small></div>` : `<div class="kpi"><span>${t('dash.free')}</span><b>${db.cars.filter(c => carStatus(c) === 'available').length}</b><small>${t('dash.freeSub')}</small></div><div class="kpi"><span>${t('dash.upcoming')}</span><b>${R.filter(r => r.status === 'confirmed').length}</b><small>${t('st.confirmed')}</small></div>`}
      <div class="kpi"><span>${t('dash.deposits')}</span><b>${money(held)}</b><small>${t('dash.depositsSub')}</small></div>
    </div>
    <div class="grid ${fin ? 'g-main' : ''}">
      ${fin ? `<section class="card"><div class="card-h"><h2>${t('dash.revenue')}</h2><a class="more" href="#factures">${t('nav.invoices')}</a></div><div class="card-b"><div class="bars">${months.map((m, k) => `<div class="bar ${k === 5 ? 'now' : ''}"><i style="height:${Math.round(m.v / max * 100)}%"><span>${num(m.v / 1000)}k</span></i><small>${fdate(m.key + '-01', { month: 'short' })}</small></div>`).join('')}</div></div></section>` : ''}
      <section class="card"><div class="card-h"><h2>${t('dash.alerts')}</h2>${badge(al.length, al.length ? 'amber' : '')}</div><div class="card-b">${al.slice(0, 7).map(alertRow).join('') || `<p class="muted">${t('dash.noAlerts')}</p>`}</div></section>
    </div>`;
  },
};
export const alertRow = a => `<button class="alert-row" data-action="${a.kind === 'car' ? 'car-open' : a.kind === 'inv' ? 'inv-open' : 'res-open'}" data-id="${a.id}"><span class="dot ${a.lvl === 'red' ? 'red' : ''}"></span><span><b style="font-weight:500">${t(a.k, { n: a.d, doc: a.doc ? t('doc.' + a.doc) : '', km: num(a.d) })}</b><br><span class="muted small">${esc(a.who)}${a.amount ? ' · ' + money(a.amount) : ''}</span></span></button>`;

/* ================= planning ================= */
const DAYS = 21;
export const planning = {
  render() {
    const T = todayISO(), s0 = S.planStart, end = addDays(s0, DAYS);
    const days = [...Array(DAYS)].map((_, k) => addDays(s0, k));
    const we = d => { const w = parse(d).getDay(); return w === 0 || w === 6; };
    const head = `<div class="g-row g-head"><div class="g-car">${t('plan.vehicle')}</div><div class="g-track">${days.map((d, k) => `<div class="g-day ${d === T ? 'today' : ''}" style="grid-column:${k * 2 + 1}/span 2">${fdate(d, { weekday: 'short' })}<b>${parse(d).getDate()}</b></div>`).join('')}</div></div>`;
    const rows = db.cars.map(c => {
      const bars = db.reservations.filter(r => r.carId === c.id && r.status !== 'cancelled' && r.start < end && r.end >= s0).map(r => {
        const a = Math.max(1, diffDays(s0, r.start) * 2 + 2), b = Math.min(DAYS * 2 + 1, diffDays(s0, r.end) * 2 + 2);
        if (b <= a) return '';
        return `<button class="g-bar ${isLate(r) ? 'late' : r.status}" data-tip="${fshort(r.start)} ${arrow()} ${fshort(r.end)}" style="grid-column:${a}/${b}" data-action="res-open" data-id="${r.id}" title="${esc(client(r.clientId)?.name)} · ${fshort(r.start)} ${arrow()} ${fshort(r.end)}">${esc(client(r.clientId)?.name)}</button>`; }).join('');
      const maint = c.state === 'maintenance' ? `<div class="g-bar maint" style="grid-column:${Math.max(1, diffDays(s0, T) * 2 + 1)}/span 6">${t('car.maintenance')}</div>` : '';
      return `<div class="g-row"><button class="g-car" style="text-align:start" data-action="car-open" data-id="${c.id}"><b>${esc(carName(c))}</b>${plate(c)}</button><div class="g-track">${days.map((d, k) => `<button class="g-cell ${we(d) ? 'we' : ''} ${d === T ? 'today' : ''}" style="grid-column:${k * 2 + 1}/span 2" data-action="res-new" data-car="${c.id}" data-date="${d}" aria-label="${t('act.newRes')} ${esc(carName(c))} ${d}"></button>`).join('')}${bars}${maint}</div></div>`;
    }).join('');
    return `<div class="page-head"><div><h1>${t('nav.planning')}</h1><p>${t('plan.sub')}</p></div>
      <div class="actions"><button class="btn" data-action="plan-move" data-n="-7" aria-label="${t('plan.prev')}">${icon('left', 'flip')}</button><button class="btn" data-action="plan-move" data-n="0">${t('plan.today')}</button><button class="btn" data-action="plan-move" data-n="7" aria-label="${t('plan.next')}">${icon('right', 'flip')}</button></div></div>
      <div class="card"><div class="gantt-wrap"><div class="gantt" style="--days:${DAYS}">${head}${rows}</div></div></div>
      <div class="legend"><span><i style="background:#fff;outline:1.5px dashed var(--saffron)"></i>${t('st.pending')}</span><span><i style="background:var(--blue)"></i>${t('st.confirmed')}</span><span><i style="background:var(--green)"></i>${t('st.active')}</span><span><i style="background:var(--red)"></i>${t('st.late')}</span><span><i style="background:#CBD2E0"></i>${t('st.done')}</span><span><i style="background:#F3DDA8"></i>${t('car.maintenance')}</span></div>`;
  },
};
on('plan-move', d => { S.planStart = +d.n ? addDays(S.planStart, +d.n) : addDays(todayISO(), -3); refresh(); });

/* ================= reservations ================= */
const resMatch = r => { const q = S.resQ.toLowerCase(); if (!q) return true; const c = car(r.carId); return [r.ref, client(r.clientId)?.name, carName(c), plateText(c)].join(' ').toLowerCase().includes(q); };
export const reservations = {
  render() {
    const n = s => db.reservations.filter(r => s === 'all' || (s === 'late' ? isLate(r) : r.status === s)).length;
    return `<div class="page-head"><div><h1>${t('nav.reservations')}</h1><p>${t('res.sub')}</p></div><div class="actions"><button class="btn primary" data-action="res-new">${icon('plus')}${t('act.newRes')}</button></div></div>
    <div class="toolbar"><div class="tabs">${['all', 'pending', 'confirmed', 'active', 'late', 'done', 'cancelled'].map(s => `<button class="${S.resTab === s ? 'on' : ''}" data-action="tab" data-key="resTab" data-val="${s}">${t(s === 'all' ? 'all' : 'st.' + s)}<i>${n(s)}</i></button>`).join('')}</div>
      <input class="filter" type="search" data-f="resQ" value="${esc(S.resQ)}" placeholder="${t('res.search')}" aria-label="${t('res.search')}"></div>
    <div class="card" id="list">${this.list()}</div>`;
  },
  list() {
    const all = db.reservations.filter(r => (S.resTab === 'all' || (S.resTab === 'late' ? isLate(r) : r.status === S.resTab)) && resMatch(r));
    const rows = all.slice(0, S.resLimit);
    return table([
      { label: t('res.ref'), cell: r => `<b>${esc(r.ref)}</b>` },
      { label: t('client'), cell: r => who(client(r.clientId)) },
      { label: t('vehicle'), cell: r => `${esc(carName(car(r.carId)))} ${plate(car(r.carId))}` },
      { label: t('period'), cell: r => `<span class="num">${fshort(r.start)} ${arrow()} ${fshort(r.end)}</span> <span class="muted small">${t('nDays', { n: resDays(r) })}</span>` },
      { label: t('total'), cls: 'end', cell: r => money(resTotal(r)) },
      { label: t('status'), cell: r => resBadge(r, isLate(r)) },
    ], rows, { action: 'res-open', empty: [t('res.empty'), t('res.emptySub')] }) + (all.length > rows.length ? `<div class="more-row"><button class="btn sm" data-action="res-more">${t('showMore', { n: all.length - rows.length })}</button></div>` : '');
  },
};
on('res-more', () => { S.resLimit += 60; refresh(); });

/* ----- reservation form ----- */
function carOptions(start, end, exceptId, selected) {
  const ok = start && end && end > start;
  const list = db.cars.filter(c => c.state !== 'off' && (!ok || isAvailable(c.id, start, end, exceptId)));
  return `<option value="">${ok ? t('res.pickCar', { n: list.length }) : t('res.pickDates')}</option>` + list.map(c => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(carName(c))} · ${esc(plateText(c))} — ${num(c.rate)} DH${c.state === 'maintenance' ? ' ⚠ ' + t('car.maintenance') : ''}</option>`).join('');
}
const clientOptions = sel => [['', t('res.pickClient')], ...db.clients.map(c => [c.id, (c.blacklist ? '⛔ ' : '') + c.name + (c.type === 'company' ? ' — ' + t('cl.company') : '')])];
function summary(v) {
  const days = v.start && v.end && v.end > v.start ? diffDays(v.start, v.end) : 0;
  const ex = db.settings.extras.filter(x => (v.extras || []).includes(x.id));
  const exSum = ex.reduce((s, x) => s + (x.per === 'day' ? x.price * days : x.price), 0);
  const total = Math.max(0, days * (v.rate || 0) + exSum - (v.discount || 0));
  return `<div><span>${t('nDays', { n: days })} × ${num(v.rate || 0)} DH</span><span class="num">${num(days * (v.rate || 0))} DH</span></div>
    ${ex.length ? `<div><span>${t('res.extras')}</span><span class="num">${num(exSum)} DH</span></div>` : ''}${v.discount ? `<div><span>${t('res.discount')}</span><span class="num">− ${num(v.discount)} DH</span></div>` : ''}
    <div class="tot"><span>${t('res.totalTTC')}</span><span class="num">${num(total)} DH</span></div>`;
}
function resForm(r, preset = {}) {
  const v = r ? { ...r, extras: r.extras.map(x => x.id), depositAmount: r.deposit?.amount, depositMethod: r.deposit?.method } : { start: preset.date || todayISO(), end: addDays(preset.date || todayISO(), 3), carId: preset.car || '', clientId: preset.client || '', rate: preset.car ? car(preset.car).rate : 0, extras: [], discount: 0, depositAmount: db.settings.deposit, depositMethod: 'cheque', pickup: 'Agence', source: 'phone' };
  const o = openModal({ title: r ? t('res.edit', { ref: r.ref }) : t('act.newRes'), size: 'lg', form: 'res-save', foot: saveBar(r ? t('save') : t('res.create')),
    body: `<input type="hidden" name="id" value="${r?.id || ''}">` + fields([
      { type: 'section', label: t('res.secWho') },
      { name: 'clientId', label: t('client'), type: 'select', options: clientOptions(), required: true },
      { html: `<div class="field" style="justify-content:flex-end"><button type="button" class="btn" data-action="client-new">${icon('plus')}${t('cl.new')}</button></div>` },
      { name: 'start', label: t('res.start'), type: 'date', required: true }, { name: 'end', label: t('res.end'), type: 'date', required: true },
      { html: `<label class="field span2"><span>${t('vehicle')}</span><select name="carId" required>${carOptions(v.start, v.end, r?.id, v.carId)}</select></label>` },
      { type: 'section', label: t('res.secPrice') },
      { name: 'rate', label: t('res.rate'), type: 'number', required: true }, { name: 'discount', label: t('res.discount') + ' (DH)', type: 'number' },
      { html: `<div class="checks">${db.settings.extras.map(x => `<label class="check"><input type="checkbox" name="${x.id}" data-group="extras" ${v.extras.includes(x.id) ? 'checked' : ''}><span>${esc(L(x))}</span><small>${num(x.price)} DH${x.per === 'day' ? t('perDay') : ''}</small></label>`).join('')}</div>` },
      { name: 'depositAmount', label: t('res.deposit') + ' (DH)', type: 'number' }, { name: 'depositMethod', label: t('res.depositMethod'), type: 'select', options: METHODS() },
      { type: 'section', label: t('res.secMore') },
      { name: 'pickup', label: t('res.pickup'), attrs: 'list="pickups"' }, { html: `<datalist id="pickups">${db.settings.pickups.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` }, { name: 'source', label: t('res.source'), type: 'select', options: SOURCES.map(s => [s, t('src.' + s)]) },
      { name: 'driver', label: t('res.driver') }, { name: 'note', label: t('note') },
      { html: `<div class="note red" id="res-warn" hidden></div><div class="summary" id="res-sum"></div>` },
    ], v) });
  const f = o.querySelector('form'), g = n => f.elements[n];
  const read = () => ({ start: g('start').value, end: g('end').value, rate: +g('rate').value, discount: +g('discount').value, extras: [...f.querySelectorAll('[data-group=extras]:checked')].map(e => e.name) });
  const sync = e => {
    const n = e?.target?.name;
    if (n === 'start' && g('end').value <= g('start').value) g('end').value = addDays(g('start').value, 1);
    if (n === 'start' || n === 'end') g('carId').innerHTML = carOptions(g('start').value, g('end').value, r?.id, g('carId').value);
    if (n === 'carId' || n === 'clientId') { const c = car(g('carId').value), k = client(g('clientId').value); if (c) g('rate').value = Math.round(c.rate * (1 - (k?.discount || 0) / 100)); if (k && n === 'clientId') { g('driver').value = k.drivers?.[0] || k.name; if (k.type === 'company') g('depositAmount').value = 0; } }
    const k = client(g('clientId').value), w = f.querySelector('#res-warn');
    w.hidden = !k?.blacklist; if (k?.blacklist) w.textContent = t('res.blackWarn') + ' ' + (k.note || '');
    f.querySelector('#res-sum').innerHTML = summary(read());
  };
  if (!can('r.discount')) { g('discount').readOnly = true; g('rate').readOnly = true; }
  f.addEventListener('input', sync); f.addEventListener('change', sync); sync();
}
on('res-new', d => resForm(null, d));
on('res-edit', d => { closeModal(); resForm(db.reservations.find(r => r.id === d.id)); });
onSubmit('res-save', (v, f) => {
  if (!valid(f)) return;
  if (v.end <= v.start) return toast(t('res.errDates'));
  if (client(v.clientId).blacklist) return toast(t('res.errBlack'));
  if (!isAvailable(v.carId, v.start, v.end, v.id)) return toast(t('res.errTaken'));
  const data = { clientId: v.clientId, carId: v.carId, start: v.start, end: v.end, rate: v.rate, discount: v.discount, pickup: v.pickup, source: v.source, driver: v.driver, note: v.note,
    extras: db.settings.extras.filter(x => v.extras.includes(x.id)).map(x => ({ ...x })) };
  let r = db.reservations.find(x => x.id === v.id);
  if (r) { Object.assign(r, data); r.deposit = { ...r.deposit, amount: v.depositAmount, method: v.depositMethod }; if (r.invoiceId) inv(r.invoiceId).lines = resLines(r); log('log.resEdit', r.ref); }
  else { r = createReservation({ ...data, deposit: { amount: v.depositAmount, method: v.depositMethod, state: 'pending' } }); db.reservations.unshift(db.reservations.pop()); log('log.resNew', r.ref); }
  save(); closeModal(); refresh(); toast(t('res.saved', { ref: r.ref }));
});

/* ----- reservation detail ----- */
export function openRes(id) {
  const r = db.reservations.find(x => x.id === id); if (!r) return;
  const c = car(r.carId), k = client(r.clientId), i = r.invoiceId && inv(r.invoiceId), tt = i && invTotals(i), late = isLate(r);
  const stepI = { pending: -1, confirmed: 0, active: 1, done: 2 }[r.status];
  const steps = r.status === 'cancelled' ? `<div class="steps"><div class="cancel">${t('st.cancelled')}</div></div>` : `<div class="steps">${['confirmed', 'active', 'done'].map((s, n) => `<div class="${n <= stepI ? 'on' : ''}">${t('step.' + s)}</div>`).join('')}</div>`;
  const dep = r.deposit?.amount ? `${money(r.deposit.amount)} · ${t('pay.' + r.deposit.method)} · ${t('dep.' + r.deposit.state)}` : t('none');
  const ctx = resCtx(r), W = (key, label) => waBtn(waLink(k, key, ctx), label, 'sm');
  const waRow = !k.phone ? '' : `<div class="sec"><h3>${t('wa.title')}</h3><div class="wa-row">${r.status === 'confirmed' ? W('confirm', t('wa.confirm')) + W('pickup', t('wa.pickup')) : ''}${r.status === 'active' ? W('back', t('wa.back')) : ''}${r.status === 'done' ? W('thanks', t('wa.thanks')) : ''}${waBtn(waLink(k, '_'), t('wa.free'), 'sm')}</div><p class="muted small" style="margin:8px 0 0">${t('wa.hint', { l: t(k.lang === 'ar' ? 'lang.ar' : 'lang.fr') })}</p></div>`;
  const foot = [
    r.status === 'pending' && `<button class="btn danger" data-action="res-refuse" data-id="${r.id}">${t('act.refuse')}</button><button class="btn" data-action="res-edit" data-id="${r.id}">${t('edit')}</button><button class="btn primary" data-action="res-confirm" data-id="${r.id}">${icon('check')}${t('act.confirm')}</button>`,
    r.status === 'confirmed' && `<button class="btn danger" data-action="res-cancel" data-id="${r.id}">${t('act.cancelRes')}</button><button class="btn" data-action="res-edit" data-id="${r.id}">${t('edit')}</button><button class="btn primary" data-action="checkout" data-id="${r.id}">${icon('out')}${t('act.checkout')}</button>`,
    r.status === 'active' && `<button class="btn" data-action="contract" data-id="${r.id}">${icon('file')}${t('contract')}</button><button class="btn ok" data-action="checkin" data-id="${r.id}">${icon('in')}${t('act.checkin')}</button>`,
    r.status === 'done' && `<button class="btn" data-action="contract" data-id="${r.id}">${icon('file')}${t('contract')}</button>${i ? `<button class="btn primary" data-action="inv-open" data-id="${i.id}">${icon('receipt')}${t('invoice')}</button>` : ''}`,
  ].filter(Boolean).join('');
  openModal({ size: 'sheet', title: r.ref, sub: `${resBadge(r, late)} ${late ? `<span class="small" style="color:var(--red)">${t('dash.lateBy', { n: diffDays(r.end, todayISO()) })}</span>` : ''}`, foot,
    body: `<div class="hero-res"><div><span>${t('res.start')}</span><b>${fdate(r.start, { day: 'numeric', month: 'short' })}</b><span>${esc(r.pickup || '')}</span></div><div class="mid"><b>${resDays(r)}</b>${t('days')}</div><div><span>${t('res.end')}</span><b>${fdate(r.end, { day: 'numeric', month: 'short' })}</b><span>${parse(r.end).getFullYear()}</span></div></div>${steps}
    <div class="sec"><div class="list-row"><button data-action="client-open" data-id="${k.id}" style="text-align:start">${who(k)}</button>${k.phone ? `<a class="btn sm" href="tel:${esc(k.phone.replace(/\s/g, ''))}">${icon('phone')}${t('call')}</a>` : ''}</div>
      <button class="list-row" data-action="car-open" data-id="${c.id}"><span><b style="font-weight:500">${esc(carName(c))}</b> <span class="muted small">${c.year} · ${t('fuel.' + c.fuel)} · ${t('gear.' + c.gear)}</span></span>${plate(c)}</button></div>
    ${waRow}
    <div class="sec"><h3>${t('res.secPrice')}</h3>
      <div class="list-row"><span>${t('nDays', { n: resDays(r) })} × ${num(r.rate)} DH</span>${money(resDays(r) * r.rate)}</div>
      ${r.extras.map(x => `<div class="list-row"><span>${esc(L(x))}</span>${money(x.per === 'day' ? x.price * resDays(r) : x.price)}</div>`).join('')}
      ${(r.fees || []).map(x => `<div class="list-row"><span>${esc(x.label)}</span>${money(x.amount)}</div>`).join('')}
      ${r.discount ? `<div class="list-row"><span>${t('res.discount')}</span><span>− ${money(r.discount)}</span></div>` : ''}
      <div class="list-row"><b>${t('res.totalTTC')}</b><b>${money(resTotal(r))}</b></div>
      ${i ? `<button class="list-row" data-action="inv-open" data-id="${i.id}"><span>${icon('receipt')} ${esc(i.number)} ${invBadge(tt.status)}</span><span>${t('inv.balance')} ${money(tt.balance)}</span></button>` : r.status !== 'confirmed' && r.status !== 'cancelled' ? `<div class="list-row"><span class="muted">${k.monthly ? t('res.monthly') : t('res.noInvoice')}</span>${k.monthly ? '' : `<button class="btn sm" data-action="res-bill" data-id="${r.id}">${t('act.bill')}</button>`}</div>` : ''}</div>
    <div class="sec"><h3>${t('res.secMore')}</h3><div class="dl">
      <div><span>${t('res.driver')}</span><b>${esc(r.driver || k.name)}</b></div><div><span>${t('res.source')}</span><b>${t('src.' + r.source)}</b></div>
      <div><span>${t('res.deposit')}</span><b>${dep}</b></div><div><span>${t('contract')}</span><b>${esc(r.contract || '—')}</b></div>
      ${r.out ? `<div><span>${t('co.kmOut')}</span><b class="num">${num(r.out.km)} km · ${r.out.fuel}/8</b></div>` : ''}${r.in ? `<div><span>${t('ci.kmIn')}</span><b class="num">${num(r.in.km)} km · ${r.in.fuel}/8 (${num(r.in.km - r.out.km)} km)</b></div>` : ''}
      ${r.note ? `<div style="grid-column:1/-1"><span>${t('note')}</span><b>${esc(r.note)}</b></div>` : ''}${r.in?.note ? `<div style="grid-column:1/-1"><span>${t('ci.state')}</span><b>${esc(r.in.note)}</b></div>` : ''}</div></div>` });
}
on('res-open', d => openRes(d.id));
on('res-confirm', d => { const r = db.reservations.find(x => x.id === d.id); if (!isAvailable(r.carId, r.start, r.end, r.id)) return toast(t('res.errTaken')); r.status = 'confirmed'; log('log.resConfirm', r.ref); save(); closeModal(true); refresh(); toast(t('res.confirmed')); openRes(r.id); });
on('res-refuse', d => confirmBox(t('res.refuseAsk'), t('act.refuse'), () => { const r = db.reservations.find(x => x.id === d.id); r.status = 'cancelled'; log('log.resCancel', r.ref); save(); closeModal(true); refresh(); toast(t('res.cancelled')); }, true));
on('res-cancel', d => confirmBox(t('res.cancelAsk'), t('act.cancelRes'), () => { const r = db.reservations.find(x => x.id === d.id); r.status = 'cancelled'; log('log.resCancel', r.ref); save(); closeModal(true); refresh(); toast(t('res.cancelled')); }, true));
on('res-bill', d => { const r = db.reservations.find(x => x.id === d.id); const i = createInvoice({ clientId: r.clientId, lines: resLines(r), resIds: [r.id] }); log('log.invNew', i.number); save(); closeModal(true); refresh(); run('inv-open', { id: i.id }); });

/* ----- departure (check-out) ----- */
on('checkout', d => {
  const r = db.reservations.find(x => x.id === d.id), c = car(r.carId), k = client(r.clientId), total = resTotal(r);
  closeModal(true);
  openModal({ title: t('co.title'), sub: `${esc(carName(c))} · ${esc(k.name)} · ${esc(r.ref)}`, form: 'checkout-save', foot: saveBar(t('co.confirm')),
    body: `<input type="hidden" name="id" value="${r.id}">` + fields([
      c.state === 'maintenance' && { html: `<div class="note">${t('co.maintWarn')}</div>` },
      k.permisExp && k.permisExp < r.end && { html: `<div class="note red">${t('co.permisWarn', { d: fdate(k.permisExp) })}</div>` },
      { name: 'km', label: t('co.kmOut'), type: 'number', value: c.km, required: true }, { name: 'fuel', label: t('fuel'), type: 'select', options: FUEL(), value: 8 },
      { name: 'note', label: t('co.state'), type: 'textarea', span: true, attrs: '' },
      r.deposit?.amount ? { name: 'deposit', label: t('co.deposit', { a: num(r.deposit.amount), m: t('pay.' + r.deposit.method) }), type: 'checkbox', value: true, span: true } : null,
      !k.monthly && can('r.pay') && { type: 'section', label: t('co.secPay', { a: num(total) }) },
      !k.monthly && can('r.pay') && { name: 'amount', label: t('pay.amount') + ' (DH)', type: 'number', value: total }, !k.monthly && can('r.pay') && { name: 'method', label: t('pay.method'), type: 'select', options: METHODS() },
      k.monthly && { html: `<div class="note">${t('res.monthly')}</div>` },
    ]) });
});
onSubmit('checkout-save', (v, f) => {
  if (!valid(f)) return;
  const r = db.reservations.find(x => x.id === v.id), c = car(r.carId), k = client(r.clientId);
  r.status = 'active'; r.contract = ref('ctr', 'CTR', todayISO()); r.out = { km: v.km, fuel: +v.fuel, note: v.note };
  if (r.deposit?.amount) r.deposit.state = v.deposit ? 'held' : 'pending';
  c.km = Math.max(c.km, v.km);
  if (!k.monthly) { const i = createInvoice({ clientId: r.clientId, lines: resLines(r), resIds: [r.id] }); if (v.amount > 0) addPayment({ invoiceId: i.id, amount: v.amount, method: v.method }); }
  log('log.checkout', `${r.ref} · ${carName(c)}`); save(); closeModal(true); refresh(); toast(t('co.done')); run('contract', { id: r.id });
});

/* ----- return (check-in) ----- */
on('checkin', d => {
  const r = db.reservations.find(x => x.id === d.id), c = car(r.carId), k = client(r.clientId), T = todayISO();
  const lateDays = Math.max(0, diffDays(r.end, T)), i = r.invoiceId && inv(r.invoiceId);
  const due = (i ? invTotals(i).balance : k.monthly ? 0 : resTotal(r)) + (k.monthly ? 0 : lateDays * r.rate);
  closeModal(true);
  openModal({ title: t('ci.title'), sub: `${esc(carName(c))} · ${esc(k.name)} · ${esc(r.ref)}`, form: 'checkin-save', foot: saveBar(t('ci.confirm')),
    body: `<input type="hidden" name="id" value="${r.id}">` + fields([
      lateDays ? { html: `<div class="note red">${t('ci.lateNote', { n: lateDays, a: num(lateDays * r.rate) })}</div>` } : null,
      { name: 'km', label: t('ci.kmIn'), type: 'number', value: r.out?.km || c.km, required: true }, { name: 'fuel', label: t('fuel'), type: 'select', options: FUEL(), value: r.out?.fuel ?? 8 },
      { name: 'note', label: t('ci.state'), type: 'textarea', span: true },
      { type: 'section', label: t('ci.secFees') },
      { name: 'feeLabel', label: t('ci.feeLabel'), attrs: `placeholder="${t('ci.feePh')}"` }, { name: 'feeAmount', label: t('pay.amount') + ' (DH)', type: 'number' },
      r.deposit?.state === 'held' ? { name: 'depBack', label: t('ci.depBack', { a: num(r.deposit.amount) }), type: 'checkbox', value: true, span: true } : null,
      !k.monthly && can('r.pay') && { type: 'section', label: t('ci.secPay') },
      !k.monthly && can('r.pay') && { name: 'amount', label: t('ci.payNow') + ' (DH)', type: 'number', value: Math.round(due) }, !k.monthly && can('r.pay') && { name: 'method', label: t('pay.method'), type: 'select', options: METHODS() },
    ]) });
});
onSubmit('checkin-save', (v, f) => {
  if (!valid(f)) return;
  const r = db.reservations.find(x => x.id === v.id), c = car(r.carId), k = client(r.clientId), T = todayISO();
  if (r.out && v.km < r.out.km) return toast(t('ci.errKm'));
  if (T > r.end) r.end = T;
  r.status = 'done'; r.in = { km: v.km, fuel: +v.fuel, note: v.note, date: T };
  if (v.feeLabel && v.feeAmount > 0) r.fees.push({ label: v.feeLabel, amount: v.feeAmount });
  if (r.deposit?.state === 'held') r.deposit.state = v.depBack ? 'returned' : 'kept';
  c.km = Math.max(c.km, v.km);
  let i = r.invoiceId && inv(r.invoiceId);
  if (i) i.lines = resLines(r); else if (!k.monthly) i = createInvoice({ clientId: r.clientId, lines: resLines(r), resIds: [r.id] });
  if (i && v.amount > 0) addPayment({ invoiceId: i.id, amount: Math.min(v.amount, invTotals(i).balance), method: v.method });
  log('log.checkin', `${r.ref} · ${carName(c)}`); save(); closeModal(true); refresh(); toast(t('ci.done'));
  if (i) run('inv-open', { id: i.id });
});

/* ================= contracts ================= */
export const contracts = {
  render() {
    return `<div class="page-head"><div><h1>${t('nav.contracts')}</h1><p>${t('ctr.sub')}</p></div></div>
    <div class="toolbar"><input class="filter" type="search" data-f="ctrQ" value="${esc(S.ctrQ)}" placeholder="${t('res.search')}" aria-label="${t('res.search')}"></div><div class="card" id="list">${this.list()}</div>`;
  },
  list() {
    const q = S.ctrQ.toLowerCase();
    const rows = db.reservations.filter(r => r.contract && (!q || [r.contract, r.ref, client(r.clientId)?.name, carName(car(r.carId))].join(' ').toLowerCase().includes(q))).slice(0, 60);
    return table([
      { label: t('ctr.number'), cell: r => `<b>${esc(r.contract)}</b>` },
      { label: t('client'), cell: r => who(client(r.clientId)) },
      { label: t('vehicle'), cell: r => `${esc(carName(car(r.carId)))} ${plate(car(r.carId))}` },
      { label: t('period'), cell: r => `<span class="num">${fshort(r.start)} ${arrow()} ${fshort(r.end)}</span>` },
      { label: 'Km', cls: 'end', cell: r => `<span class="num">${num(r.out.km)}${r.in ? ' ' + arrow() + ' ' + num(r.in.km) : ''}</span>` },
      { label: t('res.deposit'), cell: r => r.deposit?.amount ? badge(t('dep.' + r.deposit.state), { held: 'amber', returned: 'green', kept: 'red' }[r.deposit.state] || '') : '<span class="muted">—</span>' },
      { label: t('status'), cell: r => resBadge(r, isLate(r)) },
    ], rows, { action: 'contract' });
  },
};
/* Legal documents stay in French, the language used by Moroccan agencies for contracts. */
on('contract', d => {
  const r = db.reservations.find(x => x.id === d.id), c = car(r.carId), k = client(r.clientId), s = db.settings, D = x => x.split('-').reverse().join('/');
  openModal({ size: 'lg', title: `${t('contract')} ${esc(r.contract || '')}`, foot: `<button class="btn" data-action="close-modal">${t('close')}</button><button class="btn primary" data-action="print">${icon('print')}${t('print')}</button>`,
    body: `<div class="doc" dir="ltr"><div class="doc-head"><div>${logoImg()}<h2>${esc(s.name)}</h2><p>${esc(s.address)}</p><p>${esc(s.phone)} · ${esc(s.email)}</p></div><div style="text-align:right"><h3>Contrat de location</h3><p><b>${esc(r.contract || 'Brouillon')}</b></p><p>Réservation ${esc(r.ref)}</p></div></div>
    <div class="doc-parties"><div class="doc-box"><h4>Locataire</h4><p><b>${esc(k.name)}</b></p>${k.type === 'company' ? `<p>ICE : ${esc(k.ice)} · RC : ${esc(k.rc)}</p><p>Conducteur : ${esc(r.driver || k.contact)}</p>` : `<p>CIN / Passeport : ${esc(k.cin)}</p><p>Permis : ${esc(k.permis)} (exp. ${D(k.permisExp)})</p>`}<p>${esc(k.phone)} · ${esc(k.city)}</p></div>
      <div class="doc-box"><h4>Véhicule</h4><p><b>${esc(carName(c))}</b> — ${c.year}</p><p>Immatriculation : ${esc(plateText(c))}</p><p>Carburant : ${c.fuel} · Boîte : ${c.gear === 'auto' ? 'automatique' : 'manuelle'}</p><p>Châssis : ${esc(c.vin)}</p></div></div>
    <table><thead><tr><th></th><th>Date</th><th>Lieu</th><th>Kilométrage</th><th>Carburant</th></tr></thead><tbody>
      <tr><td><b>Départ</b></td><td>${D(r.start)}</td><td>${esc(r.pickup || 'Agence')}</td><td>${r.out ? num(r.out.km) + ' km' : ''}</td><td>${r.out ? r.out.fuel + '/8' : ''}</td></tr>
      <tr><td><b>Retour</b></td><td>${D(r.end)}</td><td>${esc(r.pickup || 'Agence')}</td><td>${r.in ? num(r.in.km) + ' km' : ''}</td><td>${r.in ? r.in.fuel + '/8' : ''}</td></tr></tbody></table>
    <table><thead><tr><th>Désignation</th><th class="end">Qté</th><th class="end">Prix unitaire TTC</th><th class="end">Total TTC</th></tr></thead><tbody>${resLines(r).map(l => `<tr><td>${esc(l.label)}</td><td class="end">${l.qty}</td><td class="end">${money2(l.unit)}</td><td class="end">${money2(l.qty * l.unit)}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot"><div class="big"><span>Total TTC</span><span>${money2(resTotal(r))}</span></div><div><span>Caution</span><span>${r.deposit?.amount ? money2(r.deposit.amount) + ' (' + r.deposit.method + ')' : 'Sans'}</span></div></div>
    ${r.out?.note ? `<p><b>État au départ :</b> ${esc(r.out.note)}</p>` : ''}
    <div class="doc-legal"><b>Conditions principales</b><ol>${s.terms.map(x => `<li>${esc(x.replace('{km}', num(s.kmDay)))}</li>`).join('')}</ol></div>
    <div class="doc-sign"><div>Signature du locataire<br>« Lu et approuvé »</div><div>Signature et cachet de l'agence</div></div>
    <p class="doc-legal" style="text-align:center">${esc(s.legal)} — ICE ${esc(s.ice)} — RC ${esc(s.rc)} — IF ${esc(s.idf)} — Patente ${esc(s.patente)}${s.footer ? '<br>' + esc(s.footer) : ''}</p></div>` });
});

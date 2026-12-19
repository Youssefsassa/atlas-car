// Customer-facing portals: online booking for individuals (#portail) and the company space (#espace-pro).
// Requests made here arrive in the back office as "pending" reservations for the agency to confirm.
import { db, save, log, uid, todayISO, addDays, diffDays, car, client, carName, resDays, resTotal, isAvailable, isLate as isLateRes, createReservation, invTotals, clientBalance, uninvoiced } from './store.js';
import { t, L, lang, esc, money, num, fdate, fshort, icon, plate, badge, resBadge, invBadge, carArt, table, on, onSubmit, openModal, closeModal, toast, fields, valid, waNumber, logoImg, arrow } from './ui.js';

const T0 = todayISO();
export const P = { start: addDays(T0, 1), end: addDays(T0, 4), cat: '', pickup: '', co: null, track: null, tab: 'cars' };
try { P.co = localStorage.getItem('atlascar.portal') || null; } catch (e) {}
let redraw = () => {};
export const setPortalRedraw = f => { redraw = f; };
const MARK = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 19 9 7l3.5 6 2.5-3.5L21.5 19"/></svg>`;
const CATS = ['eco', 'city', 'suv', 'premium', 'van'];
const days = () => (P.end > P.start ? diffDays(P.start, P.end) : 0);
const digits = p => waNumber(p).slice(-9);

const top = (home, extra = '') => `<header class="p-top"><a class="brand" href="#${home}"><span class="brand-mark">${logoImg() || MARK}</span><span><b>${esc(db.settings.name)}</b><span>${t('brand.sub')}</span></span></a><span class="sp"></span>${extra}
  <div class="lang" role="group" aria-label="Langue"><button class="${lang === 'fr' ? 'on' : ''}" data-action="lang" data-l="fr">FR</button><button class="${lang === 'ar' ? 'on' : ''}" data-action="lang" data-l="ar">ع</button></div></header>`;
const foot = () => { const s = db.settings; return `<footer class="p-foot"><div><b>${esc(s.name)}</b><span>${esc(s.address)}</span><span dir="ltr">${esc(s.phone)}</span></div><div class="wa-row"><a class="btn wa" href="https://wa.me/${waNumber(s.phone)}" target="_blank" rel="noopener">${icon('wa')}WhatsApp</a><a class="btn" href="#">${icon('lock')}${t('portal.staff')}</a></div></footer>`; };
const steps = r => r.status === 'cancelled' ? `<div class="steps"><div class="cancel">${t('st.cancelled')}</div></div>` : `<div class="steps">${['pending', 'confirmed', 'active', 'done'].map((s, n) => `<div class="${n <= ['pending', 'confirmed', 'active', 'done'].indexOf(r.status) ? 'on' : ''}">${t('pstep.' + s)}</div>`).join('')}</div>`;

/* ================= online booking (individuals) ================= */
function customer() {
  const d = days();
  const cars = db.cars.filter(c => c.state === 'ok' && (!P.cat || c.cat === P.cat) && d && isAvailable(c.id, P.start, P.end)).sort((a, b) => a.rate - b.rate);
  const tr = P.track && db.reservations.find(r => r.id === P.track);
  return `<div class="portal">${top('portail', `<a class="btn ghost p-hide" href="#espace-pro">${icon('building')}${t('portal.b2b')}</a>`)}
  <section class="p-hero"><div class="p-wrap"><h1>${t('portal.h1')}</h1><p>${t('portal.sub')}</p>
    <div class="p-search"><label class="field"><span>${t('res.start')}</span><input type="date" data-p="start" min="${T0}" value="${P.start}"></label><label class="field"><span>${t('res.end')}</span><input type="date" data-p="end" min="${addDays(P.start, 1)}" value="${P.end}"></label>
      <label class="field"><span>${t('res.pickup')}</span><select data-p="pickup">${db.settings.pickups.map(x => `<option ${P.pickup === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label class="field"><span>${t('fleet.cat')}</span><select data-p="cat"><option value="">${t('fleet.allCats')}</option>${CATS.map(c => `<option value="${c}" ${P.cat === c ? 'selected' : ''}>${t('cat.' + c)}</option>`).join('')}</select></label></div></div>
    <svg class="peaks" viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90 90 34l60 30 80-60 90 52 70-30 110 46 100-38v56z"/></svg></section>
  <main class="p-wrap"><div class="p-head"><h2>${d ? t('portal.found', { n: cars.length, d }) : t('res.errDates')}</h2><span class="muted">${fdate(P.start)} ${arrow()} ${fdate(P.end)}</span></div>
    <div class="p-cars">${cars.map(c => `<article class="p-car"><div class="car-art">${carArt(c)}</div><div class="p-car-b"><h3>${esc(carName(c))}</h3>
      <div class="car-meta"><span class="tag">${t('cat.' + c.cat)}</span><span class="tag">${t('gear.' + c.gear)}</span><span class="tag">${t('fuel.' + c.fuel)}</span><span class="tag">${t('portal.seats', { n: c.seats })}</span></div>
      <div class="p-price"><div><b>${num(c.rate)}</b> DH${t('perDay')}<small>${t('portal.total', { a: num(c.rate * d), d })}</small></div><button class="btn primary" data-action="p-book" data-id="${c.id}">${t('act.reserve')}</button></div></div></article>`).join('') || `<div class="card empty" style="grid-column:1/-1"><b>${t('portal.none')}</b>${t('portal.noneSub')}</div>`}</div>
    <section class="p-how"><h2>${t('portal.how')}</h2><ol><li><b>${t('portal.how1')}</b><span>${t('portal.how1s')}</span></li><li><b>${t('portal.how2')}</b><span>${t('portal.how2s')}</span></li><li><b>${t('portal.how3')}</b><span>${t('portal.how3s')}</span></li></ol></section>
    <section class="card p-track" id="suivi"><div class="card-b"><h2>${t('portal.track')}</h2><p class="muted" style="margin:6px 0 14px">${t('portal.trackSub')}</p>
      <form data-submit="p-track" novalidate class="p-track-f"><input class="inp" name="ref" placeholder="${db.settings.prefix.res}-${T0.slice(0, 4)}-0001" aria-label="${t('res.ref')}" required><input class="inp" name="phone" type="tel" placeholder="${t('cl.phone')}" aria-label="${t('cl.phone')}" required><button class="btn dark">${t('portal.trackBtn')}</button></form>
      ${tr ? `<div class="p-status"><div class="list-row"><span><b>${esc(tr.ref)}</b> · ${esc(carName(car(tr.carId)))}</span>${resBadge(tr)}</div><div class="list-row"><span class="muted">${fdate(tr.start)} ${arrow()} ${fdate(tr.end)} · ${esc(tr.pickup || '')}</span><b>${money(resTotal(tr))}</b></div>${steps(tr)}</div>` : P.track === 'none' ? `<p class="note red" style="margin-top:14px">${t('portal.trackNone')}</p>` : ''}</div></section></main>${foot()}</div>`;
}
document.addEventListener('change', e => {
  const k = e.target.dataset?.p; if (!k) return;
  P[k] = e.target.value;
  if (P.end <= P.start) P.end = addDays(P.start, 1);
  redraw();
});
const extrasChecks = () => `<div class="checks">${db.settings.extras.map(x => `<label class="check"><input type="checkbox" name="${x.id}" data-group="extras"><span>${esc(L(x))}</span><small>${num(x.price)} DH${x.per === 'day' ? t('perDay') : ''}</small></label>`).join('')}</div>`;
function liveTotal(o, rate, n) {
  const f = o.querySelector('form'), upd = () => { const ex = db.settings.extras.filter(x => f.elements[x.id]?.checked).reduce((s, x) => s + (x.per === 'day' ? x.price * n : x.price), 0);
    f.querySelector('.summary').innerHTML = `<div><span>${t('nDays', { n })} × ${num(rate)} DH</span><span class="num">${num(rate * n)} DH</span></div>${ex ? `<div><span>${t('res.extras')}</span><span class="num">${num(ex)} DH</span></div>` : ''}<div class="tot"><span>${t('res.totalTTC')}</span><span class="num">${num(rate * n + ex)} DH</span></div>`; };
  f.addEventListener('change', upd); upd();
}
on('p-book', d => { const c = car(d.id), n = days();
  const o = openModal({ title: `${t('act.reserve')} — ${esc(carName(c))}`, sub: `${fdate(P.start)} ${arrow()} ${fdate(P.end)} · ${esc(P.pickup || db.settings.pickups[0])}`, size: 'lg', form: 'p-book-save',
    foot: `<button type="button" class="btn" data-action="close-modal">${t('cancel')}</button><button class="btn primary">${t('portal.send')}</button>`,
    body: `<input type="hidden" name="carId" value="${c.id}">` + fields([{ name: 'name', label: t('team.name'), required: true }, { name: 'phone', label: t('portal.phone'), type: 'tel', required: true }, { name: 'cin', label: t('cl.cin'), required: true }, { name: 'permis', label: t('cl.permis'), required: true },
      { name: 'email', label: 'Email', type: 'email' }, { name: 'note', label: t('portal.note') }, { type: 'section', label: t('res.extras') }, { html: extrasChecks() }, { html: `<div class="summary"></div><p class="muted small" style="grid-column:1/-1;margin:0">${t('portal.pay', { a: num(db.settings.deposit) })}</p>` }]) });
  liveTotal(o, c.rate, n);
});
function done(r) {
  const s = db.settings, msg = lang === 'ar' ? `مرحباً، قمت بطلب الحجز ${r.ref} (${carName(car(r.carId))}).` : `Bonjour, je viens d'envoyer la demande de réservation ${r.ref} (${carName(car(r.carId))}).`;
  openModal({ title: t('portal.sent'), size: 'sm', foot: `<button class="btn" data-action="close-modal">${t('close')}</button><a class="btn wa" href="https://wa.me/${waNumber(s.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${icon('wa')}${t('portal.waAgency')}</a>`,
    body: `<div class="p-done"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><path d="M20 33l8 8 16-18"/></svg><b class="num">${esc(r.ref)}</b><p>${t('portal.sentSub')}</p></div>` });
}
onSubmit('p-book-save', (v, f) => {
  if (!valid(f)) return;
  if (!isAvailable(v.carId, P.start, P.end)) { closeModal(); redraw(); return toast(t('res.errTaken')); }
  let k = db.clients.find(c => c.type === 'person' && digits(c.phone) === digits(v.phone));
  if (k?.blacklist) { closeModal(); return toast(t('portal.callUs')); }
  if (!k) { k = { id: uid(), type: 'person', name: v.name, phone: v.phone, email: v.email, city: '', cin: v.cin, permis: v.permis, permisExp: addDays(T0, 365), nat: 'MA', terms: 0, discount: 0, since: T0, lang }; db.clients.unshift(k); }
  const c = car(v.carId);
  const r = createReservation({ status: 'pending', clientId: k.id, carId: c.id, start: P.start, end: P.end, rate: c.rate, pickup: P.pickup || db.settings.pickups[0], source: 'web', driver: v.name, note: v.note,
    extras: db.settings.extras.filter(x => v.extras.includes(x.id)).map(x => ({ ...x })), deposit: { amount: db.settings.deposit, method: 'cheque', state: 'pending' } });
  db.reservations.unshift(db.reservations.pop()); log('log.portalReq', r.ref); save(); closeModal(); P.track = r.id; redraw(); done(r);
});
onSubmit('p-track', (v, f) => { if (!valid(f)) return; const r = db.reservations.find(x => x.ref.toLowerCase() === v.ref.toLowerCase() && digits(client(x.clientId)?.phone) === digits(v.phone)); P.track = r ? r.id : 'none'; redraw(); document.getElementById('suivi')?.scrollIntoView({ block: 'center' }); });

/* ================= company space (B2B) ================= */
function company() {
  const cos = db.clients.filter(c => c.type === 'company' && !c.blacklist), k = cos.find(c => c.id === P.co);
  if (!k) return `<div class="portal">${top('espace-pro', `<a class="btn ghost p-hide" href="#portail">${icon('car')}${t('portal.b2c')}</a>`)}<main class="p-wrap p-login"><div class="card"><div class="card-b"><span class="dir-ic">${icon('building')}</span><h1>${t('portal.b2b')}</h1><p class="muted">${t('portal.coSub')}</p>
    <form data-submit="p-co-login" novalidate>${fields([{ name: 'id', label: t('cl.company'), type: 'select', options: cos.map(c => [c.id, c.name]), span: true }, { name: 'code', label: t('portal.code'), type: 'password', required: true, span: true, attrs: 'inputmode="numeric" autocomplete="off"' }])}<button class="btn primary" style="width:100%;margin-top:14px">${icon('lock')}${t('auth.enter')}</button></form>
    <p class="note" style="margin-top:16px">${t('portal.coDemo')}</p></div></div></main>${foot()}</div>`;
  const R = db.reservations.filter(r => r.clientId === k.id && r.status !== 'cancelled'), act = R.filter(r => r.status === 'active'), up = R.filter(r => r.status === 'confirmed' || r.status === 'pending'), past = R.filter(r => r.status === 'done');
  const invs = db.invoices.filter(i => i.clientId === k.id).map(i => ({ ...i, tt: invTotals(i) })).sort((a, b) => a.date < b.date ? 1 : -1), bal = clientBalance(k.id), un = uninvoiced(k.id).reduce((s, r) => s + resTotal(r), 0);
  const used = bal + un, pct = k.credit ? Math.min(100, Math.round(used / k.credit * 100)) : 0;
  const row = r => `<div class="list-row"><span><b style="font-weight:500">${esc(carName(car(r.carId)))}</b> ${plate(car(r.carId))}<br><span class="muted small">${fshort(r.start)} ${arrow()} ${fdate(r.end)} · ${esc(r.driver || '')} · ${esc(r.ref)}</span></span><span style="text-align:end">${resBadge(r, isLateRes(r))}<br><span class="small">${money(resTotal(r))}</span></span></div>`;
  const tabs = { cars: act.concat(up), past };
  return `<div class="portal">${top('espace-pro', `<button class="btn ghost" data-action="p-co-out">${icon('logout')}<span class="p-hide">${t('portal.out')}</span></button>`)}
  <main class="p-wrap" style="padding-top:28px"><div class="page-head"><div><h1>${esc(k.name)}</h1><p>${t('portal.coHello', { n: esc(k.contact || '') })}</p></div><div class="actions"><button class="btn primary" data-action="p-co-book">${icon('plus')}${t('portal.ask')}</button></div></div>
    <div class="kpis"><div class="kpi"><span>${t('portal.kActive')}</span><b>${act.length}</b><small>${t('portal.kUp', { n: up.length })}</small></div><div class="kpi"><span>${t('cl.due')}</span><b class="${bal > 0.5 ? 'red' : ''}">${money(bal)}</b><small>${t('dash.unpaidSub', { n: invs.filter(i => i.tt.balance > 0.5).length })}</small></div>
      <div class="kpi"><span>${t('portal.kUnbilled')}</span><b>${money(un)}</b><small>${t(k.monthly ? 'cl.billMonthly' : 'cl.billEach')}</small></div><div class="kpi"><span>${t('cl.credit')}</span><b>${pct} %</b><div class="meter"><i class="${pct > 85 ? 'red' : ''}" style="width:${pct}%"></i></div></div></div>
    <div class="grid g-main"><section class="card"><div class="card-h"><div class="tabs"><button class="${P.tab === 'cars' ? 'on' : ''}" data-action="p-tab" data-v="cars">${t('portal.tCars')}<i>${tabs.cars.length}</i></button><button class="${P.tab === 'past' ? 'on' : ''}" data-action="p-tab" data-v="past">${t('portal.tPast')}<i>${past.length}</i></button></div></div><div class="card-b">${tabs[P.tab].slice(0, 12).map(row).join('') || `<p class="muted">${t('none')}</p>`}</div></section>
    <section class="card" style="align-self:start"><div class="card-h"><h2>${t('nav.invoices')}</h2></div>${table([{ label: t('inv.number'), cell: i => `<b>${esc(i.number)}</b><br><span class="muted small">${fdate(i.date)}</span>` }, { label: t('inv.balance'), cls: 'end', cell: i => `${money(i.tt.balance)}<br><span class="muted small">${t('inv.due')} ${fshort(i.due)}</span>` }, { label: t('status'), cell: i => invBadge(i.tt.status) }], invs.slice(0, 8), { action: 'inv-open', empty: [t('none'), ''] })}</section></div></main>${foot()}</div>`;
}
onSubmit('p-co-login', (v, f) => { if (!valid(f)) return; const k = client(v.id); if (!k || (k.portalCode || '1234') !== v.code) return toast(t('auth.wrong')); P.co = k.id; try { localStorage.setItem('atlascar.portal', k.id); } catch (e) {} redraw(); });
on('p-co-out', () => { P.co = null; try { localStorage.removeItem('atlascar.portal'); } catch (e) {} redraw(); });
on('p-tab', d => { P.tab = d.v; redraw(); });
const coCars = (k, a, b) => { const ok = a && b && b > a; return `<option value="">${ok ? '' : t('res.pickDates')}</option>` + (ok ? db.cars.filter(c => c.state === 'ok' && isAvailable(c.id, a, b)).map(c => `<option value="${c.id}">${esc(carName(c))} — ${num(Math.round(c.rate * (1 - (k.discount || 0) / 100)))} DH${t('perDay')}</option>`).join('') : ''); };
on('p-co-book', () => { const k = client(P.co), a = addDays(T0, 1), b = addDays(T0, 4);
  const o = openModal({ title: t('portal.ask'), sub: t('portal.askSub', { p: k.discount || 0 }), size: 'lg', form: 'p-co-save', foot: `<button type="button" class="btn" data-action="close-modal">${t('cancel')}</button><button class="btn primary">${t('portal.send')}</button>`,
    body: fields([{ name: 'start', label: t('res.start'), type: 'date', value: a, required: true, attrs: `min="${T0}"` }, { name: 'end', label: t('res.end'), type: 'date', value: b, required: true },
      { html: `<label class="field span2"><span>${t('vehicle')}</span><select name="carId" required>${coCars(k, a, b)}</select></label>` },
      { name: 'driver', label: t('res.driver'), type: 'select', options: (k.drivers?.length ? k.drivers : [k.contact || k.name]).map(x => [x, x]) }, { name: 'pickup', label: t('res.pickup'), type: 'select', options: db.settings.pickups.map(x => [x, x]) }, { name: 'note', label: t('portal.note'), span: true }]) });
  const f = o.querySelector('form'); f.addEventListener('change', e => { if (e.target.name === 'start' || e.target.name === 'end') f.elements.carId.innerHTML = coCars(k, f.elements.start.value, f.elements.end.value); });
});
onSubmit('p-co-save', (v, f) => {
  if (!valid(f)) return; if (v.end <= v.start) return toast(t('res.errDates'));
  if (!isAvailable(v.carId, v.start, v.end)) return toast(t('res.errTaken'));
  const k = client(P.co), c = car(v.carId);
  const r = createReservation({ status: 'pending', clientId: k.id, carId: c.id, start: v.start, end: v.end, rate: Math.round(c.rate * (1 - (k.discount || 0) / 100)), pickup: v.pickup, source: 'web', driver: v.driver, note: v.note, deposit: { amount: 0, method: 'cheque', state: 'pending' } });
  db.reservations.unshift(db.reservations.pop()); log('log.portalReq', r.ref); save(); closeModal(); P.tab = 'cars'; redraw(); done(r);
});

export const portalHTML = kind => (kind === 'espace-pro' ? company() : customer());

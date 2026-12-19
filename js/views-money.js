// Invoices, payments & deposits, settings.
import { db, save, log, reset, todayISO, addDays, car, client, inv, carName, resTotal, createInvoice, addPayment, invTotals } from './store.js';
import { t, L, esc, money, money2, num, fdate, fshort, icon, plate, badge, invBadge, who, table, on, onSubmit, refresh, openModal, closeModal, confirmBox, toast, fields, valid, saveBar } from './ui.js';
import { METHODS } from './views-ops.js';

export const S3 = { invTab: 'all', invQ: '', invLimit: 40, payLimit: 40 };

/* ================= invoices ================= */
export const invoices = {
  render() {
    const all = db.invoices.map(i => invTotals(i)), sum = k => all.reduce((s, x) => s + x[k], 0);
    const n = s => all.filter(x => s === 'all' || x.status === s).length, late = all.filter(x => x.status === 'overdue').reduce((s, x) => s + x.balance, 0);
    return `<div class="page-head"><div><h1>${t('nav.invoices')}</h1><p>${t('inv.sub', { tva: db.settings.tva })}</p></div><div class="actions"><button class="btn" data-action="inv-export">${icon('down')}${t('inv.export')}</button><button class="btn primary" data-action="inv-new">${icon('plus')}${t('inv.new')}</button></div></div>
    <div class="kpis"><div class="kpi"><span>${t('inv.kBilled')}</span><b>${money(sum('ttc'))}</b><small>${t('inv.kHT')} ${money(sum('ht'))}</small></div><div class="kpi"><span>${t('inv.kPaid')}</span><b>${money(sum('paid'))}</b><small>${Math.round(sum('paid') / Math.max(1, sum('ttc')) * 100)} %</small></div>
      <div class="kpi"><span>${t('dash.unpaid')}</span><b>${money(sum('balance'))}</b><small>${t('dash.unpaidSub', { n: all.filter(x => x.balance > 0.5).length })}</small></div><div class="kpi"><span>${t('inv.overdue')}</span><b class="${late ? 'red' : ''}">${money(late)}</b><small>${t('inv.kLate')}</small></div></div>
    <div class="toolbar"><div class="tabs">${['all', 'unpaid', 'partial', 'overdue', 'paid'].map(s => `<button class="${S3.invTab === s ? 'on' : ''}" data-action="tab" data-key="invTab" data-val="${s}">${t(s === 'all' ? 'all' : 'inv.' + s)}<i>${n(s)}</i></button>`).join('')}</div>
      <input class="filter" type="search" data-f="invQ" value="${esc(S3.invQ)}" placeholder="${t('inv.search')}" aria-label="${t('inv.search')}"></div><div class="card" id="list">${this.list()}</div>`;
  },
  list() {
    const q = S3.invQ.toLowerCase();
    const all = db.invoices.map(i => ({ ...i, tt: invTotals(i) })).filter(i => (S3.invTab === 'all' || i.tt.status === S3.invTab) && (!q || (i.number + ' ' + client(i.clientId)?.name).toLowerCase().includes(q))).sort((a, b) => a.number < b.number ? 1 : -1);
    const rows = all.slice(0, S3.invLimit);
    return table([
      { label: t('inv.number'), cell: i => `<b>${esc(i.number)}</b>` },
      { label: t('client'), cell: i => who(client(i.clientId)) },
      { label: t('date'), cell: i => `<span class="num">${fdate(i.date)}</span>` },
      { label: t('inv.due'), cell: i => `<span class="num">${fdate(i.due)}</span>` },
      { label: t('res.totalTTC'), cls: 'end', cell: i => money(i.tt.ttc) },
      { label: t('inv.balance'), cls: 'end', cell: i => i.tt.balance > 0.5 ? `<b>${money(i.tt.balance)}</b>` : '<span class="muted">—</span>' },
      { label: t('status'), cell: i => invBadge(i.tt.status) },
    ], rows, { action: 'inv-open' }) + (all.length > rows.length ? `<div class="more-row"><button class="btn sm" data-action="inv-more">${t('showMore', { n: all.length - rows.length })}</button></div>` : '');
  },
};
on('inv-more', () => { S3.invLimit += 60; refresh(); });
on('inv-open', d => {
  const i = inv(d.id); if (!i) return;
  const k = client(i.clientId), tt = invTotals(i), s = db.settings, D = x => x.split('-').reverse().join('/'), pays = db.payments.filter(p => p.invoiceId === i.id);
  const wa = k.phone ? `https://wa.me/${k.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Bonjour, la facture ${i.number} de ${s.name} d'un montant de ${money2(tt.ttc)} présente un solde de ${money2(tt.balance)}, à régler avant le ${D(i.due)}. Merci.`)}` : '';
  openModal({ size: 'lg', title: `${t('invoice')} ${esc(i.number)}`, sub: invBadge(tt.status),
    foot: `${tt.balance > 0.5 && wa ? `<a class="btn" href="${wa}" target="_blank" rel="noopener">${icon('chat')}${t('inv.remind')}</a>` : ''}<button class="btn" data-action="print">${icon('print')}${t('print')}</button>${tt.balance > 0.5 ? `<button class="btn primary" data-action="pay-new" data-id="${i.id}">${icon('wallet')}${t('pay.collect')}</button>` : ''}`,
    body: `<div class="doc" dir="ltr"><div class="doc-head"><div><h2>${esc(s.name)}</h2><p>${esc(s.address)}</p><p>${esc(s.phone)} · ${esc(s.email)}</p></div><div style="text-align:right"><h3>Facture</h3><p><b>${esc(i.number)}</b></p><p>Date : ${D(i.date)}</p><p>Échéance : ${D(i.due)}</p></div></div>
    <div class="doc-parties"><div class="doc-box"><h4>Facturé à</h4><p><b>${esc(k.name)}</b></p>${k.type === 'company' ? `<p>ICE : ${esc(k.ice)}</p><p>RC : ${esc(k.rc)} · IF : ${esc(k.idf)}</p>` : `<p>CIN / Passeport : ${esc(k.cin)}</p>`}<p>${esc(k.city)} · ${esc(k.phone)}</p></div>
      <div class="doc-box"><h4>Émetteur</h4><p><b>${esc(s.legal)}</b></p><p>ICE : ${esc(s.ice)}</p><p>RC : ${esc(s.rc)} · IF : ${esc(s.idf)}</p><p>Patente : ${esc(s.patente)}</p></div></div>
    <table><thead><tr><th>Désignation</th><th class="end">Qté</th><th class="end">P.U. HT</th><th class="end">Total HT</th></tr></thead><tbody>${i.lines.map(l => `<tr><td>${esc(l.label)}</td><td class="end">${l.qty}</td><td class="end">${money2(l.unit / (1 + i.tva / 100))}</td><td class="end">${money2(l.qty * l.unit / (1 + i.tva / 100))}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot"><div><span>Total HT</span><span>${money2(tt.ht)}</span></div><div><span>TVA ${i.tva} %</span><span>${money2(tt.tva)}</span></div><div class="big"><span>Total TTC</span><span>${money2(tt.ttc)}</span></div><div><span>Déjà réglé</span><span>${money2(tt.paid)}</span></div><div><b>Reste à payer</b><b>${money2(tt.balance)}</b></div></div>
    ${pays.length ? `<table><thead><tr><th>Règlement</th><th>Mode</th><th class="end">Montant</th></tr></thead><tbody>${pays.map(p => `<tr><td>${D(p.date)}</td><td>${{ cash: 'Espèces', card: 'Carte bancaire', cheque: 'Chèque', transfer: 'Virement' }[p.method]}${p.note ? ' — ' + esc(p.note) : ''}</td><td class="end">${money2(p.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
    <p class="doc-legal" style="text-align:center">${esc(s.legal)} — ${esc(s.address)} — ICE ${esc(s.ice)} — RC ${esc(s.rc)} — IF ${esc(s.idf)} — Patente ${esc(s.patente)}</p></div>` });
});
on('inv-new', () => openModal({ title: t('inv.new'), form: 'inv-save', foot: saveBar(t('inv.create')), body: fields([
  { name: 'clientId', label: t('client'), type: 'select', options: db.clients.map(c => [c.id, c.name]), span: true },
  { name: 'label', label: t('inv.lineLabel'), required: true, span: true }, { name: 'qty', label: t('inv.qty'), type: 'number', value: 1, required: true }, { name: 'unit', label: t('inv.unitTTC'), type: 'number', required: true },
  { name: 'date', label: t('date'), type: 'date', value: todayISO() }, { name: 'due', label: t('inv.due'), type: 'date', value: addDays(todayISO(), 30) }]) }));
onSubmit('inv-save', (v, f) => { if (!valid(f)) return; const i = createInvoice({ clientId: v.clientId, lines: [{ label: v.label, qty: v.qty, unit: v.unit }], date: v.date, due: v.due }); log('log.invNew', i.number); save(); closeModal(); refresh(); toast(t('inv.created', { n: i.number })); });
on('inv-export', () => {
  const rows = [['Numero', 'Client', 'ICE', 'Date', 'Echeance', 'HT', 'TVA', 'TTC', 'Regle', 'Solde']].concat(db.invoices.map(i => { const x = invTotals(i), k = client(i.clientId); return [i.number, k?.name, k?.ice || '', i.date, i.due, x.ht.toFixed(2), x.tva.toFixed(2), x.ttc.toFixed(2), x.paid.toFixed(2), x.balance.toFixed(2)]; }));
  const csv = '\ufeff' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `factures-${todayISO()}.csv`; a.click(); toast(t('inv.exported')); } catch (e) { toast(t('inv.exportFail')); }
});

/* ================= payments ================= */
on('pay-new', d => { const i = inv(d.id), tt = invTotals(i);
  openModal({ title: t('pay.collect'), sub: `${esc(i.number)} · ${esc(client(i.clientId)?.name)} · ${t('inv.balance')} ${money(tt.balance)}`, form: 'pay-save', foot: saveBar(t('pay.collect')),
    body: `<input type="hidden" name="id" value="${i.id}">` + fields([{ name: 'amount', label: t('pay.amount') + ' (DH)', type: 'number', value: Math.round(tt.balance * 100) / 100, required: true, attrs: 'step="0.01"' }, { name: 'method', label: t('pay.method'), type: 'select', options: METHODS() }, { name: 'date', label: t('date'), type: 'date', value: todayISO() }, { name: 'note', label: t('pay.ref') }]) }); });
onSubmit('pay-save', (v, f) => { if (!valid(f)) return; const i = inv(v.id), bal = invTotals(i).balance; if (v.amount <= 0 || v.amount > bal + 0.5) return toast(t('pay.errAmount'));
  addPayment({ invoiceId: i.id, amount: v.amount, method: v.method, date: v.date, note: v.note }); log('log.pay', `${i.number} · ${num(v.amount)} DH`); save(); closeModal(true); refresh(); toast(t('pay.done')); });
export const payments = {
  render() {
    const month = todayISO().slice(0, 7), M = db.payments.filter(p => p.date.startsWith(month)), by = m => M.filter(p => p.method === m).reduce((s, p) => s + p.amount, 0);
    const held = db.reservations.filter(r => r.deposit?.state === 'held' && r.deposit.amount);
    const all = [...db.payments].sort((a, b) => a.date < b.date ? 1 : -1), rows = all.slice(0, S3.payLimit);
    return `<div class="page-head"><div><h1>${t('nav.payments')}</h1><p>${t('pay.sub', { m: fdate(todayISO(), { month: 'long', year: 'numeric' }) })}</p></div></div>
    <div class="kpis">${['cash', 'card', 'cheque', 'transfer'].map(m => `<div class="kpi"><span>${t('pay.' + m)}</span><b>${money(by(m))}</b><small>${t('pay.count', { n: M.filter(p => p.method === m).length })}</small></div>`).join('')}</div>
    <div class="grid g-main"><section class="card"><div class="card-h"><h2>${t('pay.history')}</h2></div>${table([
      { label: t('client'), cell: p => who(client(p.clientId)) },
      { label: t('invoice'), cell: p => `<button data-action="inv-open" data-id="${p.invoiceId}" style="color:var(--blue)">${esc(inv(p.invoiceId)?.number)}</button>` },
      { label: t('date'), cell: p => `<span class="num">${fdate(p.date)}</span>` },
      { label: t('pay.method'), cell: p => `<span class="tag">${t('pay.' + p.method)}</span>` },
      { label: t('pay.amount'), cls: 'end', cell: p => `<b>${money(p.amount)}</b>` }], rows)}${all.length > rows.length ? `<div class="more-row"><button class="btn sm" data-action="pay-more">${t('showMore', { n: all.length - rows.length })}</button></div>` : ''}</section>
    <section class="card" style="align-self:start"><div class="card-h"><h2>${t('pay.deposits')}</h2>${badge(held.length, 'amber')}</div><div class="card-b">${held.map(r => `<button class="list-row" data-action="res-open" data-id="${r.id}"><span><b style="font-weight:500">${esc(client(r.clientId)?.name)}</b><br><span class="muted small">${esc(carName(car(r.carId)))} · ${t('pay.' + r.deposit.method)} · ${t('pay.backOn', { d: fshort(r.end) })}</span></span>${money(r.deposit.amount)}</button>`).join('') || `<p class="muted">${t('none')}</p>`}</div></section></div>`;
  },
};
on('pay-more', () => { S3.payLimit += 60; refresh(); });

/* ================= settings ================= */
export const settings = {
  render() {
    const s = db.settings;
    return `<div class="page-head"><div><h1>${t('nav.settings')}</h1><p>${t('set.sub')}</p></div></div>
    <div class="grid g-main"><form class="card" data-submit="set-save" novalidate><div class="card-h"><h2>${t('set.agency')}</h2></div><div class="card-b">${fields([
      { name: 'name', label: t('set.name'), required: true }, { name: 'legal', label: t('set.legal') }, { name: 'address', label: t('set.address'), span: true }, { name: 'phone', label: t('cl.phone') }, { name: 'email', label: 'Email' },
      { type: 'section', label: t('set.legalIds') }, { name: 'ice', label: 'ICE' }, { name: 'rc', label: 'RC' }, { name: 'idf', label: 'IF' }, { name: 'patente', label: 'Patente' },
      { type: 'section', label: t('set.rules') }, { name: 'tva', label: 'TVA (%)', type: 'number' }, { name: 'deposit', label: t('set.deposit'), type: 'number' }, { name: 'kmDay', label: t('set.kmDay'), type: 'number' },
      { type: 'section', label: t('set.extras') },
      ...s.extras.map(x => ({ name: 'x_' + x.id, label: `${L(x)} (DH${x.per === 'day' ? t('perDay') : ''})`, type: 'number', value: x.price })),
    ], s)}<div style="margin-top:16px;display:flex;justify-content:flex-end"><button class="btn primary">${t('save')}</button></div></div></form>
    <div class="grid" style="align-content:start"><section class="card"><div class="card-h"><h2>${t('set.log')}</h2></div><div class="card-b">${db.log.slice(0, 12).map(l => `<div class="list-row"><span>${t(l.k)} <span class="muted">${esc(l.d)}</span></span><span class="muted small num">${new Date(l.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div>`).join('')}</div></section>
    <section class="card"><div class="card-h"><h2>${t('set.demo')}</h2></div><div class="card-b"><p class="muted" style="margin-top:0">${t('set.demoText')}</p><button class="btn danger" data-action="demo-reset">${t('set.reset')}</button></div></section></div></div>`;
  },
};
onSubmit('set-save', (v, f) => { if (!valid(f)) return; const s = db.settings; for (const k of ['name', 'legal', 'address', 'phone', 'email', 'ice', 'rc', 'idf', 'patente', 'tva', 'deposit', 'kmDay']) s[k] = v[k]; s.extras.forEach(x => { x.price = v['x_' + x.id]; }); log('log.settings'); save(); refresh(); toast(t('saved')); });
on('demo-reset', () => confirmBox(t('set.resetAsk'), t('set.reset'), () => { reset(); refresh(); toast(t('set.resetDone')); }, true));

// Invoices, payments & deposits, settings.
import { db, save, log, reset, uid, importDb, me, can, MODULES, RIGHTS, ROLES, todayISO, addDays, car, client, inv, carName, resTotal, createInvoice, addPayment, invTotals } from './store.js';
import { waLink, waBtn, logoImg, applyTheme, setLang, reshell, initials, lang, t, L, esc, money, money2, num, fdate, fshort, icon, plate, badge, invBadge, who, table, on, onSubmit, refresh, openModal, closeModal, confirmBox, toast, fields, valid, saveBar } from './ui.js';
import { METHODS } from './views-ops.js';

export const S3 = { invTab: 'all', invQ: '', invLimit: 40, payLimit: 40, setTab: 'agency' };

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
  const wa = k.phone ? waLink(k, 'invoice', { invoice: i.number, total: num(tt.ttc), balance: num(tt.balance), due: D(i.due) }) : '';
  openModal({ size: 'lg', title: `${t('invoice')} ${esc(i.number)}`, sub: invBadge(tt.status),
    foot: `${tt.balance > 0.5 && wa && me ? waBtn(wa, t('inv.remind')) : ''}<button class="btn" data-action="print">${icon('print')}${t('print')}</button>${tt.balance > 0.5 && can('r.pay') ? `<button class="btn primary" data-action="pay-new" data-id="${i.id}">${icon('wallet')}${t('pay.collect')}</button>` : ''}`,
    body: `<div class="doc" dir="ltr"><div class="doc-head"><div>${logoImg()}<h2>${esc(s.name)}</h2><p>${esc(s.address)}</p><p>${esc(s.phone)} · ${esc(s.email)}</p></div><div style="text-align:right"><h3>Facture</h3><p><b>${esc(i.number)}</b></p><p>Date : ${D(i.date)}</p><p>Échéance : ${D(i.due)}</p></div></div>
    <div class="doc-parties"><div class="doc-box"><h4>Facturé à</h4><p><b>${esc(k.name)}</b></p>${k.type === 'company' ? `<p>ICE : ${esc(k.ice)}</p><p>RC : ${esc(k.rc)} · IF : ${esc(k.idf)}</p>` : `<p>CIN / Passeport : ${esc(k.cin)}</p>`}<p>${esc(k.city)} · ${esc(k.phone)}</p></div>
      <div class="doc-box"><h4>Émetteur</h4><p><b>${esc(s.legal)}</b></p><p>ICE : ${esc(s.ice)}</p><p>RC : ${esc(s.rc)} · IF : ${esc(s.idf)}</p><p>Patente : ${esc(s.patente)}</p></div></div>
    <table><thead><tr><th>Désignation</th><th class="end">Qté</th><th class="end">P.U. HT</th><th class="end">Total HT</th></tr></thead><tbody>${i.lines.map(l => `<tr><td>${esc(l.label)}</td><td class="end">${l.qty}</td><td class="end">${money2(l.unit / (1 + i.tva / 100))}</td><td class="end">${money2(l.qty * l.unit / (1 + i.tva / 100))}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot"><div><span>Total HT</span><span>${money2(tt.ht)}</span></div><div><span>TVA ${i.tva} %</span><span>${money2(tt.tva)}</span></div><div class="big"><span>Total TTC</span><span>${money2(tt.ttc)}</span></div><div><span>Déjà réglé</span><span>${money2(tt.paid)}</span></div><div><b>Reste à payer</b><b>${money2(tt.balance)}</b></div></div>
    ${pays.length ? `<table><thead><tr><th>Règlement</th><th>Mode</th><th class="end">Montant</th></tr></thead><tbody>${pays.map(p => `<tr><td>${D(p.date)}</td><td>${{ cash: 'Espèces', card: 'Carte bancaire', cheque: 'Chèque', transfer: 'Virement' }[p.method]}${p.note ? ' — ' + esc(p.note) : ''}</td><td class="end">${money2(p.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
    <p class="doc-legal" style="text-align:center">${esc(s.legal)} — ${esc(s.address)} — ICE ${esc(s.ice)} — RC ${esc(s.rc)} — IF ${esc(s.idf)} — Patente ${esc(s.patente)}${s.footer ? '<br>' + esc(s.footer) : ''}</p></div>` });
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

/* ================= settings: everything the agency can personalize ================= */
const TABS = [['agency', 'building'], ['look', 'grid'], ['pricing', 'wallet'], ['docs', 'file'], ['wa', 'wa'], ['team', 'users'], ['portals', 'globe'], ['data', 'gear']];
const link = h => location.origin + location.pathname + '#' + h;
const COLORS = ['#2546DB', '#0B8463', '#B4232A', '#C2410C', '#6B46C8', '#0E7490', '#111827'];
const WA_KEYS = ['confirm', 'pickup', 'back', 'invoice', 'thanks'];
const card = (title, body, sub = '') => `<section class="card"><div class="card-h"><h2>${title}</h2></div><div class="card-b">${sub ? `<p class="muted" style="margin:0 0 14px">${sub}</p>` : ''}${body}</div></section>`;
const saveRow = `<div style="margin-top:16px;display:flex;justify-content:flex-end"><button class="btn primary">${'{save}'}</button></div>`;
const PANES = {
  agency: s => `<form data-submit="set-agency" novalidate>${card(t('set.agency'), fields([
    { name: 'name', label: t('set.name'), required: true }, { name: 'legal', label: t('set.legal') }, { name: 'address', label: t('set.address'), span: true }, { name: 'phone', label: t('cl.phone') }, { name: 'email', label: 'Email' },
    { type: 'section', label: t('set.legalIds') }, { name: 'ice', label: 'ICE' }, { name: 'rc', label: 'RC' }, { name: 'idf', label: 'IF' }, { name: 'patente', label: 'Patente' }], s) + saveRow.replace('{save}', t('save')), t('set.sub'))}</form>`,
  look: s => card(t('set.logo'), `<div class="logo-box"><div class="logo-prev">${s.logo ? logoImg() : `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 19 9 7l3.5 6 2.5-3.5L21.5 19"/></svg>`}</div>
      <div><label class="btn">${icon('upload')}${t('set.logoPick')}<input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label> ${s.logo ? `<button class="btn ghost danger" data-action="logo-del">${t('delete')}</button>` : ''}<p class="muted small" style="margin:8px 0 0">${t('set.logoHint')}</p></div></div>`)
    + `<div style="height:16px"></div>` + card(t('set.color'), `<div class="swatches">${COLORS.map(c => `<button style="background:${c}" class="${s.color.toLowerCase() === c.toLowerCase() ? 'on' : ''}" data-action="set-color" data-c="${c}" aria-label="${c}"></button>`).join('')}<input type="color" id="color-pick" value="${esc(s.color)}" aria-label="${t('set.colorOwn')}"></div>`, t('set.colorHint'))
    + `<div style="height:16px"></div>` + card(t('set.lang'), `<div class="tabs" style="display:inline-flex"><button class="${s.lang === 'fr' ? 'on' : ''}" data-action="set-lang" data-l="fr">${t('lang.fr')}</button><button class="${s.lang === 'ar' ? 'on' : ''}" data-action="set-lang" data-l="ar">${t('lang.ar')}</button></div>`, t('set.langHint')),
  pricing: s => `<form data-submit="set-pricing" novalidate>${card(t('set.rules'), fields([{ name: 'tva', label: 'TVA (%)', type: 'number' }, { name: 'deposit', label: t('set.deposit'), type: 'number' }, { name: 'kmDay', label: t('set.kmDay'), type: 'number' }], s))}<div style="height:16px"></div>
    ${card(t('set.extras'), `<div class="rows">${s.extras.map(x => `<div class="x-row"><input name="xfr_${x.id}" value="${esc(x.fr)}" placeholder="${t('set.xFr')}" aria-label="${t('set.xFr')}"><input name="xar_${x.id}" value="${esc(x.ar || '')}" placeholder="${t('set.xAr')}" aria-label="${t('set.xAr')}" dir="rtl"><input name="xp_${x.id}" type="number" min="0" value="${x.price}" aria-label="${t('pay.amount')}"><select name="xper_${x.id}" aria-label="${t('set.xPer')}"><option value="day" ${x.per === 'day' ? 'selected' : ''}>${t('set.perDay')}</option><option value="once" ${x.per !== 'day' ? 'selected' : ''}>${t('set.perOnce')}</option></select><button type="button" class="icon-btn" data-action="extra-del" data-id="${x.id}" aria-label="${t('delete')}">${icon('trash')}</button></div>`).join('')}</div>
      <button type="button" class="btn sm" style="margin-top:10px" data-action="extra-add">${icon('plus')}${t('set.xAdd')}</button>`, t('set.extrasHint'))}<div style="height:16px"></div>
    ${card(t('set.pickups'), `<textarea class="inp" name="pickups" rows="4" aria-label="${t('set.pickups')}">${esc(s.pickups.join('\n'))}</textarea>` + saveRow.replace('{save}', t('save')), t('set.perLine'))}</form>`,
  docs: s => `<form data-submit="set-docs" novalidate>${card(t('set.numbering'), fields([{ name: 'pres', label: t('nav.reservations'), value: s.prefix.res, required: true }, { name: 'pctr', label: t('nav.contracts'), value: s.prefix.ctr, required: true }, { name: 'pinv', label: t('nav.invoices'), value: s.prefix.inv, required: true }]), t('set.numberingHint', { ex: `${s.prefix.inv}-${todayISO().slice(0, 4)}-0001` }))}<div style="height:16px"></div>
    ${card(t('set.terms'), `<textarea class="inp" name="terms" rows="8" aria-label="${t('set.terms')}">${esc(s.terms.join('\n'))}</textarea><p class="muted small" style="margin:8px 0 14px">${t('set.termsHint')}</p><label class="field"><span>${t('set.footer')}</span><input name="footer" value="${esc(s.footer)}"></label>` + saveRow.replace('{save}', t('save')), t('set.perLine'))}</form>`,
  wa: s => `<form data-submit="set-wa" novalidate>${card(t('wa.templates'), `<div class="vars" style="margin-bottom:14px">${['client', 'agency', 'ref', 'car', 'start', 'end', 'pickup', 'total', 'invoice', 'balance', 'due'].map(v => `<code>{${v}}</code>`).join('')}</div><div class="rows" style="gap:12px">${WA_KEYS.map(k => `<div class="tpl"><h3>${t('wa.' + k)}</h3><label><span>${t('lang.fr')}</span><textarea class="inp" name="fr_${k}" dir="ltr">${esc(s.wa[k].fr)}</textarea></label><label><span>${t('lang.ar')}</span><textarea class="inp" name="ar_${k}" dir="rtl">${esc(s.wa[k].ar)}</textarea></label></div>`).join('')}</div>` + saveRow.replace('{save}', t('save')), t('wa.tplHint'))}</form>`,
  team: s => card(t('team.users'), `${db.users.map(u => `<div class="list-row"><span class="who"><span class="avatar">${esc(initials(u.name))}</span><span><b>${esc(u.name)}${u.id === me?.id ? ` <span class="tag">${t('team.you')}</span>` : ''}</b><small>${t('role.' + u.role)}${u.active ? '' : ' · ' + t('team.off')}</small></span></span><button class="btn sm" data-action="user-edit" data-id="${u.id}">${t('edit')}</button></div>`).join('')}<button class="btn sm" style="margin-top:10px" data-action="user-edit">${icon('plus')}${t('team.add')}</button>`, t('team.usersHint'))
    + `<div style="height:16px"></div><form data-submit="set-perms" novalidate>${card(t('team.perms'), `<div class="table-wrap"><table class="perm"><thead><tr><th></th>${ROLES.map(r => `<th>${t('role.' + r)}</th>`).join('')}</tr></thead><tbody>
      <tr class="grp"><td colspan="5">${t('team.modules')}</td></tr>${MODULES.map(m => permRow(m, t('nav.' + NAVKEY[m]))).join('')}<tr class="grp"><td colspan="5">${t('team.rights')}</td></tr>${RIGHTS.map(r => permRow(r, t('perm.' + r))).join('')}</tbody></table></div>` + saveRow.replace('{save}', t('save')), t('team.permsHint'))}</form>`,
  portals: s => card(t('portal.b2c'), `<div class="link-row"><code>${esc(link('portail'))}</code><button class="btn sm" data-action="copy" data-v="${esc(link('portail'))}">${t('copy')}</button><a class="btn sm primary" href="#portail">${t('open')}</a></div>`, t('portal.b2cHint'))
    + `<div style="height:16px"></div>` + card(t('portal.b2b'), `<div class="link-row"><code>${esc(link('espace-pro'))}</code><button class="btn sm" data-action="copy" data-v="${esc(link('espace-pro'))}">${t('copy')}</button><a class="btn sm primary" href="#espace-pro">${t('open')}</a></div>
      <div style="margin-top:14px">${db.clients.filter(c => c.type === 'company').map(c => `<div class="list-row"><span>${esc(c.name)}</span><span class="muted">${t('portal.code')} <b class="num" style="color:var(--ink)">${esc(c.portalCode || '—')}</b></span></div>`).join('')}</div>`, t('portal.b2bHint')),
  data: s => card(t('set.log'), db.log.slice(0, 15).map(l => `<div class="list-row"><span>${t(l.k)} <span class="muted">${esc(l.d)}</span></span><span class="muted small num">${esc(l.u || '')} · ${new Date(l.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div>`).join(''))
    + `<div style="height:16px"></div>` + card(t('set.backup'), `<div class="wa-row"><button class="btn" data-action="db-export">${icon('down')}${t('set.export')}</button><label class="btn">${icon('upload')}${t('set.import')}<input type="file" id="db-file" accept="application/json,.json" hidden></label></div>`, t('set.backupHint'))
    + `<div style="height:16px"></div>` + card(t('set.demo'), `<button class="btn danger" data-action="demo-reset">${t('set.reset')}</button>`, t('set.demoText')),
};
const NAVKEY = { tableau: 'dashboard', planning: 'planning', reservations: 'reservations', contrats: 'contracts', flotte: 'fleet', clients: 'clients', entretien: 'maintenance', amendes: 'fines', factures: 'invoices', paiements: 'payments', parametres: 'settings' };
const permRow = (p, label) => `<tr><td>${esc(label)}</td>${ROLES.map(r => `<td><input type="checkbox" name="p|${r}|${p}" aria-label="${esc(label)} — ${t('role.' + r)}" ${r === 'owner' ? 'checked disabled' : (db.settings.perms[r] || []).includes(p) ? 'checked' : ''}></td>`).join('')}</tr>`;
export const settings = {
  render() {
    return `<div class="page-head"><div><h1>${t('nav.settings')}</h1><p>${t('set.intro')}</p></div></div>
    <div class="set-grid"><div class="set-nav" role="tablist">${TABS.map(([k, ic]) => `<button class="${S3.setTab === k ? 'on' : ''}" data-action="tab" data-key="setTab" data-val="${k}">${icon(ic)}${t('set.tab.' + k)}</button>`).join('')}</div><div>${PANES[S3.setTab](db.settings)}</div></div>`;
  },
};
const done = (k = 'log.settings') => { log(k); save(); reshell(); toast(t('saved')); };
onSubmit('set-agency', (v, f) => { if (!valid(f)) return; Object.assign(db.settings, v); done(); });
on('set-color', d => { db.settings.color = d.c; applyTheme(); done(); });
on('set-lang', d => { db.settings.lang = d.l; setLang(d.l); done(); });
on('logo-del', () => { db.settings.logo = ''; done(); });
document.addEventListener('change', e => {
  if (e.target.id === 'color-pick') { db.settings.color = e.target.value; applyTheme(); done(); }
  if (e.target.id === 'logo-file' && e.target.files[0]) {
    const img = new Image(), url = URL.createObjectURL(e.target.files[0]);
    img.onload = () => { const k = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); db.settings.logo = c.toDataURL('image/png'); URL.revokeObjectURL(url); done(); };
    img.onerror = () => toast(t('set.logoFail')); img.src = url;
  }
  if (e.target.id === 'db-file' && e.target.files[0]) e.target.files[0].text().then(x => { let ok = false; try { ok = importDb(JSON.parse(x)); } catch (err) {} if (ok) { applyTheme(); reshell(); toast(t('set.imported')); } else toast(t('set.importFail')); });
});
function readExtras(f) { db.settings.extras.forEach(x => { const g = n => f.elements[`${n}_${x.id}`]; if (!g('xfr')) return; x.fr = g('xfr').value.trim() || x.fr; x.ar = g('xar').value.trim(); x.price = +g('xp').value || 0; x.per = g('xper').value; }); }
onSubmit('set-pricing', (v, f) => { const s = db.settings; s.tva = v.tva; s.deposit = v.deposit; s.kmDay = v.kmDay; readExtras(f); s.pickups = v.pickups.split('\n').map(x => x.trim()).filter(Boolean); done(); });
on('extra-add', (d, el) => { readExtras(el.closest('form')); db.settings.extras.push({ id: uid(), fr: lang === 'ar' ? 'خدمة جديدة' : 'Nouvelle option', ar: 'خدمة جديدة', price: 0, per: 'day' }); save(); refresh(); });
on('extra-del', (d, el) => { readExtras(el.closest('form')); db.settings.extras = db.settings.extras.filter(x => x.id !== d.id); save(); refresh(); });
onSubmit('set-docs', (v, f) => { if (!valid(f)) return; const s = db.settings, cl = x => x.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'DOC'; s.prefix = { res: cl(v.pres), ctr: cl(v.pctr), inv: cl(v.pinv) }; s.terms = v.terms.split('\n').map(x => x.trim()).filter(Boolean); s.footer = v.footer; done(); });
onSubmit('set-wa', v => { WA_KEYS.forEach(k => { db.settings.wa[k] = { fr: v['fr_' + k], ar: v['ar_' + k] }; }); done(); });
onSubmit('set-perms', v => { ROLES.filter(r => r !== 'owner').forEach(r => { db.settings.perms[r] = [...MODULES, ...RIGHTS].filter(p => v[`p|${r}|${p}`]); }); done('log.perms'); });
on('user-edit', d => { const u = db.users.find(x => x.id === d.id);
  openModal({ title: u ? t('team.edit') : t('team.add'), form: 'user-save', foot: saveBar(), body: `<input type="hidden" name="id" value="${u?.id || ''}">` + fields([
    { name: 'name', label: t('team.name'), required: true, span: true }, { name: 'role', label: t('team.role'), type: 'select', options: ROLES.map(r => [r, t('role.' + r)]) },
    { name: 'pin', label: t('team.pin'), required: true, attrs: 'inputmode="numeric" maxlength="4" autocomplete="off"' }, { name: 'active', label: t('team.active'), type: 'checkbox', span: true }], u || { role: 'agent', active: true, pin: '' }) }); });
onSubmit('user-save', (v, f) => {
  if (!valid(f)) return; if (!/^\d{4}$/.test(v.pin)) return toast(t('team.pinErr'));
  const others = db.users.filter(u => u.id !== v.id && u.role === 'owner' && u.active).length;
  if (!others && (v.role !== 'owner' || !v.active)) return toast(t('team.ownerErr'));
  const u = db.users.find(x => x.id === v.id);
  if (u) Object.assign(u, { name: v.name, role: v.role, pin: v.pin, active: v.active }); else db.users.push({ id: uid(), name: v.name, role: v.role, pin: v.pin, active: v.active });
  closeModal(); done('log.user');
});
on('copy', d => { navigator.clipboard?.writeText(d.v).then(() => toast(t('copied')), () => toast(d.v)); });
on('db-export', () => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })); a.download = `atlas-car-sauvegarde-${todayISO()}.json`; a.click(); toast(t('set.exported')); } catch (e) { toast(t('inv.exportFail')); } });
on('demo-reset', () => confirmBox(t('set.resetAsk'), t('set.reset'), () => { reset(); applyTheme(); reshell(); toast(t('set.resetDone')); }, true));

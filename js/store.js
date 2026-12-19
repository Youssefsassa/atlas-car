// Data layer. Everything lives in one object saved in the browser (localStorage).
// Step two of the project replaces this file with calls to a real API + database.
const KEY = 'atlascar.v1';
export let db;

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayISO = () => iso(new Date());
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const uid = () => Math.random().toString(36).slice(2, 10);
const frDate = s => s.split('-').reverse().join('/');

/* ---------- lookups ---------- */
export const car = id => db.cars.find(x => x.id === id);
export const client = id => db.clients.find(x => x.id === id);
export const res = id => db.reservations.find(x => x.id === id);
export const inv = id => db.invoices.find(x => x.id === id);
export const carName = c => c ? `${c.brand} ${c.model}` : '—';
export const plateText = c => `${c.plate.n}\u200E-${c.plate.l}\u200E-${c.plate.r}`;

/* ---------- persistence ---------- */
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { db = JSON.parse(raw); if (db?.v === 1) { migrate(); restoreUser(); return; } } } catch (e) {}
  seed(); restoreUser();
}
export function importDb(o) { if (o?.v !== 1 || !Array.isArray(o.cars)) return false; db = o; migrate(); save(); return true; }

/* ---------- personalization defaults (added to older saved data too) ---------- */
export const MODULES = ['tableau', 'planning', 'reservations', 'contrats', 'flotte', 'clients', 'entretien', 'amendes', 'factures', 'paiements', 'parametres'];
export const RIGHTS = ['r.pay', 'r.discount', 'r.fleet', 'r.finance', 'r.delete'];
export const ROLES = ['owner', 'manager', 'agent', 'accountant'];
const DEFAULTS = () => ({
  color: '#2546DB', logo: '', lang: 'fr', footer: '', prefix: { res: 'RES', inv: 'FAC', ctr: 'CTR' },
  pickups: ['Agence', 'Aéroport Mohammed V', 'Gare Casa-Voyageurs', 'Hôtel ou domicile du client'],
  terms: ["Le véhicule est conduit uniquement par le(s) conducteur(s) désigné(s), titulaire(s) d'un permis valide.", "Kilométrage inclus : {km} km par jour. Le véhicule est rendu avec le même niveau de carburant qu'au départ.", 'Les amendes et infractions commises pendant la location sont à la charge du locataire.', 'Tout retard de restitution est facturé au tarif journalier. La caution est restituée après contrôle du véhicule.', "En cas d'accident, le locataire prévient l'agence immédiatement et établit un constat amiable."],
  wa: {
    confirm: { fr: 'Bonjour {client}, votre réservation {ref} chez {agency} est confirmée : {car}, du {start} au {end}. Total : {total} DH. Merci de prévoir votre CIN ou passeport et votre permis de conduire.', ar: 'مرحباً {client}، تم تأكيد حجزكم {ref} لدى {agency}: {car} من {start} إلى {end}. المجموع: {total} درهم. المرجو إحضار البطاقة الوطنية أو جواز السفر ورخصة السياقة.' },
    pickup: { fr: 'Bonjour {client}, votre {car} vous attend le {start} ({pickup}). Réservation {ref}. À bientôt, {agency}.', ar: 'مرحباً {client}، سيارتكم {car} في انتظاركم يوم {start} ({pickup}). الحجز {ref}. إلى اللقاء، {agency}.' },
    back: { fr: 'Bonjour {client}, petit rappel : le retour de votre {car} est prévu le {end}. Pour prolonger la location, répondez à ce message. {agency}', ar: 'مرحباً {client}، تذكير: إرجاع السيارة {car} مبرمج يوم {end}. لتمديد الكراء، المرجو الرد على هذه الرسالة. {agency}' },
    invoice: { fr: "Bonjour {client}, la facture {invoice} de {agency} d'un montant de {total} DH présente un solde de {balance} DH, à régler avant le {due}. Merci.", ar: 'مرحباً {client}، الفاتورة {invoice} من {agency} بمبلغ {total} درهم، الباقي {balance} درهم، المرجو الأداء قبل {due}. شكراً.' },
    thanks: { fr: 'Merci {client} pour votre confiance ! Toute l’équipe {agency} espère vous revoir bientôt.', ar: 'شكراً {client} على ثقتكم! فريق {agency} يتمنى رؤيتكم قريباً.' },
  },
  perms: {
    manager: [...MODULES.filter(m => m !== 'parametres'), ...RIGHTS],
    agent: ['tableau', 'planning', 'reservations', 'contrats', 'flotte', 'clients', 'amendes', 'r.pay'],
    accountant: ['tableau', 'contrats', 'clients', 'entretien', 'factures', 'paiements', 'r.pay', 'r.finance'],
  },
});
function migrate() {
  const d = DEFAULTS();
  for (const k in d) if (db.settings[k] === undefined) db.settings[k] = d[k];
  if (!db.users) db.users = [
    { id: 'u1', name: 'Amine Berrada', role: 'owner', pin: '0000', active: true }, { id: 'u2', name: 'Sara Lahlou', role: 'manager', pin: '0000', active: true },
    { id: 'u3', name: 'Hamid Ouali', role: 'agent', pin: '0000', active: true }, { id: 'u4', name: 'Khadija Amrani', role: 'accountant', pin: '0000', active: true }];
  db.clients.forEach(c => { if (c.type === 'company' && !c.portalCode) c.portalCode = '1234'; });
}

/* ---------- signed-in user and permissions ---------- */
export let me = null;
function restoreUser() { try { me = db.users.find(u => u.id === localStorage.getItem('atlascar.user') && u.active) || null; } catch (e) {} }
export function signIn(id) { me = db.users.find(u => u.id === id) || null; try { localStorage.setItem('atlascar.user', id); } catch (e) {} log('log.signIn'); save(); }
export function signOut() { me = null; try { localStorage.removeItem('atlascar.user'); } catch (e) {} }
export const can = p => !!me && (me.role === 'owner' || (db.settings.perms[me.role] || []).includes(p));
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
export function reset() { seed(); }
export function log(k, d = '') { db.log.unshift({ at: new Date().toISOString(), k, d, u: me?.name || '' }); db.log.length = Math.min(db.log.length, 80); }

export function ref(seq, prefix, date) {
  db.seq[seq] = (db.seq[seq] || 0) + 1;
  return `${db.settings.prefix?.[seq] || prefix}-${date.slice(0, 4)}-${String(db.seq[seq]).padStart(4, '0')}`;
}

/* ---------- reservations ---------- */
export const resDays = r => Math.max(1, diffDays(r.start, r.end));
export const resExtras = r => (r.extras || []).reduce((s, x) => s + (x.per === 'day' ? x.price * resDays(r) : x.price), 0);
export const resFees = r => (r.fees || []).reduce((s, f) => s + f.amount, 0);
export const resTotal = r => Math.max(0, resDays(r) * r.rate + resExtras(r) - (r.discount || 0)) + resFees(r);
export const isLate = r => r.status === 'active' && r.end < todayISO();

export function isAvailable(carId, start, end, exceptId) {
  return !db.reservations.some(r => r.carId === carId && r.id !== exceptId && r.status !== 'cancelled' && r.status !== 'done'
    && r.start < end && start < r.end)
    && !db.reservations.some(r => r.carId === carId && r.id !== exceptId && r.status === 'done' && r.start < end && start < r.end);
}
export function carStatus(c) {
  if (c.state === 'maintenance') return 'maintenance';
  if (c.state === 'off') return 'off';
  const T = todayISO();
  if (db.reservations.some(r => r.carId === c.id && r.status === 'active')) return 'rented';
  if (db.reservations.some(r => r.carId === c.id && r.status === 'confirmed' && r.start <= addDays(T, 1) && r.end > T)) return 'reserved';
  return 'available';
}
export function createReservation(data) {
  const r = { id: uid(), ref: ref('res', 'RES', data.start), status: 'confirmed', extras: [], fees: [], discount: 0, created: todayISO(), ...data };
  db.reservations.push(r);
  return r;
}
export function resLines(r) {
  const c = car(r.carId), d = resDays(r);
  const lines = [{ label: `Location ${carName(c)} (${plateText(c)}) du ${frDate(r.start)} au ${frDate(r.end)}`, qty: d, unit: r.rate }];
  (r.extras || []).forEach(x => lines.push({ label: x.fr, qty: x.per === 'day' ? d : 1, unit: x.price }));
  (r.fees || []).forEach(f => lines.push({ label: f.label, qty: 1, unit: f.amount }));
  if (r.discount) lines.push({ label: 'Remise commerciale', qty: 1, unit: -r.discount });
  return lines;
}

/* ---------- invoices & payments ---------- */
export function createInvoice({ clientId, lines, date = todayISO(), due, resIds = [], note = '' }) {
  const c = client(clientId);
  const i = { id: uid(), number: ref('inv', 'FAC', date), clientId, date, due: due || addDays(date, c?.terms || 0), lines, tva: db.settings.tva, resIds, note };
  db.invoices.push(i);
  resIds.forEach(id => { const r = res(id); if (r) r.invoiceId = i.id; });
  return i;
}
export function addPayment({ invoiceId, amount, method, date = todayISO(), note = '' }) {
  const i = inv(invoiceId);
  const p = { id: uid(), invoiceId, clientId: i.clientId, amount, method, date, note };
  db.payments.push(p);
  return p;
}
export function invTotals(i) {
  const ttc = i.lines.reduce((s, l) => s + l.qty * l.unit, 0);
  const ht = ttc / (1 + i.tva / 100);
  const paid = db.payments.filter(p => p.invoiceId === i.id).reduce((s, p) => s + p.amount, 0);
  const balance = Math.max(0, ttc - paid);
  let status = balance < 0.5 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
  if (status !== 'paid' && i.due < todayISO()) status = 'overdue';
  return { ttc, ht, tva: ttc - ht, paid, balance, status };
}
export const clientBalance = id => db.invoices.filter(i => i.clientId === id).reduce((s, i) => s + invTotals(i).balance, 0);
export const uninvoiced = id => db.reservations.filter(r => r.clientId === id && !r.invoiceId && (r.status === 'done' || r.status === 'active'));
export const fineMatch = (carId, date) => db.reservations.find(r => r.carId === carId && r.status !== 'cancelled' && r.start <= date && date <= r.end && r.status !== 'confirmed' && r.status !== 'pending');

/* ---------- alerts ---------- */
export function alerts() {
  const T = todayISO(), out = [];
  db.reservations.filter(isLate).forEach(r => out.push({ lvl: 'red', k: 'al.late', id: r.id, kind: 'res', d: -diffDays(T, r.end), who: `${carName(car(r.carId))} · ${client(r.clientId)?.name}` }));
  db.cars.forEach(c => {
    for (const doc of ['assurance', 'vignette', 'visite']) {
      const left = diffDays(T, c.docs[doc]);
      if (left <= 30) out.push({ lvl: left < 0 ? 'red' : 'amber', k: left < 0 ? 'al.docExpired' : 'al.docSoon', doc, id: c.id, kind: 'car', d: Math.abs(left), who: `${carName(c)} · ${plateText(c)}` });
    }
    if (c.nextServiceKm - c.km <= 1000) out.push({ lvl: c.km >= c.nextServiceKm ? 'red' : 'amber', k: 'al.service', id: c.id, kind: 'car', d: Math.max(0, c.nextServiceKm - c.km), who: `${carName(c)} · ${plateText(c)}` });
  });
  db.invoices.forEach(i => { const t = invTotals(i); if (t.status === 'overdue') out.push({ lvl: 'red', k: 'al.overdue', id: i.id, kind: 'inv', d: diffDays(i.due, T), amount: t.balance, who: `${i.number} · ${client(i.clientId)?.name}` }); });
  return out.sort((a, b) => (a.lvl === 'red' ? 0 : 1) - (b.lvl === 'red' ? 0 : 1));
}

/* ---------- demo data ---------- */
function seed() {
  const T = todayISO(), D = n => addDays(T, n);
  let s = 20261219; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  db = {
    v: 1, seq: {}, log: [],
    settings: {
      name: 'Atlas Car', legal: 'Atlas Car SARL', address: '27, boulevard Zerktouni, Casablanca', phone: '+212 522 00 00 00', email: 'contact@atlascar.example',
      ice: '002345678000051', rc: 'Casablanca 451207', idf: '40123456', patente: '35791246', tva: 20, deposit: 5000, kmDay: 250,
      extras: [
        { id: 'cdw', fr: 'Assurance tous risques', ar: 'تأمين شامل', price: 80, per: 'day' },
        { id: 'driver', fr: 'Conducteur additionnel', ar: 'سائق إضافي', price: 50, per: 'day' },
        { id: 'gps', fr: 'GPS', ar: 'جهاز GPS', price: 30, per: 'day' },
        { id: 'seat', fr: 'Siège bébé', ar: 'كرسي أطفال', price: 30, per: 'day' },
        { id: 'airport', fr: 'Livraison aéroport', ar: 'التسليم في المطار', price: 150, per: 'once' },
      ],
    },
    cars: [], clients: [], reservations: [], invoices: [], payments: [], maintenance: [], fines: [],
  };
  migrate();
  const C = (brand, model, year, cat, fuel, gear, seats, color, plate, km, rate, price, monthly, docs, x = {}) => db.cars.push({
    id: uid(), brand, model, year, cat, fuel, gear, seats, color, plate: { n: plate[0], l: plate[1], r: plate[2] }, km, rate, price, monthly,
    docs: { assurance: D(docs[0]), vignette: D(docs[1]), visite: D(docs[2]) }, nextServiceKm: km + (x.svc ?? 4200), state: x.state || 'ok', vin: 'VF1' + String(ri(1e13, 9e13)),
  });
  C('Dacia', 'Logan', 2023, 'eco', 'diesel', 'manual', 5, '#E7E9EE', ['48213', 'أ', '6'], 61240, 300, 165000, 3100, [210, 44, 300]);
  C('Dacia', 'Sandero Stepway', 2024, 'eco', 'essence', 'manual', 5, '#C2562B', ['51877', 'أ', '6'], 28410, 350, 178000, 3400, [140, 44, 520]);
  C('Renault', 'Clio 5', 2023, 'city', 'diesel', 'manual', 5, '#2C4F9E', ['39021', 'ب', '6'], 52380, 350, 215000, 3900, [95, 44, 260]);
  C('Peugeot', '208', 2024, 'city', 'essence', 'auto', 5, '#F2C230', ['60114', 'ب', '6'], 19800, 400, 235000, 4300, [250, 44, 600]);
  C('Hyundai', 'i10', 2022, 'city', 'essence', 'auto', 4, '#B9C0CC', ['27745', 'د', '6'], 74900, 280, 140000, 0, [9, 44, 120], { svc: 600 });
  C('Dacia', 'Duster', 2024, 'suv', 'diesel', 'manual', 5, '#59635B', ['55302', 'ه', '6'], 33150, 500, 260000, 4800, [180, 44, 560]);
  C('Hyundai', 'Tucson', 2023, 'suv', 'diesel', 'auto', 5, '#1E2A3F', ['44190', 'ه', '6'], 47620, 800, 390000, 7200, [120, 44, 330]);
  C('Volkswagen', 'T-Roc', 2024, 'suv', 'essence', 'auto', 5, '#7A1F2B', ['58466', 'و', '6'], 22310, 750, 370000, 6900, [300, 44, 21]);
  C('Renault', 'Express', 2022, 'van', 'diesel', 'manual', 2, '#F4F5F7', ['31659', 'د', '6'], 88700, 400, 185000, 0, [60, 44, 90]);
  C('Mercedes', 'Classe C', 2023, 'premium', 'diesel', 'auto', 5, '#0E1116', ['47001', 'و', '6'], 39880, 1400, 640000, 11800, [200, 44, 400]);
  C('Range Rover', 'Evoque', 2022, 'premium', 'diesel', 'auto', 5, '#3A3F47', ['36520', 'ط', '6'], 66430, 1800, 780000, 13500, [75, -5, 150], { state: 'maintenance' });
  C('Fiat', '500', 2023, 'city', 'essence', 'manual', 4, '#9AD0C2', ['42938', 'ب', '6'], 41200, 320, 175000, 3200, [160, 44, 280]);
  C('Toyota', 'Yaris Hybride', 2024, 'city', 'hybrid', 'auto', 5, '#C9302C', ['59720', 'ط', '6'], 15640, 450, 255000, 4700, [320, 44, 640]);
  C('Kia', 'Sportage', 2024, 'suv', 'diesel', 'auto', 5, '#34495E', ['61385', 'ه', '6'], 26900, 850, 410000, 7600, [270, 44, 610]);

  const P = (name, phone, city, doc, x = {}) => db.clients.push({ id: uid(), type: 'person', name, phone, email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@mail.example', city, cin: doc, permis: String(ri(10, 99)) + '/' + ri(100000, 999999), permisExp: D(ri(200, 2500)), nat: 'MA', terms: 0, discount: 0, since: D(-ri(200, 900)), ...x });
  P('Yassine El Amrani', '+212 661 20 14 55', 'Casablanca', 'BK482916', { lang: 'ar' });
  P('Salma Bennani', '+212 662 78 30 12', 'Rabat', 'A731054');
  P('Karim Tazi', '+212 670 45 88 03', 'Casablanca', 'BE207743');
  P('Nadia Chraibi', '+212 663 11 92 47', 'Marrakech', 'E618320');
  P('Omar Idrissi', '+212 668 54 06 71', 'Fès', 'C905512', { lang: 'ar' });
  P('Sophie Laurent', '+33 6 12 40 55 18', 'Lyon', '19FR48213', { nat: 'FR', note: 'Touriste — passeport' });
  P('Mehdi Ouazzani', '+32 470 22 18 60', 'Bruxelles', 'BJ330871', { nat: 'MA', note: 'MRE — loue chaque été' });
  P('James Carter', '+44 7700 900 142', 'Manchester', '533210784', { nat: 'GB', note: 'Touriste — passeport' });
  P('Hicham Berrada', '+212 664 09 37 26', 'Casablanca', 'BH119405', { blacklist: true, note: 'Véhicule rendu accidenté, franchise impayée (2025).' });
  const B = (name, city, contact, phone, x) => db.clients.push({ id: uid(), type: 'company', name, city, contact, phone, email: 'compta@' + name.toLowerCase().replace(/[^a-z]+/g, '') + '.example', ice: '00' + ri(1000000, 9999999) + '0000' + ri(10, 99), rc: city + ' ' + ri(100000, 599999), idf: String(ri(10000000, 99999999)), since: D(-ri(300, 1200)), drivers: [], terms: 30, discount: 10, credit: 40000, monthly: true, ...x });
  B('Sahara Événements SARL', 'Marrakech', 'Leila Fassi', '+212 524 43 10 20', { drivers: ['Leila Fassi', 'Anas Kettani', 'Driss Lahlou'], credit: 30000 });
  B('Nord Bâtiment SA', 'Tanger', 'Rachid Alaoui', '+212 539 32 61 08', { drivers: ['Rachid Alaoui', 'Said Mansouri'], terms: 30, credit: 50000, discount: 12 });
  B('Maroc Télé-Services', 'Casablanca', 'Imane Sqalli', '+212 522 47 90 33', { drivers: ['Imane Sqalli', 'Youssef Naciri'], monthly: false, terms: 15, discount: 8 });
  B('Riad Dar Zitoun', 'Marrakech', 'Hamza Benjelloun', '+212 524 38 77 41', { monthly: false, terms: 15, discount: 5, note: 'Partenaire — envoie ses clients, commission 10 %.' });

  const cars = db.cars, cl = db.clients, methods = ['cash', 'cash', 'card', 'card', 'transfer', 'cheque'];
  const R = (ci, ki, a, b, x = {}) => {
    const c = cars[ci], k = cl[ki];
    const status = x.status || (b <= 0 ? 'done' : a < 0 ? 'active' : 'confirmed');
    const r = createReservation({ carId: c.id, clientId: k.id, start: D(a), end: D(b), rate: Math.round(c.rate * (1 - (k.discount || 0) / 100)), pickup: x.pickup || 'Agence', source: x.source || 'phone', driver: k.drivers?.[0] || k.name,
      deposit: { amount: k.type === 'company' ? 0 : (c.rate >= 1000 ? 10000 : 5000), method: 'cheque', state: status === 'active' ? 'held' : status === 'done' ? 'returned' : 'pending' }, ...x.data });
    r.status = status; r.created = D(a - ri(1, 9));
    if (status !== 'confirmed') { r.contract = ref('ctr', 'CTR', r.start); r.out = { km: c.km - (status === 'done' ? ri(900, 4000) : ri(100, 600)), fuel: 8 }; }
    if (status === 'done') r.in = { km: r.out.km + resDays(r) * ri(80, 220), fuel: ri(6, 8) };
    return r;
  };
  // hand-made situations around today
  const bill = (r, paidPart, m) => { const i = createInvoice({ clientId: r.clientId, lines: resLines(r), date: r.start, resIds: [r.id] }); const tt = invTotals(i).ttc; if (paidPart) addPayment({ invoiceId: i.id, amount: Math.round(tt * paidPart), method: m || methods[ri(0, 5)], date: r.start }); return i; };
  const x = db.settings.extras;
  bill(R(0, 0, -3, 2), 1, 'cash');
  R(1, 5, 0, 5, { source: 'web', pickup: 'Aéroport Mohammed V', data: { extras: [x[0], x[4]] } });
  bill(R(2, 3, -6, 0, { status: 'active' }), 0.5, 'card');
  bill(R(3, 6, -2, 6, { source: 'whatsapp' }), 1, 'transfer');
  R(4, 1, 2, 5, { source: 'whatsapp' });
  R(5, 9, -8, 12);
  R(6, 7, 0, 7, { source: 'web', pickup: 'Aéroport Mohammed V', data: { extras: [x[0], x[2], x[4]] } });
  bill(R(7, 2, -5, -1, { status: 'active' }), 0.4, 'cash');
  R(8, 10, -9, 20);
  R(9, 12, 1, 4, { source: 'partner' });
  R(10, 4, 6, 9);
  bill(R(11, 4, -4, 0, { status: 'active' }), 1, 'cash');
  R(12, 11, 3, 8);
  bill(R(13, 11, -1, 9), 0, null);
  R(12, 9, -9, -5); R(9, 9, -8, -3);
  createInvoice({ clientId: cl[10].id, lines: resLines(R(6, 10, -52, -42)), date: D(-42), due: D(-12), resIds: [db.reservations.at(-1).id] });
  // history for the last six months
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 11, 12], hist = [];
  cars.forEach((c, ci) => { let d = -175 + ri(0, 6); while (d < -14) { const len = ri(2, 9), a = d, b = d + len; d = b + ri(1, 6); if (b > -11) break; if (isAvailable(c.id, D(a), D(b))) hist.push([ci, pool[ri(0, pool.length - 1)], a, b]); } });
  hist.sort((p, q) => p[2] - q[2]).forEach(h => bill(R(h[0], h[1], h[2], h[3], { source: ['phone', 'walkin', 'whatsapp', 'web', 'partner'][ri(0, 4)] }), 1));
  db.reservations.sort((a, b) => a.start < b.start ? 1 : -1);

  const M = (ci, d, type, cost, garage, note = '') => db.maintenance.push({ id: uid(), carId: cars[ci].id, date: D(d), type, cost, garage, note, km: cars[ci].km - Math.round(-d * 90) });
  M(10, -2, 'repair', 6800, 'Garage Atlas Auto', 'Remplacement embrayage — en cours'); M(0, -24, 'oil', 650, 'Speedy Maârif'); M(2, -40, 'tires', 2600, 'Pneus du Nord', '4 pneus');
  M(6, -18, 'oil', 950, 'Garage Atlas Auto'); M(8, -65, 'brakes', 1200, 'Garage Atlas Auto'); M(9, -30, 'insurance', 9400, 'Assurance annuelle'); M(4, -90, 'oil', 550, 'Speedy Maârif');
  M(5, -12, 'wash', 80, 'Lavage Express'); M(3, -75, 'insurance', 4200, 'Assurance annuelle'); M(11, -50, 'repair', 1850, 'Carrosserie Hay Hassani', 'Pare-chocs arrière'); M(13, -8, 'wash', 80, 'Lavage Express'); M(7, -100, 'oil', 900, 'Garage Atlas Auto');
  const F = (ci, d, type, amount, place, status) => { const r = fineMatch(cars[ci].id, D(d)); db.fines.push({ id: uid(), carId: cars[ci].id, date: D(d), type, amount, place, status, resId: r?.id || null }); };
  F(2, -4, 'speed', 300, 'Autoroute A3, Bouznika', 'todo'); F(7, -3, 'parking', 150, 'Bd Anfa, Casablanca', 'todo'); F(5, -5, 'speed', 500, 'RN9, Tahanaout', 'billed'); F(0, -60, 'light', 400, 'Av. Hassan II, Rabat', 'paid');
  migrate();
  log('log.seed');
  save();
}

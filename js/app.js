'use strict';
/* ==========================================================================
   app.js — opstarten, navigatie, acties, introductie, back-up en meldingen
   ========================================================================== */

const APP_VERSION = '1.1.0';

/* ---------- Installeren als app (Chrome op Android en MacBook) ---------- */
let installPrompt = null;   // bewaard 'beforeinstallprompt'-event van Chrome
let booted = false;
const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (booted) refresh(); });
window.addEventListener('appinstalled', () => { installPrompt = null; if (booted) { toast('De app is geïnstalleerd. Open hem voortaan via het app-icoon.'); refresh(); } });
async function installApp() {
  if (!installPrompt) { toast('Installeren kan via het browsermenu: in Chrome ⋮ → “App installeren” of “Toevoegen aan startscherm”.', 'warn'); return; }
  installPrompt.prompt();
  try { await installPrompt.userChoice; } catch (e) { /* genegeerd */ }
  installPrompt = null; refresh();
}
function installHelpHtml() {
  if (isStandalone()) return '<p>Je gebruikt de <strong>geïnstalleerde app</strong>. Gebruik voortaan steeds dit app-icoon: een gewoon browsertabblad heeft dezelfde gegevens, maar het icoon werkt ook offline.</p>';
  if (!location.protocol.startsWith('http')) return '<p>Je gebruikt de losse HTML-versie. Installeren als app (en offline gebruik op je Android-telefoon) kan alleen via de online geplaatste versie. Zie de README op GitHub.</p>';
  return `<p>Installeer de app op dit apparaat, dan start hij als losse app en werkt hij zonder internet.</p>
    ${installPrompt ? `<button class="btn primary" data-act="installApp">${ICON.backup}<span>App installeren</span></button>` : ''}
    <ul class="checks"><li><strong>Android (Chrome):</strong> menu ⋮ → <em>App installeren</em> of <em>Toevoegen aan startscherm</em>.</li>
    <li><strong>MacBook (Chrome):</strong> installatie-icoon rechts in de adresbalk, of menu ⋮ → <em>Opslaan en delen</em> → <em>Installeren</em>.</li>
    <li><strong>MacBook (Safari 17 of nieuwer):</strong> menu Archief → <em>Voeg toe aan Dock</em>.</li></ul>`;
}
const DEMO_KEY = 'mo-demo';
function isDemo() { try { return localStorage.getItem(DEMO_KEY) === '1'; } catch (e) { return false; } }
const dbName = () => isDemo() ? 'motoronderhoud-demo' : 'motoronderhoud';

const NAV = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['motoren', 'Mijn motoren', 'bike'],
  ['gepland', 'Gepland onderhoud', 'calendar'],
  ['historie', 'Onderhoudshistorie', 'history'],
  ['km', 'Kilometerstanden', 'gauge'],
  ['kosten', 'Kosten', 'euro'],
  ['backup', 'Back-up en export', 'backup'],
  ['instellingen', 'Instellingen', 'settings']
];
const MOBILE_NAV = [['dashboard', 'Overzicht'], ['motoren', 'Motoren'], ['gepland', 'Gepland'], ['historie', 'Historie']];

/* ---------- Navigatie ---------- */
function currentRoute() {
  const parts = (location.hash || '#/dashboard').replace(/^#\/?/, '').split('/');
  return { name: parts[0] || 'dashboard', param: parts[1] ? decodeURIComponent(parts[1]) : null };
}

function renderNav() {
  const { name } = currentRoute();
  const active = name === 'motor' ? 'motoren' : name;
  $('#side-nav').innerHTML = NAV.map(([id, label, icon]) => `<a href="#/${id}" class="${active === id ? 'active' : ''}" ${active === id ? 'aria-current="page"' : ''}>${ICON[icon]}<span>${label}</span></a>`).join('');
  const inMore = !MOBILE_NAV.some(([id]) => id === active);
  $('#bottom-nav').innerHTML = MOBILE_NAV.map(([id, label]) => { const icon = NAV.find(n => n[0] === id)[2]; return `<a href="#/${id}" class="${active === id ? 'active' : ''}">${ICON[icon]}<span>${label}</span></a>`; }).join('') +
    `<button type="button" class="${inMore ? 'active' : ''}" data-act="moreMenu">${ICON.menu}<span>Meer</span></button>`;
}

function route() {
  const { name, param } = currentRoute();
  const main = $('#main');
  const views = {
    dashboard: viewDashboard, motoren: viewMotoren, motor: () => viewMotor(param), gepland: viewGepland,
    historie: viewHistorie, km: viewKm, kosten: viewKosten, backup: viewBackup, instellingen: viewInstellingen
  };
  const fn = views[name] || viewDashboard;
  try {
    main.innerHTML = fn();
    bindView(name);
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="empty">${ICON.info}<p>Dit scherm kon niet worden geladen. Mogelijk zijn er beschadigde gegevens. Maak een back-up en probeer de app opnieuw te openen.</p></div>`;
  }
  renderNav();
  const titles = Object.fromEntries(NAV.map(n => [n[0], n[1]]));
  document.title = (name === 'motor' ? motoName(getMoto(param)) : titles[name] || 'Dashboard') + ' — Motoronderhoud';
}

/** Hertekent het huidige scherm na een wijziging, zonder naar boven te springen. */
function refresh() {
  const y = window.scrollY;
  route();
  window.scrollTo(0, y);
  if (typeof window.__wizRefresh === 'function') window.__wizRefresh();
}

/** Filters en invoer die per scherm gekoppeld moeten worden. */
function bindView(name) {
  const bindFilters = (boxId, state, render) => {
    const box = $('#' + boxId); if (!box) return;
    const handler = e => { const t = e.target; if (!t.name) return; state[t.name] = t.value; render(); };
    box.addEventListener('input', handler); box.addEventListener('change', handler);
    render();
  };
  if (name === 'gepland') bindFilters('plan-filters', VS.plan, renderPlanList);
  if (name === 'historie') bindFilters('hist-filters', VS.hist, renderHistList);
  if (name === 'km') { const b = $('#km-filters'); if (b) b.addEventListener('change', e => { VS.km.moto = e.target.value; refresh(); }); }
  if (name === 'kosten') { const b = $('#cost-filters'); if (b) b.addEventListener('change', e => { VS.cost.moto = e.target.value; refresh(); }); }
  if (name === 'backup') { const f = $('#import-file'); if (f) f.addEventListener('change', e => { const file = e.target.files[0]; e.target.value = ''; if (file) importBackupFile(file); }); }
  if (name === 'instellingen') bindSettings();
}

/* ---------- Acties via knoppen (data-act) ---------- */
const ACTIONS = {
  addKm: d => openKmForm({ motoId: d.moto }),
  addRecord: d => openRecordForm({ motoId: d.moto }),
  planTask: d => openTaskForm({ motoId: d.moto }),
  newMoto: () => openMotoForm(),
  editMoto: d => openMotoForm(d.id),
  archiveMoto: d => toggleArchive(d.id),
  deleteMoto: d => deleteMoto(d.id),
  deleteKm: d => deleteKm(d.id),
  openRecord: d => openRecordDetail(d.id),
  editRecord: d => openRecordForm({ id: d.id }),
  copyRecord: d => openRecordForm({ copyFrom: d.id }),
  deleteRecord: d => deleteRecord(d.id),
  doTask: d => openRecordForm({ taskId: d.id }),
  tickTask: d => tickTask(d.id),
  reopenTask: d => reopenTask(d.id),
  editTask: d => openTaskForm({ id: d.id }),
  goHist: d => { Object.assign(VS.hist, { moto: d.moto || 'alle' }); location.hash = '#/historie'; },
  goCost: d => { VS.cost.moto = d.moto || 'alle'; location.hash = '#/kosten'; },
  resetHist: () => { VS.hist = { moto: 'alle', cat: 'alle', type: 'alle', garage: '', van: '', tot: '', min: '', max: '', q: '' }; refresh(); },
  newCat: () => openCategoryForm(),
  editCat: d => openCategoryForm({ id: d.id }),
  deleteCat: d => deleteCategory(d.id),
  exportJSON: () => exportBackup(),
  csv: d => exportCSV(d.type),
  requestNotif: () => requestNotifications(),
  testNotif: () => showNotification('Testmelding', 'Meldingen van Motoronderhoud werken op dit apparaat.'),
  disableNotif: async () => { await Data.saveSettings({ notificatiesToegestaan: false }); refresh(); },
  wizard: () => startWizard(),
  installApp: () => installApp(),
  toggleDemo: () => toggleDemo(),
  wipeAll: () => wipeAll(),
  moreMenu: () => openMoreMenu()
};
document.addEventListener('click', e => {
  const tile = e.target.closest('a[data-filter]');
  if (tile) { VS.plan.status = tile.dataset.filter; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset, el); }
});

function openMoreMenu() {
  const items = NAV.filter(([id]) => !MOBILE_NAV.some(n => n[0] === id));
  const m = openModal({ title: 'Meer', size: 'small sheet', body: `<nav class="more-list">${items.map(([id, label, icon]) => `<a href="#/${id}">${ICON[icon]}<span>${label}</span></a>`).join('')}</nav>` });
  $$('a', m.el).forEach(a => a.addEventListener('click', () => m.close()));
}

/* ---------- Instellingen ---------- */
function bindSettings() {
  const box = $('#set-form');
  box.addEventListener('change', async e => {
    const t = e.target; if (!t.name) return;
    let v = t.value;
    if (t.type === 'number') {
      const n = parseNum(v);
      if (!isNum(n) || n < 0) { toast('Vul een positief getal in.', 'error'); t.value = settings()[t.name]; return; }
      v = Math.round(n);
    }
    try {
      await Data.saveSettings({ [t.name]: v });
      if (t.name === 'thema') applyTheme();
      toast('Instelling opgeslagen.');
      if (t.name !== 'thema') refresh();
    } catch (err) { toast(friendlyError(err), 'error'); }
  });
  showStorageInfo();
}
async function showStorageInfo() {
  const el = $('#storage-info'); if (!el) return;
  const parts = [];
  try {
    if (navigator.storage && navigator.storage.persisted) {
      const p = await navigator.storage.persisted();
      parts.push(p ? 'De browser heeft beloofd deze gegevens niet automatisch op te ruimen (persistente opslag).' : 'De browser kan deze gegevens bij ruimtegebrek of langdurig niet-gebruik opruimen. Maak daarom regelmatig een back-up.');
    }
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est.usage !== undefined) parts.push(`In gebruik: ongeveer ${(est.usage / 1024 / 1024).toFixed(1)} MB.`);
    }
  } catch (e) { /* niet ondersteund */ }
  parts.push(`${Data.motorcycles.length} motoren, ${Data.records.length} onderhoudsregistraties, ${Data.mileage.length} kilometerstanden, ${Data.tasks.length} geplande taken.`);
  if (!location.protocol.startsWith('http')) parts.push('Je gebruikt de losse HTML-versie: offline installeren als app is in deze vorm niet mogelijk.');
  el.textContent = parts.join(' ');
}

function applyTheme() {
  const t = settings().thema;
  const root = document.documentElement;
  if (t === 'licht') root.setAttribute('data-theme', 'light');
  else if (t === 'donker') root.setAttribute('data-theme', 'dark');
  else root.removeAttribute('data-theme');
  try { localStorage.setItem('mo-theme', t); } catch (e) { /* geen opslag */ }
  const dark = root.getAttribute('data-theme') === 'dark' || (!root.hasAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = $('meta[name=theme-color]'); if (meta) meta.setAttribute('content', dark ? '#16181b' : '#f3f2ef');
}

/* ---------- Back-up ---------- */
async function exportBackup() {
  try {
    const json = JSON.stringify(buildBackup(), null, 1);
    const name = `motoronderhoud-${isDemo() ? 'demo-' : ''}backup-${todayISO()}.json`;
    const ok = await downloadFile(name, json, 'application/json');
    if (ok) {
      await Data.saveSettings({ laatsteBackupDatum: nowISO() });
      toast('Back-up gemaakt: ' + name);
      refresh();
    }
  } catch (e) { toast('De back-up kon niet worden gemaakt. Probeer het opnieuw.', 'error'); }
}

async function importBackupFile(file) {
  let obj;
  try {
    if (file.size > 200 * 1024 * 1024) throw new Error('te groot');
    obj = JSON.parse(await file.text());
  } catch (e) { toast('Dit bestand kon niet worden gelezen. Kies een back-upbestand (.json) van Motoronderhoud.', 'error'); return; }
  const check = validateBackup(obj);
  if (!check.ok) { toast(check.error, 'error'); return; }
  const c = check.counts;
  const body = `<p>Back-up van <strong>${check.datum ? fmtDate(check.datum.slice(0, 10)) : 'onbekende datum'}</strong> bevat:</p>
    <ul class="checks">${DATA_STORES.map(s => `<li>${c[s]} ${STORE_LABEL[s]}</li>`).join('')}</ul>
    ${check.orphans ? `<p class="muted">${check.orphans} regels horen bij een motor die niet in de back-up staat.</p>` : ''}
    <p>Op dit apparaat staan nu ${Data.motorcycles.length} motoren en ${Data.records.length} onderhoudsregistraties.</p>
    <div class="choice-list">
      <button class="btn" data-safety>${ICON.backup}<span>Eerst veiligheidsback-up van huidige gegevens downloaden</span></button>
    </div>
    <h3 class="sub">Hoe wil je importeren?</h3>
    <div class="choice-list">
      <button class="btn primary" data-mode="merge"><span><strong>Samenvoegen</strong> — bestaande gegevens blijven, nieuwe worden toegevoegd, dubbele worden overgeslagen</span></button>
      <button class="btn danger" data-mode="replace"><span><strong>Volledig vervangen</strong> — alle huidige gegevens op dit apparaat worden overschreven</span></button>
    </div>`;
  const m = openModal({ title: 'Back-up terugzetten', body, size: 'wide' });
  $('[data-safety]', m.el).addEventListener('click', () => exportBackup());
  $$('[data-mode]', m.el).forEach(b => b.addEventListener('click', async () => {
    const mode = b.dataset.mode;
    if (mode === 'replace' && !await confirmBox('Alle huidige gegevens op dit apparaat worden vervangen door de back-up. Dit kan niet ongedaan worden gemaakt.', { title: 'Volledig vervangen?', ok: 'Vervangen', danger: true })) return;
    try {
      if (mode === 'replace') {
        const map = {};
        DATA_STORES.forEach(s => { map[s] = { put: obj.data[s] }; });
        const st = { ...DEFAULT_SETTINGS, ...(obj.data.settings || {}) };
        map.meta = { put: [{ key: 'settings', value: st }, { key: 'seeded', value: true }, { key: 'wizardDone', value: true }] };
        await DB.batch(map, true);
        await Data.load();
        for (const mm of Data.motorcycles) if (Data.mileage.some(e => e.motorcycleId === mm.id)) await recomputeKm(mm.id);
        m.close(); applyTheme(); toast('Back-up teruggezet. Alle gegevens zijn vervangen.');
      } else {
        const plan = planMerge(obj);
        const map = {};
        DATA_STORES.forEach(s => { map[s] = { put: plan.put[s] }; });
        await DB.batch(map);
        await Data.load();
        const touched = new Set([...plan.put.mileage.map(e => e.motorcycleId), ...plan.put.motorcycles.map(x => x.id)]);
        for (const id of touched) if (Data.mileage.some(e => e.motorcycleId === id)) await recomputeKm(id);
        m.close();
        const sum = k => DATA_STORES.reduce((n, s) => n + plan.stats[s][k], 0);
        toast(`Samengevoegd: ${sum('nieuw')} nieuw, ${sum('bijgewerkt')} bijgewerkt, ${sum('overgeslagen')} overgeslagen (al aanwezig).`);
      }
      refresh();
    } catch (e) {
      console.error(e);
      toast('Het terugzetten is mislukt. Je bestaande gegevens zijn niet gewijzigd.', 'error');
      try { await Data.load(); } catch (e2) { /* negeren */ }
    }
  }));
}

/* ---------- CSV ---------- */
function exportCSV(type) {
  const mn = id => motoName(getMoto(id));
  const sorted = arr => [...arr].sort((a, b) => (a.datum || '').localeCompare(b.datum || ''));
  let headers, rows;
  if (type === 'motoren') {
    headers = ['Merk', 'Model', 'Uitvoering', 'Bouwjaar', 'Bijnaam', 'Kenteken', 'VIN/framenummer', 'Actuele kilometerstand', 'Datum kilometerstand', 'Actief', 'Notities'];
    rows = Data.motorcycles.map(m => [m.merk, m.model, m.uitvoering, m.bouwjaar, m.bijnaam, m.kenteken, m.vin, m.actueleKilometerstand, m.datumKilometerstand ? fmtDate(m.datumKilometerstand) : '', m.actief === false ? 'nee' : 'ja', m.notities]);
  } else if (type === 'kilometerstanden') {
    headers = ['Motor', 'Datum', 'Kilometerstand', 'Notitie'];
    rows = sorted(Data.mileage).map(e => [mn(e.motorcycleId), fmtDate(e.datum), e.kilometerstand, e.notitie]);
  } else if (type === 'onderhoud') {
    headers = ['Motor', 'Datum', 'Kilometerstand', 'Categorie', 'Titel', 'Omschrijving', 'Uitgevoerd door', 'Garage/uitvoerder', 'Onderdelen', 'Materiaalkosten', 'Arbeidskosten', 'Overige kosten', 'Totale kosten', 'Betaalwijze', 'Garantie tot', 'Notities'];
    rows = sorted(Data.records).map(r => [mn(r.motorcycleId), fmtDate(r.datum), r.kilometerstand, catName(r.categorieId), r.titel, r.omschrijving, r.uitvoerderType === 'garage' ? 'Garage' : 'Zelf', r.uitvoerderNaam,
      (r.onderdelen || []).map(p => [p.naam, p.onderdeelnummer && `(${p.onderdeelnummer})`, p.aantal && `x${p.aantal}`].filter(Boolean).join(' ')).join(', '),
      csvMoney(r.materiaalkosten), csvMoney(r.arbeidskosten), csvMoney(r.overigeKosten), csvMoney(r.totaleKosten), r.betaalwijze, r.garantiedatum ? fmtDate(r.garantiedatum) : '', r.notities]);
  } else if (type === 'gepland') {
    headers = ['Motor', 'Titel', 'Categorie', 'Geplande datum', 'Geplande kilometerstand', 'Huidige kilometerstand', 'Resterend kilometers', 'Resterend dagen', 'Interval maanden', 'Interval kilometers', 'Prioriteit', 'Status', 'Toelichting'];
    rows = Data.tasks.map(t => { const m = getMoto(t.motorcycleId); const st = taskStatus(t, m); return [mn(t.motorcycleId), t.titel, catName(t.categorieId), t.volgendeDatum ? fmtDate(t.volgendeDatum) : '', t.volgendeKilometerstand, m?.actueleKilometerstand, st.kmLeft, st.daysLeft, t.intervalMaanden, t.intervalKilometers, t.prioriteit, st.label, st.reason]; });
  } else {
    headers = ['Datum', 'Motor', 'Categorie', 'Titel', 'Materiaalkosten', 'Arbeidskosten', 'Overige kosten', 'Totale kosten', 'Betaalwijze'];
    rows = sorted(Data.records).filter(r => r.totaleKosten > 0).map(r => [fmtDate(r.datum), mn(r.motorcycleId), catName(r.categorieId), r.titel, csvMoney(r.materiaalkosten), csvMoney(r.arbeidskosten), csvMoney(r.overigeKosten), csvMoney(r.totaleKosten), r.betaalwijze]);
  }
  downloadFile(`motoronderhoud-${type}-${todayISO()}.csv`, toCSV(headers, rows), 'text/csv;charset=utf-8');
}

/* ---------- Meldingen (Notifications API) ---------- */
async function requestNotifications() {
  if (!('Notification' in window)) {
    toast(isIOS() ? 'Op iPhone/iPad werken meldingen alleen als de app op het beginscherm staat.' : 'Deze browser ondersteunt geen meldingen.', 'warn');
    return;
  }
  try {
    const p = await Notification.requestPermission();
    await Data.saveSettings({ notificatiesToegestaan: p === 'granted' });
    toast(p === 'granted' ? 'Meldingen staan aan.' : 'Meldingen zijn niet toegestaan.', p === 'granted' ? 'ok' : 'warn');
    refresh();
  } catch (e) { toast('Meldingen konden niet worden ingeschakeld.', 'error'); }
}
async function showNotification(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'motoronderhoud' };
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      const reg = await navigator.serviceWorker.ready; await reg.showNotification(title, opts);
    } else new Notification(title, opts);
    return true;
  } catch (e) { return false; }
}
/** Bij openen: maximaal één melding per dag als er iets nodig is. */
async function checkNotifications() {
  if (!settings().notificatiesToegestaan) return;
  const today = todayISO();
  if (Data.meta.laatsteMelding === today) return;
  const all = activeMotos().flatMap(m => motoStatus(m).tasks);
  const red = all.filter(x => x.st.status === 'rood').length, orange = all.filter(x => x.st.status === 'oranje').length;
  if (!red && !orange) return;
  const body = [red ? `${red} ${plural(red, 'taak is', 'taken zijn')} nodig of te laat` : '', orange ? `${orange} ${plural(orange, 'taak komt', 'taken komen')} binnenkort` : ''].filter(Boolean).join(', ') + '.';
  if (await showNotification('Motoronderhoud', body)) await Data.setMeta('laatsteMelding', today);
}

/* ---------- Eerste gebruik ---------- */
/* De voorbeeldmotoren die bij de allereerste start worden aangemaakt.
   Bewust ALLEEN merk, model en bouwjaar: geen kenteken, VIN, kilometerstand of kosten.
   Die vul je in de app zelf in en blijven op je apparaat. Wil je ook dit niet in de code? Maak de lijst leeg: [] */
const START_MOTOREN = [
  { merk: 'Harley-Davidson', model: 'Electra Glide', bouwjaar: 2008 },
  { merk: 'Yamaha', model: 'DragStar Ultra Classic', bouwjaar: 2000 }
];
async function seed(demo) {
  const now = nowISO();
  const cats = DEFAULT_CATEGORIES.map(([id, naam, icoon, kleur]) => ({ id: 'cat-' + id, naam, icoon, kleur, standaard: true, aangemaaktOp: now, gewijzigdOp: now }));
  const base = { uitvoering: '', bijnaam: '', kenteken: '', vin: '', actueleKilometerstand: null, datumKilometerstand: null, foto: null, notities: '', actief: true };
  const motos = START_MOTOREN.map((x, i) => ({ ...base, id: uid(), ...x, aangemaaktOp: new Date(Date.now() + i).toISOString(), gewijzigdOp: now }));
  const map = { categories: { put: cats }, motorcycles: { put: motos }, meta: { put: [{ key: 'seeded', value: true }, { key: 'settings', value: { ...DEFAULT_SETTINGS } }] } };
  if (demo) Object.assign(map, demoData(motos, now));
  await DB.batch(map);
  await Data.load();
}

/** Duidelijk herkenbare voorbeeldgegevens, alleen voor de aparte demonstratiedatabase. */
function demoData(motos, now) {
  const [h, y] = motos;
  h.bijnaam = 'DEMO Harley'; y.bijnaam = 'DEMO Yamaha';
  const t = todayISO();
  const mk = (o) => ({ aangemaaktOp: now, gewijzigdOp: now, id: uid(), ...o });
  const mileage = [
    mk({ motorcycleId: h.id, datum: addMonths(t, -10), kilometerstand: 51200, notitie: 'DEMO' }),
    mk({ motorcycleId: h.id, datum: addMonths(t, -4), kilometerstand: 54900, notitie: 'DEMO' }),
    mk({ motorcycleId: h.id, datum: addDays(t, -3), kilometerstand: 59350, notitie: 'DEMO' }),
    mk({ motorcycleId: y.id, datum: addMonths(t, -14), kilometerstand: 38100, notitie: 'DEMO' }),
    mk({ motorcycleId: y.id, datum: addDays(t, -20), kilometerstand: 40200, notitie: 'DEMO' })
  ];
  h.actueleKilometerstand = 59350; h.datumKilometerstand = addDays(t, -3);
  y.actueleKilometerstand = 40200; y.datumKilometerstand = addDays(t, -20);
  const rec = (m, maanden, km, cat, titel, mat, arb, garage) => mk({ motorcycleId: m.id, datum: addMonths(t, -maanden), kilometerstand: km, categorieId: 'cat-' + cat, titel: '[DEMO] ' + titel, omschrijving: 'Voorbeeldregistratie voor de demonstratiemodus.', uitvoerderType: garage ? 'garage' : 'zelf', uitvoerderNaam: garage || '', onderdelen: [], materiaalkosten: mat, arbeidskosten: arb, overigeKosten: 0, totaleKosten: mat + arb, betaalwijze: 'pin', garantiedatum: null, notities: '' });
  const records = [
    rec(h, 10, 51200, 'motorolie', 'Olie en filter vervangen', 89.5, 0),
    rec(h, 4, 54900, 'banden', 'Achterband vervangen', 210, 45, 'Demo Motorgarage'),
    rec(y, 14, 38100, 'remvloeistof', 'Remvloeistof ververst', 18, 0),
    rec(y, 2, 40000, 'accu', 'Nieuwe accu', 129, 0)
  ];
  const task = (m, cat, titel, o) => mk({ motorcycleId: m.id, categorieId: 'cat-' + cat, titel: '[DEMO] ' + titel, omschrijving: 'Voorbeeldtaak. Intervallen zijn verzonnen voor de demo, geen fabrieksgegevens.', prioriteit: 'normaal', status: 'open', voltooid: false, waarschuwingDagen: null, waarschuwingKilometers: null, intervalMaanden: null, intervalKilometers: null, laatsteOnderhoudsdatum: null, laatsteOnderhoudsKilometerstand: null, volgendeDatum: null, volgendeKilometerstand: null, ...o });
  const tasks = [
    task(h, 'motorolie', 'Olie en filter', { volgendeKilometerstand: 60000, volgendeDatum: addMonths(t, 2), laatsteOnderhoudsKilometerstand: 51200 }),
    task(h, 'inspectie', 'Grote beurt', { volgendeDatum: addDays(t, -14), prioriteit: 'hoog' }),
    task(y, 'remvloeistof', 'Remvloeistof verversen', { volgendeDatum: addMonths(t, 6) }),
    task(y, 'banden', 'Banden controleren', {})
  ];
  return { mileage: { put: mileage }, records: { put: records }, tasks: { put: tasks }, meta: { put: [{ key: 'seeded', value: true }, { key: 'wizardDone', value: true }, { key: 'settings', value: { ...DEFAULT_SETTINGS } }] } };
}

async function toggleDemo() {
  const on = isDemo();
  const msg = on ? 'Je gaat terug naar je echte gegevens.' : 'De app schakelt over naar een aparte demonstratiedatabase met voorbeeldgegevens. Je echte gegevens blijven onaangeroerd. Je kunt hier altijd weer terugkeren.';
  if (!await confirmBox(msg, { title: on ? 'Demonstratiemodus verlaten' : 'Demonstratiemodus openen', ok: on ? 'Terug naar mijn gegevens' : 'Demo openen' })) return;
  try { if (on) localStorage.removeItem(DEMO_KEY); else localStorage.setItem(DEMO_KEY, '1'); } catch (e) { toast('Omschakelen is niet gelukt op dit apparaat.', 'error'); return; }
  location.hash = '#/dashboard';
  location.reload();
}

async function wipeAll() {
  const m = openModal({
    title: 'Alle gegevens verwijderen', size: 'small',
    body: `<div class="form-errors" hidden></div><p>Dit wist <strong>alles</strong> op dit apparaat${isDemo() ? ' in de demonstratiemodus' : ''}. Maak eerst een back-up als je twijfelt.</p>
      <button class="btn" data-safety>${ICON.backup}<span>Eerst back-up downloaden</span></button>
      ${fld('Typ VERWIJDEREN om te bevestigen', inp('answer', '', 'autocomplete="off" autocapitalize="characters"'))}`,
    footer: `<button class="btn" data-close>Annuleren</button><button class="btn danger" data-ok>Definitief verwijderen</button>`
  });
  $('[data-safety]', m.el).addEventListener('click', () => exportBackup());
  $('[data-ok]', m.el).addEventListener('click', async () => {
    if ($('[name=answer]', m.el).value.trim() !== 'VERWIJDEREN') { showFormErrors(m.el, [{ field: 'answer', msg: 'Typ precies VERWIJDEREN (in hoofdletters).' }]); return; }
    try { await DB.deleteDatabase(dbName()); } catch (e) { toast('Het verwijderen is niet gelukt. Sluit andere tabbladen met de app en probeer opnieuw.', 'error'); return; }
    location.hash = '#/dashboard';
    location.reload();
  });
}

/* ---------- Introductiewizard ---------- */
function startWizard() {
  let step = 1;
  const total = 6;
  const motos = () => activeMotos().slice(0, 4);
  const m = openModal({
    title: 'Welkom', size: 'wide wizard', body: '<div id="wiz"></div>',
    footer: `<button class="btn" id="wiz-back">Vorige</button><span class="wiz-dots" id="wiz-dots"></span><button class="btn primary" id="wiz-next">Volgende</button>`,
    onClose: () => { window.__wizRefresh = null; Data.setMeta('wizardDone', true).catch(() => {}); refresh(); }
  });
  const el = m.el;
  const titles = ['Welkom bij Motoronderhoud', 'Controleer je motoren', 'Actuele kilometerstanden', 'Bestaand onderhoud', 'Zo werken waarschuwingen', 'Maak je eerste back-up'];
  const render = () => {
    m.setTitle(`${titles[step - 1]} (${step}/${total})`);
    $('#wiz-dots', el).innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i + 1 === step ? 'on' : ''}"></i>`).join('');
    $('#wiz-back', el).style.visibility = step === 1 ? 'hidden' : 'visible';
    $('#wiz-next', el).textContent = step === total ? 'Klaar' : 'Volgende';
    const w = $('#wiz', el);
    if (step === 1) w.innerHTML = `<div class="wiz-hero">${ICON.bike}</div>
      <p>Met deze app houd je onderhoud, kilometerstanden, kosten en planning van je motoren bij.</p>
      <ul class="checks"><li><strong>Alles blijft op dit apparaat.</strong> Geen account, geen server, geen cloud.</li>
      <li>Je MacBook en je Android-telefoon hebben elk hun <strong>eigen</strong> gegevens. Er is geen automatische synchronisatie. Overzetten doe je met een back-upbestand.</li>
      <li>Als je browsergegevens wist, kunnen ook je appgegevens verdwijnen. Maak dus regelmatig een back-up.</li></ul>`;
    if (step === 2) w.innerHTML = `<p>Deze twee motoren staan al klaar. Pas aan wat nodig is. Alles kun je later ook nog wijzigen.</p>` +
      motos().map(x => `<fieldset data-moto="${x.id}"><legend>${esc(motoFull(x))}</legend><div class="grid3">
        ${fld('Merk', inp('merk', x.merk))}${fld('Model', inp('model', x.model))}${fld('Uitvoering', inp('uitvoering', x.uitvoering))}
        ${fld('Bouwjaar', inp('bouwjaar', x.bouwjaar, 'type="number" inputmode="numeric"'))}${fld('Bijnaam', inp('bijnaam', x.bijnaam))}${fld('Kenteken', inp('kenteken', x.kenteken, 'autocapitalize="characters"'))}
      </div></fieldset>`).join('') + '<div class="form-errors" hidden></div>';
    if (step === 3) w.innerHTML = `<p>Vul de huidige tellerstand in. Zonder kilometerstand kan de app geen kilometerwaarschuwingen geven (status grijs).</p>` +
      motos().map(x => `<div class="wiz-km" data-moto="${x.id}"><strong>${esc(motoName(x))}</strong>${fld('Kilometerstand vandaag (' + unit() + ')', inp('km', '', `type="number" inputmode="numeric" min="0" placeholder="${isNum(x.actueleKilometerstand) ? 'nu: ' + fmtNum(x.actueleKilometerstand) : 'bijv. 52450'}"`))}</div>`).join('') + '<div class="form-errors" hidden></div>';
    if (step === 4) w.innerHTML = `<p>Heb je al onderhoud gedaan dat je wilt vastleggen, of weet je wanneer het volgende onderhoud moet? Voeg het nu toe of sla deze stap over.</p>
      <p class="muted">Tip: registreer de laatste olieverversing met een interval (uit je werkplaatshandboek). Dan plant de app de volgende keer automatisch.</p>` +
      motos().map(x => `<div class="wiz-row"><strong>${esc(motoName(x))}</strong><span class="muted">${Data.records.filter(r => r.motorcycleId === x.id).length} registraties, ${Data.tasks.filter(t => t.motorcycleId === x.id && !t.voltooid).length} gepland</span>
        <div class="row-btns"><button class="btn small" data-w="rec" data-id="${x.id}">${ICON.wrench}<span>Onderhoud registreren</span></button><button class="btn small" data-w="plan" data-id="${x.id}">${ICON.calendar}<span>Onderhoud plannen</span></button></div></div>`).join('');
    if (step === 5) w.innerHTML = `<ul class="legend-list">
        <li>${badge('groen')} Alles in orde: onderhoud valt nog niet binnen de waarschuwingsgrens.</li>
        <li>${badge('oranje')} Binnenkort: binnen ${settings().standaardWaarschuwingDagen} dagen of ${fmtNum(settings().standaardWaarschuwingKilometers)} ${unit()}.</li>
        <li>${badge('rood')} Nodig: datum of kilometerstand is bereikt of voorbij.</li>
        <li>${badge('grijs')} Onvoldoende gegevens: bijvoorbeeld geen kilometerstand of geen datum ingesteld.</li></ul>
      <p>Als zowel een datum als een kilometerstand is ingesteld, is onderhoud nodig zodra <strong>één van beide</strong> wordt bereikt.</p>
      <div class="notice">${ICON.bell}<span>De app controleert lokaal op onderhoud wanneer je hem opent. Meldingen op de achtergrond hangen af van de mogelijkheden en instellingen van je apparaat en browser.</span></div>
      <p class="muted">Werk je kilometerstand dus regelmatig bij, bijvoorbeeld na elke tankbeurt of rit. Dat is de enige manier waarop de app weet hoeveel je rijdt.</p>
      ${'Notification' in window && Notification.permission === 'default' ? `<button class="btn" data-w="notif">${ICON.bell}<span>Meldingen toestaan (optioneel)</span></button>` : ''}`;
    if (step === 6) w.innerHTML = `<p>Omdat alles alleen op dit apparaat staat, is een back-up je enige vangnet als je telefoon kapotgaat of je browsergegevens worden gewist.</p>
      <button class="btn primary big" data-w="backup">${ICON.backup}<span>Eerste back-up downloaden</span></button>
      <p class="muted">Bewaar het bestand buiten dit apparaat. De app herinnert je eraan als je laatste back-up ouder is dan 30 dagen.</p>`;
    $$('[data-w]', w).forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.w;
      if (a === 'rec') openRecordForm({ motoId: b.dataset.id });
      if (a === 'plan') openTaskForm({ motoId: b.dataset.id });
      if (a === 'notif') requestNotifications().then(render);
      if (a === 'backup') exportBackup();
    }));
  };
  // na een formulier in stap 4 de tellers verversen
  window.__wizRefresh = () => { if (document.body.contains(el) && step === 4) render(); };

  const saveStep = async () => {
    const w = $('#wiz', el);
    if (step === 2) {
      const errs = [];
      for (const fs of $$('fieldset[data-moto]', w)) {
        const v = formValues(fs); const x = getMoto(fs.dataset.moto);
        if (!v.merk || !v.model) { errs.push({ msg: 'Merk en model zijn verplicht.' }); continue; }
        const bj = parseNum(v.bouwjaar);
        if (bj !== null && (Number.isNaN(bj) || bj < 1885 || bj > new Date().getFullYear() + 1)) { errs.push({ msg: `Bouwjaar van ${v.merk} ${v.model} is ongeldig.` }); continue; }
        await Data.save('motorcycles', { ...x, merk: v.merk, model: v.model, uitvoering: v.uitvoering, bouwjaar: bj, bijnaam: v.bijnaam, kenteken: v.kenteken.toUpperCase() });
      }
      if (errs.length) { showFormErrors(w, errs); return false; }
    }
    if (step === 3) {
      const errs = [];
      for (const row of $$('.wiz-km', w)) {
        const km = parseNum($('[name=km]', row).value);
        if (km === null) continue;
        const x = getMoto(row.dataset.moto);
        if (Number.isNaN(km) || km < 0) { errs.push({ msg: `Kilometerstand van ${motoName(x)} is ongeldig.` }); continue; }
        if (isNum(x.actueleKilometerstand) && km < x.actueleKilometerstand) { errs.push({ msg: `${motoName(x)}: de stand is lager dan de laatst geregistreerde (${fmtDist(x.actueleKilometerstand)}). Corrigeer dit via Kilometerstanden.` }); continue; }
        await Data.save('mileage', { id: uid(), motorcycleId: x.id, datum: todayISO(), kilometerstand: Math.round(km), notitie: 'Ingevoerd bij introductie' });
        await recomputeKm(x.id);
      }
      if (errs.length) { showFormErrors(w, errs); return false; }
    }
    return true;
  };
  $('#wiz-next', el).addEventListener('click', async () => {
    try { if (!await saveStep()) return; } catch (e) { toast(friendlyError(e), 'error'); return; }
    if (step === total) { m.close(); return; }
    step++; render();
  });
  $('#wiz-back', el).addEventListener('click', () => { if (step > 1) { step--; render(); } });
  render();
}

/* ---------- Opstarten ---------- */
function showFatal(msg) {
  $('#main').innerHTML = `<div class="empty fatal">${ICON.info}<h1>De app kan niet starten</h1><p>${msg}</p></div>`;
}

async function registerSW() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  try { await navigator.serviceWorker.register('sw.js'); } catch (e) { /* offline-cache niet beschikbaar */ }
}

async function requestPersist() {
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) { /* niet ondersteund */ }
}

window.addEventListener('error', e => { console.error(e.error || e.message); toast('Er ging iets mis. Je gegevens zijn veilig opgeslagen; probeer het opnieuw.', 'error'); });
window.addEventListener('unhandledrejection', e => { console.error(e.reason); toast('Er ging iets mis bij het opslaan of laden. Probeer het opnieuw of maak eerst een back-up.', 'error'); });

async function init() {
  if (isDemo()) { const b = $('#demo-banner'); b.hidden = false; }
  try {
    await DB.open(dbName());
    await Data.load();
    if (!Data.meta.seeded) await seed(isDemo());
  } catch (e) {
    console.error(e);
    const fileSafari = location.protocol === 'file:' && /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);
    showFatal(fileSafari
      ? 'Safari staat niet toe dat een los HTML-bestand gegevens opslaat. Open dit bestand in <strong>Google Chrome</strong> of <strong>Firefox</strong>, of gebruik de geïnstalleerde app-versie (zie de uitleg die je bij de app kreeg).'
      : 'Deze browser staat het lokaal opslaan van gegevens niet toe. Mogelijke oorzaken: een privévenster, uitgeschakelde websitegegevens of te weinig opslagruimte. Open de app in een normaal venster.');
    return;
  }
  applyTheme();
  if (Data.skipped) toast(`${Data.skipped} beschadigde regels konden niet worden gelezen en worden overgeslagen. Maak een back-up.`, 'warn');
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  route();
  booted = true;
  if (!isDemo() && !Data.meta.wizardDone) startWizard();
  registerSW();
  requestPersist();
  checkNotifications();
}
document.addEventListener('DOMContentLoaded', init);

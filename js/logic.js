'use strict';
/* ==========================================================================
   logic.js — rekenwerk zonder schermen
   Datums, opmaak, statusberekening, CSV en back-up.
   ========================================================================== */

/* ---------- Standaardwaarden ---------- */

const DEFAULT_SETTINGS = {
  valuta: 'EUR',
  afstandseenheid: 'km',          // 'km' of 'mi'
  datumnotatie: 'nl',             // 'nl' (dd-mm-jjjj) of 'iso' (jjjj-mm-dd)
  standaardWaarschuwingDagen: 30,
  standaardWaarschuwingKilometers: 1000,
  thema: 'donker',                // 'donker', 'licht' of 'systeem'
  notificatiesToegestaan: false,
  laatsteBackupDatum: null
};

// [id, naam, icoon, kleur] — vaste id's zodat back-ups van verschillende apparaten samenvallen
const DEFAULT_CATEGORIES = [
  ['motorolie', 'Motorolie', '🛢️', '#c98a2b'],
  ['oliefilter', 'Oliefilter', '🧴', '#b07a35'],
  ['luchtfilter', 'Luchtfilter', '💨', '#7f9bb0'],
  ['bougies', 'Bougies', '⚡', '#d6b23a'],
  ['remmen', 'Remmen', '🛑', '#c0504a'],
  ['remvloeistof', 'Remvloeistof', '💧', '#a5584f'],
  ['banden', 'Banden', '⭕', '#6f7782'],
  ['accu', 'Accu', '🔋', '#4f9a6b'],
  ['aandrijving', 'Aandrijving', '⚙️', '#8a8f98'],
  ['riem-ketting', 'Riem of ketting', '⛓️', '#7b8088'],
  ['versnellingsbak', 'Versnellingsbak', '🔧', '#8d7b68'],
  ['voorvork', 'Voorvork', '🔩', '#6c7f92'],
  ['vering', 'Vering', '〰️', '#6a8a86'],
  ['verlichting', 'Verlichting', '💡', '#d1a93a'],
  ['elektrisch', 'Elektrisch systeem', '🔌', '#5b86b5'],
  ['brandstof', 'Brandstofsysteem', '⛽', '#b5653b'],
  ['koeling', 'Koelsysteem', '❄️', '#4f97b5'],
  ['inspectie', 'Inspectie', '🔍', '#7c8aa3'],
  ['reparatie', 'Reparatie', '🛠️', '#a0714a'],
  ['accessoires', 'Accessoires', '🧳', '#8c7aa8'],
  ['schoonmaak', 'Schoonmaak en verzorging', '🧽', '#5fa39a'],
  ['overige', 'Overige', '📌', '#8b9098']
];
/** Keuzelijst voor het icoon van een categorie. */
const CAT_ICONS = ['🛢️', '🧴', '💨', '⚡', '🛑', '💧', '⭕', '🔋', '⚙️', '⛓️', '🔧', '🔩', '〰️', '💡', '🔌', '⛽', '❄️', '🔍', '🛠️', '🧳', '🧽', '📌',
  '🏍️', '🪛', '🔑', '🧰', '🌡️', '🔥', '🚦', '🪞', '🔊', '📡', '🧯', '🧤', '🪖', '📄', '🛡️', '🧪', '🧲', '🗓️', '💶', '🏁', '⭐', '❗'];

const STATUS_LABEL = {
  groen: 'In orde',
  oranje: 'Binnenkort',
  rood: 'Nodig of te laat',
  grijs: 'Onvoldoende gegevens',
  voltooid: 'Voltooid'
};
const RANK = { rood: 3, oranje: 2, grijs: 1, groen: 0, voltooid: -1 };

/* ---------- Algemene hulpfuncties ---------- */

function uid() {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* valt terug */ }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
function pad(n) { return String(n).padStart(2, '0'); }
function nowISO() { return new Date().toISOString(); }
function isNum(v) { return typeof v === 'number' && isFinite(v); }

/** Zet tekst uit een invoerveld om naar een getal. Leeg = null, onzin = NaN. Accepteert 12,50 en 1.234,50. */
function parseNum(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim().replace(/\s/g, '').replace('€', '');
  if (s === '') return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}
function round2(n) { return Math.round((n || 0) * 100) / 100; }
function plural(n, een, meer) { return Math.abs(n) === 1 ? een : meer; }

/* ---------- Datums (opgeslagen als 'jjjj-mm-dd') ---------- */

function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function isValidISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return y >= 1900 && y <= 2200 && dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
function dayNum(s) { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }
function diffDays(from, to) { return Math.round(dayNum(to) - dayNum(from)); }
function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const total = (m - 1) + n;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return ny + '-' + pad(nm + 1) + '-' + pad(Math.min(d, last));
}
function addDays(s, n) {
  const dt = new Date((dayNum(s) + n) * 86400000);
  return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
}

/* ---------- Opmaak ---------- */

function settings() { return (typeof Data !== 'undefined' && Data.meta.settings) || DEFAULT_SETTINGS; }
function fmtDate(s) {
  if (!s) return '–';
  if (settings().datumnotatie === 'iso') return s;
  const [y, m, d] = s.split('-');
  return `${d}-${m}-${y}`;
}
function fmtDateLong(s) {
  if (!s) return '–';
  const [y, m, d] = s.split('-').map(Number);
  return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)));
}
function fmtNum(n) { return new Intl.NumberFormat('nl-NL').format(n); }
function unit() { return settings().afstandseenheid === 'mi' ? 'mijl' : 'km'; }
function fmtDist(n) { return isNum(n) ? fmtNum(n) + ' ' + unit() : '–'; }
function fmtMoney(n) {
  try {
    return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: settings().valuta || 'EUR' }).format(n || 0);
  } catch (e) { return '€ ' + (n || 0).toFixed(2); }
}

/* ---------- Statusberekening ---------- */

/**
 * Bepaalt de status van één geplande taak.
 * Regel: zodra de datum- óf de kilometergrens wordt bereikt, is onderhoud nodig.
 */
function taskStatus(task, moto) {
  if (task.voltooid) {
    return { status: 'voltooid', label: STATUS_LABEL.voltooid,
      reason: task.voltooidOp ? 'Afgerond op ' + fmtDate(task.voltooidOp) + '.' : 'Afgerond.',
      daysLeft: null, kmLeft: null };
  }
  const st = settings();
  const warnD = isNum(task.waarschuwingDagen) ? task.waarschuwingDagen : st.standaardWaarschuwingDagen;
  const warnK = isNum(task.waarschuwingKilometers) ? task.waarschuwingKilometers : st.standaardWaarschuwingKilometers;
  const u = unit();
  const parts = [];
  let daysLeft = null, kmLeft = null;

  if (task.volgendeDatum && isValidISODate(task.volgendeDatum)) {
    daysLeft = diffDays(todayISO(), task.volgendeDatum);
    if (daysLeft < 0) parts.push({ s: 'rood', msg: `Onderhoud is ${-daysLeft} ${plural(daysLeft, 'dag', 'dagen')} te laat.` });
    else if (daysLeft === 0) parts.push({ s: 'rood', msg: 'Onderhoud is vandaag nodig.' });
    else if (daysLeft <= warnD) parts.push({ s: 'oranje', msg: `Onderhoud is over ${daysLeft} ${plural(daysLeft, 'dag', 'dagen')} nodig.` });
    else parts.push({ s: 'groen', msg: `Nog ${daysLeft} dagen tot de geplande datum.` });
  }
  if (isNum(task.volgendeKilometerstand)) {
    const cur = moto && isNum(moto.actueleKilometerstand) ? moto.actueleKilometerstand : null;
    if (cur === null) {
      parts.push({ s: 'grijs', msg: 'Voer eerst de actuele kilometerstand in.' });
    } else {
      kmLeft = task.volgendeKilometerstand - cur;
      if (kmLeft < 0) parts.push({ s: 'rood', msg: `Onderhoudsgrens is met ${fmtNum(-kmLeft)} ${u} overschreden.` });
      else if (kmLeft === 0) parts.push({ s: 'rood', msg: 'Onderhoudsgrens is bereikt.' });
      else if (kmLeft <= warnK) parts.push({ s: 'oranje', msg: `Nog ${fmtNum(kmLeft)} ${u} tot onderhoud.` });
      else parts.push({ s: 'groen', msg: `Nog ${fmtNum(kmLeft)} ${u} tot onderhoud.` });
    }
  }
  if (!parts.length) {
    return { status: 'grijs', label: STATUS_LABEL.grijs,
      reason: 'Stel een datum of kilometerstand in voor dit onderhoud.', daysLeft, kmLeft };
  }
  let status;
  if (parts.some(p => p.s === 'rood')) status = 'rood';
  else if (parts.some(p => p.s === 'oranje')) status = 'oranje';
  else if (parts.some(p => p.s === 'grijs')) status = 'grijs';
  else status = 'groen';
  parts.sort((a, b) => RANK[b.s] - RANK[a.s]);
  return { status, label: STATUS_LABEL[status], reason: parts.map(p => p.msg).join(' '), daysLeft, kmLeft };
}

/** Sorteert op urgentie: rood → oranje → grijs → groen, daarna minst resterende dagen/kilometers. */
function urgencyCompare(a, b) {
  const r = RANK[b.st.status] - RANK[a.st.status];
  if (r) return r;
  const da = a.st.daysLeft ?? Infinity, db = b.st.daysLeft ?? Infinity;
  if (da !== db) return da - db;
  const ka = a.st.kmLeft ?? Infinity, kb = b.st.kmLeft ?? Infinity;
  return ka - kb;
}

/** Totaalstatus van een motor, afgeleid van de open taken. */
function motoStatus(m) {
  const tasks = Data.tasks
    .filter(t => t.motorcycleId === m.id && !t.voltooid)
    .map(t => ({ task: t, st: taskStatus(t, m) }))
    .sort(urgencyCompare);
  const red = tasks.filter(x => x.st.status === 'rood').length;
  const orange = tasks.filter(x => x.st.status === 'oranje').length;
  let status, reason;
  if (red) { status = 'rood'; reason = red === 1 ? '1 onderhoudstaak is nodig of te laat.' : `${red} onderhoudstaken zijn nodig of te laat.`; }
  else if (orange) { status = 'oranje'; reason = orange === 1 ? '1 onderhoudstaak komt binnenkort.' : `${orange} onderhoudstaken komen binnenkort.`; }
  else if (!isNum(m.actueleKilometerstand)) { status = 'grijs'; reason = 'Voer eerst de actuele kilometerstand in.'; }
  else if (!tasks.length) { status = 'grijs'; reason = 'Nog geen onderhoud gepland. Plan onderhoud om waarschuwingen te krijgen.'; }
  else if (tasks.some(x => x.st.status === 'grijs')) { status = 'grijs'; reason = 'Niet alle geplande taken hebben een datum of kilometerstand.'; }
  else { status = 'groen'; reason = 'Alles in orde.'; }
  return { status, label: STATUS_LABEL[status], reason, tasks, red, orange, next: tasks[0] || null };
}

/* ---------- CSV ---------- */

/** Maakt een CSV met puntkomma's (opent direct goed in Nederlandse Excel/Numbers). */
function toCSV(headers, rows) {
  const esc = v => {
    if (v === null || v === undefined) v = '';
    v = String(v);
    if (/^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;  // voorkomt formules in Excel
    if (/[";\n\r]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
    return v;
  };
  return '﻿' + [headers.map(esc).join(';'), ...rows.map(r => r.map(esc).join(';'))].join('\r\n');
}
function csvMoney(n) { return round2(n).toFixed(2).replace('.', ','); }

/* ---------- Back-up ---------- */

const BACKUP_APP = 'motoronderhoud';
const DATA_STORES = ['motorcycles', 'mileage', 'records', 'tasks', 'categories'];
const STORE_LABEL = {
  motorcycles: 'motoren', mileage: 'kilometerstanden', records: 'onderhoudsregistraties',
  tasks: 'geplande werkzaamheden', categories: 'categorieën'
};

function buildBackup() {
  const data = {};
  DATA_STORES.forEach(s => { data[s] = Data[s]; });
  data.settings = Data.meta.settings;
  return { app: BACKUP_APP, versie: 1, geexporteerdOp: nowISO(), data };
}

/** Controleert een back-upbestand. Geeft { ok, error, counts } terug. */
function validateBackup(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'Dit bestand bevat geen leesbare gegevens.' };
  if (obj.app !== BACKUP_APP || !obj.data) return { ok: false, error: 'Dit bestand is geen back-up van Motoronderhoud.' };
  if (obj.versie > 1) return { ok: false, error: 'Deze back-up is gemaakt met een nieuwere versie van de app. Werk de app eerst bij.' };
  const counts = {};
  for (const s of DATA_STORES) {
    const arr = obj.data[s];
    if (arr === undefined) { counts[s] = 0; obj.data[s] = []; continue; }
    if (!Array.isArray(arr)) return { ok: false, error: `Het onderdeel “${STORE_LABEL[s]}” in de back-up is beschadigd.` };
    const bad = arr.filter(x => !x || typeof x.id !== 'string');
    if (bad.length) return { ok: false, error: `Er staan ${bad.length} beschadigde ${STORE_LABEL[s]} in de back-up.` };
    counts[s] = arr.length;
  }
  const ids = new Set(obj.data.motorcycles.map(m => m.id));
  const orphans = ['mileage', 'records', 'tasks'].reduce((n, s) => n + obj.data[s].filter(x => !ids.has(x.motorcycleId)).length, 0);
  return { ok: true, counts, orphans, datum: obj.geexporteerdOp };
}

function recordKey(r) { return [r.motorcycleId, r.datum, (r.titel || '').trim().toLowerCase(), round2(r.totaleKosten)].join('|'); }
function mileageKey(e) { return [e.motorcycleId, e.datum, e.kilometerstand].join('|'); }

/**
 * Bereidt samenvoegen voor: bestaande id's worden alleen overschreven als de back-up nieuwer is,
 * dubbele registraties (zelfde motor, datum, titel en bedrag) worden overgeslagen.
 */
function planMerge(backup) {
  const out = { put: {}, stats: {} };
  const catMap = {};
  // categorieën eerst, zodat dezelfde naam niet dubbel ontstaat
  for (const s of ['categories', ...DATA_STORES.filter(x => x !== 'categories')]) {
    out.put[s] = []; const st = out.stats[s] = { nieuw: 0, bijgewerkt: 0, overgeslagen: 0 };
    const existingById = new Map(Data[s].map(x => [x.id, x]));
    const keys = new Set(s === 'records' ? Data.records.map(recordKey) : s === 'mileage' ? Data.mileage.map(mileageKey) : []);
    for (const raw of backup.data[s]) {
      const item = { ...raw };
      if (item.categorieId && catMap[item.categorieId]) item.categorieId = catMap[item.categorieId];
      const ex = existingById.get(item.id);
      if (ex) {
        if ((item.gewijzigdOp || '') > (ex.gewijzigdOp || '')) { out.put[s].push(item); st.bijgewerkt++; }
        else st.overgeslagen++;
        continue;
      }
      if (s === 'categories') {
        const same = Data.categories.find(c => c.naam.trim().toLowerCase() === (item.naam || '').trim().toLowerCase());
        if (same) { catMap[item.id] = same.id; st.overgeslagen++; continue; }
      }
      if (s === 'records' && keys.has(recordKey(item))) { st.overgeslagen++; continue; }
      if (s === 'mileage' && keys.has(mileageKey(item))) { st.overgeslagen++; continue; }
      out.put[s].push(item); st.nieuw++;
    }
  }
  return out;
}

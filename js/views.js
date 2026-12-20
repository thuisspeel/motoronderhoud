'use strict';
/* ==========================================================================
   views.js — de schermen van de app
   ========================================================================== */

/* Filters blijven bewaard zolang de app open is */
const VS = {
  plan: { moto: 'alle', status: 'open', periode: 'alle', sort: 'urgentie' },
  hist: { moto: 'alle', cat: 'alle', type: 'alle', garage: '', van: '', tot: '', min: '', max: '', q: '' },
  km: { moto: '' },
  cost: { moto: 'alle' }
};

const pageHead = (title, sub = '', actions = '') => `<header class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${actions ? `<div class="head-actions">${actions}</div>` : ''}</header>`;
const motoPhoto = (m, cls = '') => `<div class="moto-photo ${cls}">${m.foto ? `<img src="${m.foto}" alt="Foto van ${esc(motoName(m))}" loading="lazy">` : ICON.bike}</div>`;
const empty = (text, action = '') => `<div class="empty">${ICON.info}<p>${text}</p>${action}</div>`;
const yearCost = y => Data.records.filter(r => (r.datum || '').startsWith(String(y))).reduce((s, r) => s + (r.totaleKosten || 0), 0);

/* ---------- Taakregel (gebruikt op meerdere schermen) ---------- */
function taskCard(t, st, m, { showMoto = true } = {}) {
  const cur = m && isNum(m.actueleKilometerstand) ? m.actueleKilometerstand : null;
  const facts = [
    ['Geplande datum', t.volgendeDatum ? fmtDate(t.volgendeDatum) : '–'],
    ['Geplande stand', fmtDist(t.volgendeKilometerstand)],
    ['Huidige stand', fmtDist(cur)],
    ['Resterend', [isNum(st.kmLeft) ? fmtNum(st.kmLeft) + ' ' + unit() : null, isNum(st.daysLeft) ? st.daysLeft + ' ' + plural(st.daysLeft, 'dag', 'dagen') : null].filter(Boolean).join(' · ') || '–'],
    ['Prioriteit', { laag: 'Laag', normaal: 'Normaal', hoog: 'Hoog' }[t.prioriteit] || 'Normaal']
  ];
  return `<article class="task st-${st.status}">
    <div class="task-top">
      ${badge(st.status, st.label)}
      <div class="task-title"><strong>${esc(t.titel)}</strong>
        <span class="muted">${showMoto ? esc(motoName(m)) + ' · ' : ''}${esc(catLabel(t.categorieId))}</span></div>
    </div>
    <p class="reason">${esc(st.reason)}</p>
    <dl class="mini-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${t.omschrijving ? `<p class="note">${esc(t.omschrijving)}</p>` : ''}
    <div class="task-actions">
      ${t.voltooid
        ? `<button class="btn small" data-act="reopenTask" data-id="${t.id}">Heropenen</button>`
        : `<button class="btn small primary" data-act="doTask" data-id="${t.id}">${ICON.wrench}<span>Uitvoeren en registreren</span></button>
           <button class="btn small" data-act="tickTask" data-id="${t.id}">${ICON.check}<span>Afvinken</span></button>`}
      <button class="btn small ghost" data-act="editTask" data-id="${t.id}">${ICON.edit}<span>Wijzigen</span></button>
    </div>
  </article>`;
}

function recordRow(r, { showMoto = true } = {}) {
  const m = getMoto(r.motorcycleId);
  return `<article class="rec">
    <button class="rec-main" data-act="openRecord" data-id="${r.id}" aria-label="Open ${esc(r.titel)}">
      <span class="rec-date">${fmtDate(r.datum)}</span>
      <span class="rec-title"><strong>${esc(r.titel)}</strong>
        <span class="muted">${showMoto ? esc(motoName(m)) + ' · ' : ''}${esc(catLabel(r.categorieId))}${isNum(r.kilometerstand) ? ' · ' + fmtDist(r.kilometerstand) : ''} · ${r.uitvoerderType === 'garage' ? 'Garage' + (r.uitvoerderNaam ? ': ' + esc(r.uitvoerderNaam) : '') : 'Zelf'}</span></span>
      <span class="rec-cost">${fmtMoney(r.totaleKosten)}</span>
    </button>
    <div class="rec-actions">
      <button class="icon-btn" data-act="editRecord" data-id="${r.id}" aria-label="Wijzigen" title="Wijzigen">${ICON.edit}</button>
      <button class="icon-btn" data-act="copyRecord" data-id="${r.id}" aria-label="Kopiëren" title="Kopiëren">${ICON.copy}</button>
      <button class="icon-btn danger" data-act="deleteRecord" data-id="${r.id}" aria-label="Verwijderen" title="Verwijderen">${ICON.trash}</button>
    </div>
  </article>`;
}

/* ======================================================================
   A. Dashboard
   ====================================================================== */
function viewDashboard() {
  const motos = activeMotos();
  const all = motos.flatMap(m => motoStatus(m).tasks.map(x => ({ ...x, m })));
  const red = all.filter(x => x.st.status === 'rood');
  const orange = all.filter(x => x.st.status === 'oranje');
  const year = new Date().getFullYear();
  const st = settings();
  const hasData = Data.records.length || Data.mileage.length || Data.tasks.length;
  let backupWarn = '';
  if (hasData) {
    if (!st.laatsteBackupDatum) backupWarn = 'Je hebt nog geen back-up gemaakt. Als je browsergegevens worden gewist, ben je alles kwijt.';
    else { const d = diffDays(st.laatsteBackupDatum.slice(0, 10), todayISO()); if (d > 30) backupWarn = `Je laatste back-up is ${d} dagen oud (${fmtDate(st.laatsteBackupDatum.slice(0, 10))}).`; }
  }
  const alerts = [...red, ...orange].slice(0, 8);
  return `${pageHead('Dashboard', fmtDateLong(todayISO()))}
  <div class="quick">
    <button class="btn big" data-act="addKm">${ICON.gauge}<span>Kilometerstand</span></button>
    <button class="btn big" data-act="addRecord">${ICON.wrench}<span>Onderhoud registreren</span></button>
    <button class="btn big" data-act="planTask">${ICON.calendar}<span>Onderhoud plannen</span></button>
  </div>
  <section class="tiles" aria-label="Samenvatting">
    <div class="tile"><span class="tile-n">${motos.length}</span><span class="tile-l">${plural(motos.length, 'motor', 'motoren')}</span></div>
    <a class="tile t-oranje" href="#/gepland" data-filter="oranje"><span class="tile-n">${orange.length}</span><span class="tile-l">${STATUS_ICON.oranje} binnenkort</span></a>
    <a class="tile t-rood" href="#/gepland" data-filter="rood"><span class="tile-n">${red.length}</span><span class="tile-l">${STATUS_ICON.rood} nodig of te laat</span></a>
    <a class="tile" href="#/kosten"><span class="tile-n money">${fmtMoney(yearCost(year))}</span><span class="tile-l">kosten ${year}</span></a>
  </section>
  ${installPrompt && !isStandalone() ? `<div class="notice">${ICON.backup}<span>Installeer Motoronderhoud als app op dit apparaat. Dan werkt hij ook zonder internet.</span><button class="btn small primary" data-act="installApp">App installeren</button></div>` : ''}
  ${backupWarn ? `<div class="notice warn">${ICON.backup}<span>${esc(backupWarn)}</span><button class="btn small" data-act="exportJSON">Nu back-up maken</button></div>` : ''}
  ${alerts.length ? `<section class="block"><h2>Aandacht nodig</h2><div class="alerts">
    ${alerts.map(x => `<div class="alert st-${x.st.status}">${badge(x.st.status, x.st.label)}
      <div class="alert-txt"><strong>${esc(x.task.titel)}</strong> <span class="muted">— ${esc(motoName(x.m))}</span><br><span>${esc(x.st.reason)}</span></div>
      <button class="btn small" data-act="doTask" data-id="${x.task.id}">Uitvoeren</button></div>`).join('')}
    </div>${red.length + orange.length > alerts.length ? `<a class="more" href="#/gepland">Alle ${red.length + orange.length} taken bekijken</a>` : ''}</section>` : ''}
  <section class="block"><h2>Mijn motoren</h2>
  ${motos.length ? `<div class="moto-grid">${motos.map(motoCard).join('')}</div>` : empty('Je hebt nog geen actieve motoren.', `<button class="btn primary" data-act="newMoto">${ICON.plus}<span>Motor toevoegen</span></button>`)}
  </section>
  <p class="foot-note">${ICON.info}<span>De app controleert lokaal op onderhoud wanneer je hem opent. Meldingen op de achtergrond hangen af van de mogelijkheden en instellingen van je apparaat en browser.</span></p>`;
}

function motoCard(m) {
  const ms = motoStatus(m);
  const next = ms.next;
  return `<article class="card moto-card st-${ms.status}">
    <a class="moto-link" href="#/motor/${m.id}">
      <div class="moto-head">${motoPhoto(m)}
        <div class="moto-name"><h3>${esc(motoName(m))}</h3><p class="muted">${esc(motoFull(m))}${m.bouwjaar ? ' · ' + m.bouwjaar : ''}</p></div>
      </div>
      <div class="moto-status">${badge(ms.status, ms.label)}<span>${esc(ms.reason)}</span></div>
      <dl class="mini-facts">
        <div><dt>Kilometerstand</dt><dd>${fmtDist(m.actueleKilometerstand)}</dd></div>
        <div><dt>Bijgewerkt</dt><dd>${m.datumKilometerstand ? fmtDate(m.datumKilometerstand) : '–'}</dd></div>
        <div><dt>Open taken</dt><dd>${ms.tasks.length}</dd></div>
        <div><dt>Verlopen</dt><dd>${ms.red}</dd></div>
        <div class="span2"><dt>Eerstvolgend onderhoud</dt><dd>${next ? `${esc(next.task.titel)} — ${esc(next.st.reason)}` : 'Niets gepland'}</dd></div>
      </dl>
    </a>
    <div class="card-actions">
      <button class="btn small" data-act="addKm" data-moto="${m.id}">${ICON.gauge}<span>Km-stand</span></button>
      <button class="btn small" data-act="addRecord" data-moto="${m.id}">${ICON.wrench}<span>Onderhoud</span></button>
      <button class="btn small" data-act="planTask" data-moto="${m.id}">${ICON.calendar}<span>Plannen</span></button>
    </div>
  </article>`;
}

/* ======================================================================
   Mijn motoren
   ====================================================================== */
function viewMotoren() {
  const act = activeMotos();
  const arch = Data.motorcycles.filter(m => m.actief === false);
  return `${pageHead('Mijn motoren', '', `<button class="btn primary" data-act="newMoto">${ICON.plus}<span>Motor toevoegen</span></button>`)}
    ${act.length ? `<div class="moto-grid">${act.map(motoCard).join('')}</div>` : empty('Nog geen actieve motoren.')}
    ${arch.length ? `<section class="block"><h2>Gearchiveerd</h2><div class="list">${arch.map(m => `<div class="row"><a href="#/motor/${m.id}" class="row-link">${motoPhoto(m, 'small')}<span><strong>${esc(motoName(m))}</strong><br><span class="muted">${esc(motoFull(m))}${m.bouwjaar ? ' · ' + m.bouwjaar : ''}</span></span></a>
      <button class="btn small" data-act="archiveMoto" data-id="${m.id}">Weer actief maken</button></div>`).join('')}</div></section>` : ''}`;
}

/* ======================================================================
   B. Motordetail
   ====================================================================== */
function viewMotor(id) {
  const m = getMoto(id);
  if (!m) return `${pageHead('Motor niet gevonden')}${empty('Deze motor bestaat niet (meer).', '<a class="btn" href="#/motoren">Naar mijn motoren</a>')}`;
  const ms = motoStatus(m);
  const recs = Data.records.filter(r => r.motorcycleId === id).sort((a, b) => b.datum.localeCompare(a.datum));
  const total = recs.reduce((s, r) => s + (r.totaleKosten || 0), 0);
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v || '–'}</dd></div>`;
  return `<a class="back" href="#/motoren">${ICON.back}<span>Mijn motoren</span></a>
  <section class="detail-head card st-${ms.status}">
    ${motoPhoto(m, 'large')}
    <div class="detail-info">
      <h1>${esc(motoName(m))}</h1>
      <p class="muted">${esc(motoFull(m))}${m.bouwjaar ? ' · bouwjaar ' + m.bouwjaar : ''}${m.actief === false ? ' · <strong>gearchiveerd</strong>' : ''}</p>
      <div class="moto-status">${badge(ms.status, ms.label)}<span>${esc(ms.reason)}</span></div>
      <dl class="mini-facts">
        ${row('Kilometerstand', fmtDist(m.actueleKilometerstand))}
        ${row('Laatst bijgewerkt', m.datumKilometerstand ? fmtDate(m.datumKilometerstand) : '')}
        ${row('Eerstvolgend', ms.next ? esc(ms.next.task.titel) : 'Niets gepland')}
        ${row('Totale kosten', fmtMoney(total))}
      </dl>
    </div>
  </section>
  <div class="action-grid">
    <button class="btn big" data-act="addKm" data-moto="${id}">${ICON.gauge}<span>Kilometerstand bijwerken</span></button>
    <button class="btn big" data-act="addRecord" data-moto="${id}">${ICON.wrench}<span>Onderhoud registreren</span></button>
    <button class="btn big" data-act="planTask" data-moto="${id}">${ICON.calendar}<span>Onderhoud plannen</span></button>
    <button class="btn big" data-act="editMoto" data-id="${id}">${ICON.edit}<span>Motor bewerken</span></button>
    <button class="btn big" data-act="goHist" data-moto="${id}">${ICON.history}<span>Historie bekijken</span></button>
    <button class="btn big" data-act="goCost" data-moto="${id}">${ICON.euro}<span>Kosten bekijken</span></button>
  </div>
  <section class="block"><h2>Gegevens</h2><div class="card"><dl class="facts cols2">
    ${row('Merk', esc(m.merk))}${row('Model', esc(m.model))}${row('Uitvoering', esc(m.uitvoering))}${row('Bouwjaar', m.bouwjaar)}
    ${row('Bijnaam', esc(m.bijnaam))}${row('Kenteken', esc(m.kenteken))}${row('VIN / framenummer', esc(m.vin))}
  </dl>${m.notities ? `<h3 class="sub">Notities</h3><p class="pre">${esc(m.notities)}</p>` : ''}</div></section>
  <section class="block"><h2>Openstaande werkzaamheden (${ms.tasks.length})</h2>
    ${ms.tasks.length ? `<div class="task-list">${ms.tasks.map(x => taskCard(x.task, x.st, m, { showMoto: false })).join('')}</div>` : empty('Nog geen onderhoud gepland voor deze motor.', `<button class="btn" data-act="planTask" data-moto="${id}">${ICON.calendar}<span>Onderhoud plannen</span></button>`)}
  </section>
  <section class="block"><h2>Recente onderhoudshistorie</h2>
    ${recs.length ? `<div class="list">${recs.slice(0, 5).map(r => recordRow(r, { showMoto: false })).join('')}</div>${recs.length > 5 ? `<button class="more linkbtn" data-act="goHist" data-moto="${id}">Alle ${recs.length} registraties</button>` : ''}` : empty('Nog geen onderhoud geregistreerd.')}
  </section>
  <section class="block danger-zone"><h2>Beheer</h2>
    <div class="row-btns">
      <button class="btn" data-act="archiveMoto" data-id="${id}">${ICON.archive}<span>${m.actief === false ? 'Weer actief maken' : 'Archiveren'}</span></button>
      <button class="btn danger ghost" data-act="deleteMoto" data-id="${id}">${ICON.trash}<span>Definitief verwijderen</span></button>
    </div>
  </section>`;
}

/* ======================================================================
   E. Gepland onderhoud
   ====================================================================== */
function viewGepland() {
  const f = VS.plan;
  return `${pageHead('Gepland onderhoud', '', `<button class="btn primary" data-act="planTask">${ICON.plus}<span>Onderhoud plannen</span></button>`)}
  <div class="filters" id="plan-filters">
    ${fld('Motor', sel('moto', [['alle', 'Alle motoren'], ...motoOptions()], f.moto))}
    ${fld('Status', sel('status', [['open', 'Alle openstaande'], ['groen', 'Groen — in orde'], ['oranje', 'Oranje — binnenkort'], ['rood', 'Rood — nodig of te laat'], ['grijs', 'Grijs — onvoldoende gegevens'], ['verlopen', 'Verlopen'], ['voltooid', 'Voltooid'], ['alles', 'Alles, ook voltooid']], f.status))}
    ${fld('Periode', sel('periode', [['alle', 'Alle datums'], ['maand', 'Deze maand'], ['3maanden', 'Komende drie maanden']], f.periode))}
    ${fld('Sorteren op', sel('sort', [['urgentie', 'Urgentie'], ['datum', 'Datum'], ['km', 'Kilometerstand'], ['motor', 'Motor'], ['categorie', 'Categorie']], f.sort))}
  </div>
  <div id="plan-list"></div>`;
}
function renderPlanList() {
  const f = VS.plan;
  const today = todayISO();
  const monthEnd = addDays(addMonths(today.slice(0, 8) + '01', 1), -1);
  const in3 = addMonths(today, 3);
  let items = Data.tasks.map(t => { const m = getMoto(t.motorcycleId); return { task: t, m, st: taskStatus(t, m) }; })
    .filter(x => x.m && (x.m.actief !== false || f.moto === x.m.id));
  if (f.moto !== 'alle') items = items.filter(x => x.task.motorcycleId === f.moto);
  if (f.status === 'open') items = items.filter(x => !x.task.voltooid);
  else if (f.status === 'voltooid') items = items.filter(x => x.task.voltooid);
  else if (f.status === 'verlopen') items = items.filter(x => !x.task.voltooid && ((isNum(x.st.daysLeft) && x.st.daysLeft < 0) || (isNum(x.st.kmLeft) && x.st.kmLeft < 0)));
  else if (f.status !== 'alles') items = items.filter(x => x.st.status === f.status);
  if (f.periode === 'maand') items = items.filter(x => x.task.volgendeDatum && x.task.volgendeDatum.slice(0, 7) === today.slice(0, 7) && x.task.volgendeDatum <= monthEnd);
  if (f.periode === '3maanden') items = items.filter(x => x.task.volgendeDatum && x.task.volgendeDatum >= today && x.task.volgendeDatum <= in3);
  const by = {
    urgentie: urgencyCompare,
    datum: (a, b) => (a.task.volgendeDatum || '9999').localeCompare(b.task.volgendeDatum || '9999'),
    km: (a, b) => (a.st.kmLeft ?? Infinity) - (b.st.kmLeft ?? Infinity),
    motor: (a, b) => motoName(a.m).localeCompare(motoName(b.m), 'nl') || urgencyCompare(a, b),
    categorie: (a, b) => catName(a.task.categorieId).localeCompare(catName(b.task.categorieId), 'nl') || urgencyCompare(a, b)
  }[f.sort];
  items.sort(by);
  $('#plan-list').innerHTML = `<p class="count">${items.length} ${plural(items.length, 'taak', 'taken')}${f.periode !== 'alle' ? ' (alleen taken met een datum)' : ''}</p>` +
    (items.length ? `<div class="task-list">${items.map(x => taskCard(x.task, x.st, x.m)).join('')}</div>` : empty('Geen taken gevonden met deze filters.'));
}

/* ======================================================================
   F. Onderhoudshistorie
   ====================================================================== */
function viewHistorie() {
  const f = VS.hist;
  const garages = [...new Set(Data.records.map(r => r.uitvoerderNaam).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  return `${pageHead('Onderhoudshistorie', '', `<button class="btn primary" data-act="addRecord">${ICON.plus}<span>Onderhoud registreren</span></button>`)}
  <div class="filters wide" id="hist-filters">
    ${fld('Zoeken', inp('q', f.q, 'type="search" placeholder="Zoekwoord, onderdeel, notitie…" autocomplete="off"'), { cls: 'span2' })}
    ${fld('Motor', sel('moto', [['alle', 'Alle motoren'], ...Data.motorcycles.map(m => [m.id, motoName(m)])], f.moto))}
    ${fld('Categorie', sel('cat', [['alle', 'Alle categorieën'], ...catOptions().filter(c => c[0] !== '__new')], f.cat))}
    ${fld('Uitgevoerd door', sel('type', [['alle', 'Iedereen'], ['zelf', 'Zelf uitgevoerd'], ['garage', 'Garage']], f.type))}
    ${fld('Garage', sel('garage', [['', 'Alle garages'], ...garages.map(g => [g, g])], f.garage))}
    ${fld('Van', inp('van', f.van, 'type="date"'))}
    ${fld('Tot en met', inp('tot', f.tot, 'type="date"'))}
    ${fld('Kosten vanaf', inp('min', f.min, 'inputmode="decimal" placeholder="€"'))}
    ${fld('Kosten tot', inp('max', f.max, 'inputmode="decimal" placeholder="€"'))}
  </div>
  <div class="row-btns"><button class="btn small ghost" data-act="resetHist">Filters wissen</button></div>
  <div id="hist-list"></div>`;
}
function filteredRecords(f) {
  const q = f.q.toLowerCase();
  const min = parseNum(f.min), max = parseNum(f.max);
  return Data.records.filter(r => {
    if (f.moto !== 'alle' && r.motorcycleId !== f.moto) return false;
    if (f.cat !== 'alle' && r.categorieId !== f.cat) return false;
    if (f.type !== 'alle' && r.uitvoerderType !== f.type) return false;
    if (f.garage && r.uitvoerderNaam !== f.garage) return false;
    if (f.van && r.datum < f.van) return false;
    if (f.tot && r.datum > f.tot) return false;
    if (isNum(min) && (r.totaleKosten || 0) < min) return false;
    if (isNum(max) && (r.totaleKosten || 0) > max) return false;
    if (q) {
      const hay = [r.titel, r.omschrijving, r.notities, r.uitvoerderNaam, catName(r.categorieId), motoName(getMoto(r.motorcycleId)), ...(r.onderdelen || []).flatMap(p => [p.naam, p.onderdeelnummer])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => b.datum.localeCompare(a.datum) || (b.aangemaaktOp || '').localeCompare(a.aangemaaktOp || ''));
}
function renderHistList() {
  const list = filteredRecords(VS.hist);
  const total = list.reduce((s, r) => s + (r.totaleKosten || 0), 0);
  $('#hist-list').innerHTML = `<p class="count">${list.length} ${plural(list.length, 'registratie', 'registraties')} · totaal ${fmtMoney(total)}</p>` +
    (list.length ? `<div class="list">${list.map(r => recordRow(r)).join('')}</div>` : empty(Data.records.length ? 'Geen registraties gevonden met deze filters.' : 'Nog geen onderhoud geregistreerd.'));
}

/* ======================================================================
   Kilometerstanden
   ====================================================================== */
function viewKm() {
  const motos = Data.motorcycles;
  if (!motos.length) return `${pageHead('Kilometerstanden')}${empty('Voeg eerst een motor toe.')}`;
  if (!VS.km.moto || !getMoto(VS.km.moto)) VS.km.moto = (activeMotos()[0] || motos[0]).id;
  const m = getMoto(VS.km.moto);
  const list = Data.mileage.filter(e => e.motorcycleId === m.id).sort((a, b) => b.datum.localeCompare(a.datum) || (b.aangemaaktOp || '').localeCompare(a.aangemaaktOp || ''));
  let avg = '';
  if (list.length >= 2) {
    const first = list[list.length - 1], last = list[0];
    const days = diffDays(first.datum, last.datum);
    if (days > 0) avg = `Gemiddeld ${fmtNum(Math.round((last.kilometerstand - first.kilometerstand) / days * 30.44))} ${unit()} per maand sinds ${fmtDate(first.datum)}.`;
  }
  return `${pageHead('Kilometerstanden', '', `<button class="btn primary" data-act="addKm" data-moto="${m.id}">${ICON.plus}<span>Stand toevoegen</span></button>`)}
  <div class="filters" id="km-filters">${fld('Motor', sel('moto', motos.map(x => [x.id, motoName(x) + (x.actief === false ? ' (gearchiveerd)' : '')]), m.id))}</div>
  <div class="card km-summary"><div><span class="muted">Actuele stand</span><strong>${fmtDist(m.actueleKilometerstand)}</strong></div><div><span class="muted">Laatst bijgewerkt</span><strong>${m.datumKilometerstand ? fmtDate(m.datumKilometerstand) : '–'}</strong></div>${avg ? `<p class="muted">${avg}</p>` : ''}</div>
  ${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Datum</th><th class="num">Stand</th><th class="num">Verschil</th><th>Notitie</th><th></th></tr></thead><tbody>
    ${list.map((e, i) => { const prev = list[i + 1]; const d = prev ? e.kilometerstand - prev.kilometerstand : null;
      return `<tr${e.afwijkingGeaccepteerd ? ' class="flag"' : ''}><td>${fmtDate(e.datum)}</td><td class="num">${fmtDist(e.kilometerstand)}</td><td class="num">${d === null ? '–' : (d >= 0 ? '+' : '') + fmtNum(d)}</td><td>${esc(e.notitie)}</td>
      <td><button class="icon-btn danger" data-act="deleteKm" data-id="${e.id}" aria-label="Verwijderen" title="Verwijderen">${ICON.trash}</button></td></tr>`; }).join('')}
  </tbody></table></div>` : empty('Nog geen kilometerstanden geregistreerd voor deze motor.')}`;
}

/* ======================================================================
   G. Kosten
   ====================================================================== */
function barsH(items, { money = true } = {}) {
  const max = Math.max(...items.map(i => i.v), 0.01);
  return `<div class="bars">${items.map(i => `<div class="bar-row"><span class="bar-l">${esc(i.l)}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.max(1, i.v / max * 100).toFixed(1)}%;${i.c ? 'background:' + i.c : ''}"></span></span><span class="bar-v">${money ? fmtMoney(i.v) : i.v}</span></div>`).join('')}</div>`;
}
function viewKosten() {
  const f = VS.cost;
  const recs = Data.records.filter(r => f.moto === 'alle' || r.motorcycleId === f.moto);
  const sum = (arr, k = 'totaleKosten') => arr.reduce((s, r) => s + (r[k] || 0), 0);
  const total = sum(recs);
  const year = new Date().getFullYear();
  // gemiddelde per maand: van de eerste registratie t/m deze maand
  let perMonth = 0, months = 0;
  if (recs.length) {
    const first = recs.map(r => r.datum).sort()[0];
    const [fy, fm] = first.split('-').map(Number); const now = new Date();
    months = (now.getFullYear() - fy) * 12 + (now.getMonth() + 1 - fm) + 1;
    perMonth = total / Math.max(1, months);
  }
  const byYear = {}; recs.forEach(r => { const y = r.datum.slice(0, 4); byYear[y] = (byYear[y] || 0) + (r.totaleKosten || 0); });
  const years = Object.keys(byYear).sort();
  const yMax = Math.max(...Object.values(byYear), 0.01);
  const byCat = {}; recs.forEach(r => { byCat[r.categorieId] = (byCat[r.categorieId] || 0) + (r.totaleKosten || 0); });
  const catItems = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ l: catName(id), v, c: catById(id)?.kleur }));
  const motoItems = Data.motorcycles.map(m => ({ l: motoName(m), v: sum(Data.records.filter(r => r.motorcycleId === m.id)) })).filter(i => i.v > 0).sort((a, b) => b.v - a.v);
  const mat = sum(recs, 'materiaalkosten'), arb = sum(recs, 'arbeidskosten'), ov = sum(recs, 'overigeKosten');
  const pct = v => total > 0 ? (v / total * 100).toFixed(1) : 0;
  const recent = recs.filter(r => r.totaleKosten > 0).sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8);
  return `${pageHead('Kosten')}
  <div class="filters" id="cost-filters">${fld('Motor', sel('moto', [['alle', 'Alle motoren'], ...Data.motorcycles.map(m => [m.id, motoName(m)])], f.moto))}</div>
  ${!recs.length ? empty('Nog geen kosten geregistreerd. Kosten voer je in bij “Onderhoud registreren”.') : `
  <section class="tiles">
    <div class="tile"><span class="tile-n money">${fmtMoney(total)}</span><span class="tile-l">totaal</span></div>
    <div class="tile"><span class="tile-n money">${fmtMoney(sum(recs.filter(r => r.datum.startsWith(String(year)))))}</span><span class="tile-l">in ${year}</span></div>
    <div class="tile"><span class="tile-n money">${fmtMoney(perMonth)}</span><span class="tile-l">gemiddeld per maand (${months} mnd)</span></div>
    <div class="tile"><span class="tile-n">${recs.length}</span><span class="tile-l">registraties</span></div>
  </section>
  <div class="chart-grid">
    <section class="card"><h2>Kosten per jaar</h2>
      <div class="vbars" role="img" aria-label="Kosten per jaar">${years.map(y => `<div class="vbar"><span class="vbar-v">${fmtMoney(byYear[y])}</span><span class="vbar-fill" style="height:${Math.max(2, byYear[y] / yMax * 100).toFixed(1)}%"></span><span class="vbar-l">${y}</span></div>`).join('')}</div>
    </section>
    <section class="card"><h2>Materiaal en arbeid</h2>
      <div class="split" role="img" aria-label="Verdeling materiaal, arbeid en overig">
        <span class="sp-mat" style="width:${pct(mat)}%"></span><span class="sp-arb" style="width:${pct(arb)}%"></span><span class="sp-ov" style="width:${pct(ov)}%"></span>
      </div>
      <ul class="legend"><li><i class="sp-mat"></i>Materiaal <strong>${fmtMoney(mat)}</strong> (${pct(mat)}%)</li><li><i class="sp-arb"></i>Arbeid <strong>${fmtMoney(arb)}</strong> (${pct(arb)}%)</li><li><i class="sp-ov"></i>Overig <strong>${fmtMoney(ov)}</strong> (${pct(ov)}%)</li></ul>
    </section>
    <section class="card"><h2>Kosten per categorie</h2>${catItems.length ? barsH(catItems) : '<p class="muted">Geen kosten.</p>'}</section>
    ${f.moto === 'alle' ? `<section class="card"><h2>Kosten per motor</h2>${motoItems.length ? barsH(motoItems) : '<p class="muted">Geen kosten.</p>'}</section>` : ''}
  </div>
  <section class="block"><h2>Recente uitgaven</h2><div class="list">${recent.map(r => recordRow(r, { showMoto: f.moto === 'alle' })).join('')}</div></section>`}`;
}

/* ======================================================================
   Back-up en export
   ====================================================================== */
function viewBackup() {
  const st = settings();
  return `${pageHead('Back-up en export')}
  <div class="notice">${ICON.shield}<span>Je gegevens staan alleen op <strong>dit apparaat</strong>, in deze browser. Er is geen automatische synchronisatie tussen je MacBook en je telefoon. Een back-up is de enige manier om je gegevens veilig te stellen of over te zetten.</span></div>
  <section class="card block"><h2>Volledige back-up</h2>
    <p>Laatste back-up: <strong>${st.laatsteBackupDatum ? fmtDate(st.laatsteBackupDatum.slice(0, 10)) : 'nog nooit'}</strong></p>
    <p class="muted">Eén JSON-bestand met alle motoren, kilometerstanden, onderhoud, planning, categorieën, instellingen en foto’s. Bewaar het op een veilige plek buiten dit apparaat, bijvoorbeeld een USB-stick of externe schijf. Zet back-ups nooit in de GitHub-repository van de app.</p>
    <div class="row-btns">
      <button class="btn primary" data-act="exportJSON">${ICON.backup}<span>Back-up downloaden</span></button>
      <label class="btn">${ICON.upload}<span>Back-up terugzetten</span><input type="file" accept=".json,application/json" id="import-file" hidden></label>
    </div>
  </section>
  <section class="card block"><h2>CSV-export (voor Excel of Numbers)</h2>
    <p class="muted">Losse tabellen met Nederlandse kolomnamen, gescheiden door puntkomma’s.</p>
    <div class="row-btns wrap">
      <button class="btn" data-act="csv" data-type="motoren">Motoren</button>
      <button class="btn" data-act="csv" data-type="kilometerstanden">Kilometerstanden</button>
      <button class="btn" data-act="csv" data-type="onderhoud">Onderhoudshistorie</button>
      <button class="btn" data-act="csv" data-type="gepland">Geplande werkzaamheden</button>
      <button class="btn" data-act="csv" data-type="kosten">Kosten</button>
    </div>
  </section>
  <section class="card block"><h2>Gegevens overzetten naar een ander apparaat</h2>
    <ol class="steps"><li>Maak hier een back-up.</li><li>Zet het bestand op het andere apparaat (USB-kabel, Quick Share / Nearby Share, of e-mail aan jezelf).</li><li>Open daar de app, ga naar <em>Back-up en export</em> en kies <em>Back-up terugzetten</em>.</li><li>Kies <em>Volledig vervangen</em> als het andere apparaat nog leeg is, of <em>Samenvoegen</em> om beide te combineren.</li></ol>
  </section>`;
}

/* ======================================================================
   H. Instellingen
   ====================================================================== */
function viewInstellingen() {
  const st = settings();
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const permText = { granted: 'Toegestaan', denied: 'Geblokkeerd in de browserinstellingen', default: 'Nog niet gevraagd', unsupported: 'Niet ondersteund door deze browser' }[perm];
  return `${pageHead('Instellingen')}
  <section class="card block" id="set-form"><h2>Waarschuwingen en weergave</h2>
    <div class="grid2">
      ${fld('Waarschuwen vanaf (dagen vooraf)', inp('standaardWaarschuwingDagen', st.standaardWaarschuwingDagen, 'type="number" inputmode="numeric" min="0" step="1"'), { hint: 'Oranje zodra onderhoud binnen dit aantal dagen nodig is.' })}
      ${fld('Waarschuwen vanaf (' + unit() + ' vooraf)', inp('standaardWaarschuwingKilometers', st.standaardWaarschuwingKilometers, 'type="number" inputmode="numeric" min="0" step="1"'), { hint: 'Oranje zodra onderhoud binnen deze afstand nodig is.' })}
      ${fld('Valuta', sel('valuta', [['EUR', 'Euro (€)'], ['USD', 'Dollar ($)'], ['GBP', 'Pond (£)'], ['CHF', 'Zwitserse frank']], st.valuta))}
      ${fld('Datumnotatie', sel('datumnotatie', [['nl', 'Nederlands (27-11-2026)'], ['iso', 'Internationaal (2026-11-27)']], st.datumnotatie))}
      ${fld('Afstandseenheid', sel('afstandseenheid', [['km', 'Kilometer'], ['mi', 'Mijl']], st.afstandseenheid), { hint: 'Alleen het label verandert. Ingevoerde waarden worden niet omgerekend.' })}
      ${fld('Thema', sel('thema', [['donker', 'Donker'], ['licht', 'Licht'], ['systeem', 'Volg apparaat']], st.thema))}
    </div>
  </section>
  <section class="card block"><h2>App installeren</h2>${installHelpHtml()}</section>
  <section class="card block"><h2>Meldingen</h2>
    <p>De app controleert lokaal op onderhoud wanneer je hem opent. Meldingen op de achtergrond hangen af van de mogelijkheden en instellingen van je apparaat en browser.</p>
    <p class="muted">Zonder server kan de app je niet betrouwbaar waarschuwen als hij helemaal gesloten is. Als je meldingen toestaat, krijg je bij het openen maximaal één melding per dag als er onderhoud nodig is. Op je Android-telefoon werkt dit het best als de app geïnstalleerd is. Zet in Android eventueel batterijbesparing voor Chrome uit als meldingen niet verschijnen.</p>
    <p>Status: <strong>${permText}</strong></p>
    ${perm === 'default' || (perm === 'granted' && !st.notificatiesToegestaan) ? `<button class="btn" data-act="requestNotif">${ICON.bell}<span>Meldingen toestaan</span></button>` : ''}
    ${perm === 'granted' && st.notificatiesToegestaan ? `<div class="row-btns"><button class="btn" data-act="testNotif">${ICON.bell}<span>Testmelding</span></button><button class="btn ghost" data-act="disableNotif">Meldingen uitzetten</button></div>` : ''}
  </section>
  <section class="card block"><h2>Categorieën</h2>
    <div class="cat-list">${[...Data.categories].sort((a, b) => a.naam.localeCompare(b.naam, 'nl')).map(c => `<div class="cat-item"><i style="background:${esc(c.kleur || '#888')}"></i><span>${esc(c.icoon || '')} ${esc(c.naam)}</span>
      <button class="icon-btn" data-act="editCat" data-id="${c.id}" aria-label="Wijzigen">${ICON.edit}</button>
      ${c.id === 'cat-overige' ? '' : `<button class="icon-btn danger" data-act="deleteCat" data-id="${c.id}" aria-label="Verwijderen">${ICON.trash}</button>`}</div>`).join('')}</div>
    <button class="btn" data-act="newCat">${ICON.plus}<span>Categorie toevoegen</span></button>
  </section>
  <section class="card block"><h2>Lokale opslag en privacy</h2>
    <ul class="checks">
      <li>Alle gegevens worden lokaal op dit apparaat opgeslagen.</li>
      <li>Er wordt niets naar een externe server verstuurd. Geen account, geen tracking, geen advertenties.</li>
      <li>Verwijderen van browsergegevens (geschiedenis, websitegegevens) kan ook je appgegevens verwijderen.</li>
      <li>Regelmatige back-ups worden aanbevolen.</li>
      <li>Gegevens worden niet automatisch tussen apparaten gesynchroniseerd.</li>
    </ul>
    <p id="storage-info" class="muted">Opslaginformatie wordt geladen…</p>
  </section>
  <section class="card block"><h2>Overig</h2>
    <div class="row-btns wrap">
      <button class="btn" data-act="wizard">Introductie opnieuw starten</button>
      <button class="btn" data-act="toggleDemo">${isDemo() ? 'Demonstratiemodus verlaten' : 'Demonstratiemodus openen'}</button>
    </div>
    <p class="muted">De demonstratiemodus gebruikt een aparte database met duidelijk herkenbare voorbeeldgegevens. Je echte gegevens blijven onaangeroerd.</p>
  </section>
  <section class="card block danger-zone"><h2>Alle gegevens verwijderen</h2>
    <p>Wist ${isDemo() ? 'alle demonstratiegegevens' : 'al je motoren, kilometerstanden, onderhoud en instellingen'} op dit apparaat. Dit kan niet ongedaan worden gemaakt.</p>
    <button class="btn danger" data-act="wipeAll">${ICON.trash}<span>Alle gegevens verwijderen</span></button>
  </section>
  <p class="foot-note">Motoronderhoud versie ${APP_VERSION}</p>`;
}

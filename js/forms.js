'use strict';
/* ==========================================================================
   forms.js — invoerschermen (motor, kilometerstand, onderhoud, planning)
   ========================================================================== */

/* ---------- Kleine hulpfuncties voor gegevens ---------- */
const getMoto = id => Data.motorcycles.find(m => m.id === id);
const activeMotos = () => Data.motorcycles.filter(m => m.actief !== false).sort((a, b) => (a.aangemaaktOp || '').localeCompare(b.aangemaaktOp || ''));
const motoFull = m => m ? [m.merk, m.model, m.uitvoering].filter(Boolean).join(' ') : 'Onbekende motor';
const motoName = m => m ? (m.bijnaam || motoFull(m)) : 'Onbekende motor';
const catById = id => Data.categories.find(c => c.id === id);
const catName = id => { const c = catById(id); return c ? c.naam : 'Overige'; };
const catLabel = id => { const c = catById(id); return c ? `${c.icoon ? c.icoon + ' ' : ''}${c.naam}` : 'Overige'; };
const moneyIn = n => isNum(n) && n !== 0 ? String(n).replace('.', ',') : '';

function motoOptions(includeArchivedId) {
  return [...Data.motorcycles].sort((a, b) => (a.aangemaaktOp || '').localeCompare(b.aangemaaktOp || ''))
    .filter(m => m.actief !== false || m.id === includeArchivedId)
    .map(m => [m.id, motoName(m) + (m.bijnaam ? ` (${motoFull(m)})` : '')]);
}
function catOptions() {
  const list = [...Data.categories].sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
  return [...list.map(c => [c.id, (c.icoon ? c.icoon + ' ' : '') + c.naam]), ['__new', '+ Nieuwe categorie…']];
}
/** Laat “+ Nieuwe categorie…” in een keuzelijst direct een nieuwe categorie aanmaken. */
function bindCategorySelect(selectEl) {
  let prev = selectEl.value;
  selectEl.addEventListener('change', () => {
    if (selectEl.value !== '__new') { prev = selectEl.value; return; }
    selectEl.value = prev;
    openCategoryForm({
      onSaved: cat => {
        selectEl.innerHTML = catOptions().map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
        selectEl.value = cat.id; prev = cat.id;
        selectEl.dispatchEvent(new Event('change'));
      }
    });
  });
}

/** Zet de actuele kilometerstand van een motor gelijk aan de meest recente registratie. */
async function recomputeKm(motoId) {
  const m = getMoto(motoId);
  if (!m) return;
  const entries = Data.mileage.filter(e => e.motorcycleId === motoId)
    .sort((a, b) => b.datum.localeCompare(a.datum) || (b.aangemaaktOp || '').localeCompare(a.aangemaaktOp || ''));
  const latest = entries[0];
  const km = latest ? latest.kilometerstand : null;
  const date = latest ? latest.datum : null;
  if (m.actueleKilometerstand !== km || m.datumKilometerstand !== date) {
    await Data.save('motorcycles', { ...m, actueleKilometerstand: km, datumKilometerstand: date });
  }
}

/* ======================================================================
   Motor toevoegen / bewerken
   ====================================================================== */
function openMotoForm(id) {
  const m = id ? getMoto(id) : null;
  let foto = m ? m.foto || null : null;
  const year = new Date().getFullYear();
  const body = `<form class="form" novalidate>
    <div class="form-errors" hidden></div>
    <div class="photo-edit">
      <div class="photo-preview" id="photo-prev">${foto ? `<img src="${foto}" alt="Foto van de motor">` : ICON.bike}</div>
      <div class="photo-btns">
        <label class="btn small">${ICON.camera}<span>Foto kiezen</span><input type="file" accept="image/*" id="photo-in" hidden></label>
        <button type="button" class="btn small ghost" id="photo-rm" ${foto ? '' : 'hidden'}>Foto verwijderen</button>
        <small class="hint">De foto wordt verkleind en alleen op dit apparaat bewaard.</small>
      </div>
    </div>
    <div class="grid2">
      ${fld('Merk', inp('merk', m?.merk, 'required autocomplete="off"'), { req: true })}
      ${fld('Model', inp('model', m?.model, 'required autocomplete="off"'), { req: true })}
      ${fld('Uitvoering', inp('uitvoering', m?.uitvoering, 'autocomplete="off" placeholder="bijv. FLHTCU"'))}
      ${fld('Bouwjaar', inp('bouwjaar', m?.bouwjaar, `type="number" inputmode="numeric" min="1885" max="${year + 1}"`))}
      ${fld('Bijnaam', inp('bijnaam', m?.bijnaam, 'autocomplete="off"'))}
      ${fld('Kenteken', inp('kenteken', m?.kenteken, 'autocomplete="off" autocapitalize="characters"'))}
      ${fld('VIN / framenummer', inp('vin', m?.vin, 'autocomplete="off" autocapitalize="characters"'), { cls: 'span2' })}
      ${!m ? fld('Huidige kilometerstand', inp('km', '', 'type="number" inputmode="numeric" min="0" step="1"'), { hint: 'Optioneel. Je kunt dit ook later invullen.' }) : ''}
    </div>
    ${fld('Notities', txt('notities', m?.notities))}
    ${m ? `<label class="check"><input type="checkbox" name="actief" ${m.actief !== false ? 'checked' : ''}> Actief (uitvinken = archiveren)</label>` : ''}
  </form>`;
  const modal = openModal({
    title: m ? 'Motor bewerken' : 'Motor toevoegen', body,
    footer: `<button class="btn" data-close>Annuleren</button><button class="btn primary" data-save>Opslaan</button>`
  });
  const el = modal.el;
  $('#photo-in', el).addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      foto = await readImage(f);
      $('#photo-prev', el).innerHTML = `<img src="${foto}" alt="Foto van de motor">`;
      $('#photo-rm', el).hidden = false;
    } catch (err) { toast(err.message, 'error'); }
    e.target.value = '';
  });
  $('#photo-rm', el).addEventListener('click', () => { foto = null; $('#photo-prev', el).innerHTML = ICON.bike; $('#photo-rm', el).hidden = true; });
  $('[data-save]', el).addEventListener('click', async () => {
    const v = formValues($('form', el));
    const errors = [];
    if (!v.merk) errors.push({ field: 'merk', msg: 'Vul het merk in.' });
    if (!v.model) errors.push({ field: 'model', msg: 'Vul het model in.' });
    const bj = parseNum(v.bouwjaar);
    if (bj !== null && (Number.isNaN(bj) || bj < 1885 || bj > year + 1 || !Number.isInteger(bj))) errors.push({ field: 'bouwjaar', msg: `Vul een bouwjaar in tussen 1885 en ${year + 1}.` });
    const km = !m ? parseNum(v.km) : null;
    if (!m && km !== null && (Number.isNaN(km) || km < 0)) errors.push({ field: 'km', msg: 'De kilometerstand moet een positief getal zijn.' });
    showFormErrors(el, errors);
    if (errors.length) return;
    const obj = {
      ...(m || { id: uid(), actueleKilometerstand: null, datumKilometerstand: null }),
      merk: v.merk, model: v.model, uitvoering: v.uitvoering, bouwjaar: bj, bijnaam: v.bijnaam,
      kenteken: v.kenteken.toUpperCase(), vin: v.vin.toUpperCase(), notities: v.notities, foto,
      actief: m ? v.actief : true
    };
    try {
      const saved = await Data.save('motorcycles', obj);
      if (!m && km !== null) {
        await Data.save('mileage', { id: uid(), motorcycleId: saved.id, datum: todayISO(), kilometerstand: Math.round(km), notitie: 'Beginstand' });
        await recomputeKm(saved.id);
      }
      modal.close();
      toast(m ? 'Motor opgeslagen.' : 'Motor toegevoegd.');
      refresh();
    } catch (e) { toast(friendlyError(e), 'error'); }
  });
}

async function deleteMoto(id) {
  const m = getMoto(id);
  if (!m) return;
  const n = { r: Data.records.filter(x => x.motorcycleId === id).length, k: Data.mileage.filter(x => x.motorcycleId === id).length, t: Data.tasks.filter(x => x.motorcycleId === id).length };
  const ok = await confirmBox(
    `Je verwijdert <strong>${esc(motoName(m))}</strong> definitief, inclusief ${n.r} onderhoudsregistraties, ${n.k} kilometerstanden en ${n.t} geplande werkzaamheden.<br><br>Wil je de historie bewaren? Kies dan liever <em>Archiveren</em>.`,
    { title: 'Motor definitief verwijderen?', ok: 'Definitief verwijderen', danger: true });
  if (!ok) return;
  try {
    await Data.removeMany({
      motorcycles: [id],
      records: Data.records.filter(x => x.motorcycleId === id).map(x => x.id),
      mileage: Data.mileage.filter(x => x.motorcycleId === id).map(x => x.id),
      tasks: Data.tasks.filter(x => x.motorcycleId === id).map(x => x.id)
    });
    toast('Motor verwijderd.');
    location.hash = '#/motoren';
    refresh();
  } catch (e) { toast(friendlyError(e, 'De motor kon niet worden verwijderd. Probeer het opnieuw.'), 'error'); }
}

async function toggleArchive(id) {
  const m = getMoto(id);
  if (!m) return;
  try {
    await Data.save('motorcycles', { ...m, actief: m.actief === false });
    toast(m.actief === false ? 'Motor is weer actief.' : 'Motor gearchiveerd. De historie blijft bewaard.');
    refresh();
  } catch (e) { toast(friendlyError(e), 'error'); }
}

/* ======================================================================
   Kilometerstand registreren
   ====================================================================== */

/** Kijkt of een nieuwe stand logisch past tussen eerdere en latere registraties. */
function checkKmOrder(motoId, datum, km, ignoreId) {
  const list = Data.mileage.filter(e => e.motorcycleId === motoId && e.id !== ignoreId);
  const prev = list.filter(e => e.datum <= datum).sort((a, b) => b.datum.localeCompare(a.datum) || (b.aangemaaktOp || '').localeCompare(a.aangemaaktOp || ''))[0];
  const next = list.filter(e => e.datum > datum).sort((a, b) => a.datum.localeCompare(b.datum) || (a.aangemaaktOp || '').localeCompare(b.aangemaaktOp || ''))[0];
  if (prev && km < prev.kilometerstand) return `De nieuwe stand (<strong>${fmtDist(km)}</strong>) is lager dan de vorige registratie: <strong>${fmtDist(prev.kilometerstand)}</strong> op ${fmtDate(prev.datum)}.`;
  if (next && km > next.kilometerstand) return `De stand (<strong>${fmtDist(km)}</strong>) is hoger dan een latere registratie: <strong>${fmtDist(next.kilometerstand)}</strong> op ${fmtDate(next.datum)}.`;
  return null;
}

function openKmForm({ motoId } = {}) {
  const motos = activeMotos();
  if (!motos.length) { toast('Voeg eerst een motor toe.', 'warn'); return; }
  const mId = motoId || motos[0].id;
  const cur = getMoto(mId);
  const body = `<form class="form" novalidate>
    <div class="form-errors" hidden></div>
    ${fld('Motor', sel('motorcycleId', motoOptions(mId), mId), { req: true })}
    <p class="hint" id="km-cur">${curKmText(cur)}</p>
    <div class="grid2">
      ${fld('Datum', inp('datum', todayISO(), `type="date" max="${todayISO()}"`), { req: true })}
      ${fld('Nieuwe kilometerstand (' + unit() + ')', inp('kilometerstand', '', 'type="number" inputmode="numeric" min="0" step="1" placeholder="bijv. 52450"'), { req: true })}
    </div>
    ${fld('Notitie', inp('notitie', '', 'autocomplete="off" placeholder="Optioneel"'))}
  </form>`;
  const modal = openModal({ title: 'Kilometerstand bijwerken', body, footer: `<button class="btn" data-close>Annuleren</button><button class="btn primary" data-save>Opslaan</button>` });
  const el = modal.el;
  $('[name=motorcycleId]', el).addEventListener('change', e => { $('#km-cur', el).innerHTML = curKmText(getMoto(e.target.value)); });
  const save = async () => {
    const v = formValues($('form', el));
    const errors = [];
    const km = parseNum(v.kilometerstand);
    if (!isValidISODate(v.datum)) errors.push({ field: 'datum', msg: 'Vul een geldige datum in.' });
    else if (v.datum > todayISO()) errors.push({ field: 'datum', msg: 'De datum mag niet in de toekomst liggen.' });
    if (km === null) errors.push({ field: 'kilometerstand', msg: 'Vul de kilometerstand in.' });
    else if (Number.isNaN(km) || km < 0) errors.push({ field: 'kilometerstand', msg: 'De kilometerstand moet een positief getal zijn.' });
    else if (km > 2000000) errors.push({ field: 'kilometerstand', msg: 'Deze kilometerstand lijkt onrealistisch hoog.' });
    showFormErrors(el, errors);
    if (errors.length) return;
    let notitie = v.notitie;
    let afwijking = false;
    const conflict = checkKmOrder(v.motorcycleId, v.datum, Math.round(km));
    if (conflict) {
      const choice = await chooseBox(conflict + '<br><br>Wat wil je doen?', [
        { v: 'fix', t: 'Invoer corrigeren', cls: 'primary' },
        { v: 'accept', t: 'Bewust accepteren met reden' },
        { v: 'cancel', t: 'Registratie annuleren', cls: 'ghost' }
      ], { title: 'Onlogische kilometerstand' });
      if (choice === 'cancel') { modal.close(); return; }
      if (choice !== 'accept') { $('[name=kilometerstand]', el).focus(); return; }
      const reason = await promptBox('Reden opgeven', 'Waarom klopt deze stand toch?', { placeholder: 'bijv. teller vervangen, eerdere invoer was fout' });
      if (!reason) return;
      notitie = (notitie ? notitie + ' — ' : '') + 'Bewust geaccepteerd: ' + reason;
      afwijking = true;
    }
    try {
      await Data.save('mileage', { id: uid(), motorcycleId: v.motorcycleId, datum: v.datum, kilometerstand: Math.round(km), notitie, afwijkingGeaccepteerd: afwijking });
      await recomputeKm(v.motorcycleId);
      modal.close();
      const ms = motoStatus(getMoto(v.motorcycleId));
      toast(ms.red ? `Opgeslagen. Let op: ${ms.reason}` : ms.orange ? `Opgeslagen. ${ms.reason}` : 'Kilometerstand opgeslagen.', ms.red || ms.orange ? 'warn' : 'ok');
      refresh();
    } catch (e) { toast(friendlyError(e), 'error'); }
  };
  $('[data-save]', el).addEventListener('click', save);
  $('form', el).addEventListener('submit', e => { e.preventDefault(); save(); });
}
function curKmText(m) {
  if (!m) return '';
  return isNum(m.actueleKilometerstand) ? `Laatst geregistreerd: <strong>${fmtDist(m.actueleKilometerstand)}</strong> op ${fmtDate(m.datumKilometerstand)}.` : 'Er is nog geen kilometerstand geregistreerd.';
}

async function deleteKm(id) {
  const e = Data.mileage.find(x => x.id === id);
  if (!e) return;
  if (!await confirmBox(`Kilometerstand ${fmtDist(e.kilometerstand)} van ${fmtDate(e.datum)} verwijderen?`, { ok: 'Verwijderen', danger: true })) return;
  try { await Data.remove('mileage', id); await recomputeKm(e.motorcycleId); toast('Kilometerstand verwijderd.'); refresh(); }
  catch (err) { toast(friendlyError(err), 'error'); }
}

/* ======================================================================
   Onderhoud registreren (uitgevoerd werk)
   ====================================================================== */
function partRowHtml(p = {}) {
  return `<div class="part-row">
    <input data-p="naam" placeholder="Onderdeel" value="${esc(p.naam)}" aria-label="Onderdeel">
    <input data-p="onderdeelnummer" placeholder="Onderdeelnummer" value="${esc(p.onderdeelnummer)}" aria-label="Onderdeelnummer">
    <input data-p="aantal" type="text" inputmode="decimal" placeholder="Aantal" value="${esc(p.aantal ?? '')}" aria-label="Aantal">
    <button type="button" class="icon-btn" data-rm-part aria-label="Onderdeel verwijderen">${ICON.trash}</button>
  </div>`;
}

function openRecordForm({ id = null, motoId = null, taskId = null, copyFrom = null } = {}) {
  const existing = id ? Data.records.find(r => r.id === id) : null;
  const src = existing || (copyFrom ? Data.records.find(r => r.id === copyFrom) : null) || {};
  const task = taskId ? Data.tasks.find(t => t.id === taskId) : null;
  const mId = src.motorcycleId || motoId || task?.motorcycleId || activeMotos()[0]?.id;
  if (!mId) { toast('Voeg eerst een motor toe.', 'warn'); return; }
  const moto = getMoto(mId);
  const isNew = !existing;
  // Bij wijzigen: hoort deze beurt bij een planning, en is die planning nog op deze beurt gebaseerd?
  const linkedTask = existing && existing.taskId ? Data.tasks.find(t => t.id === existing.taskId) || null : null;
  const planLocked = !!(linkedTask && linkedTask.laatsteOnderhoudsdatum && existing.datum < linkedTask.laatsteOnderhoudsdatum);
  const planEditable = isNew || !planLocked;
  // Alleen handmatig ingevulde volgende datum/km vooraf invullen; berekende waarden volgen het interval.
  const autoNext = existing ? computeNext({ datum: existing.datum, kilometerstand: existing.kilometerstand ?? '', intervalMaanden: existing.intervalMaanden ?? '', intervalKilometers: existing.intervalKilometers ?? '' }) : { datum: null, km: null };
  const r = {
    datum: existing ? existing.datum : todayISO(),
    kilometerstand: existing ? existing.kilometerstand : (moto && isNum(moto.actueleKilometerstand) ? moto.actueleKilometerstand : ''),
    categorieId: src.categorieId || task?.categorieId || 'cat-overige',
    titel: src.titel || task?.titel || '',
    omschrijving: src.omschrijving || task?.omschrijving || '',
    uitvoerderType: src.uitvoerderType || 'zelf',
    uitvoerderNaam: src.uitvoerderNaam || '',
    onderdelen: src.onderdelen && src.onderdelen.length ? src.onderdelen : [{}],
    materiaalkosten: src.materiaalkosten, arbeidskosten: src.arbeidskosten, overigeKosten: src.overigeKosten,
    betaalwijze: src.betaalwijze || '', garantiedatum: existing ? existing.garantiedatum || '' : '',
    notities: src.notities || '',
    volgendeDatum: existing && existing.volgendeDatum && existing.volgendeDatum !== autoNext.datum ? existing.volgendeDatum : '',
    volgendeKilometerstand: existing && isNum(existing.volgendeKilometerstand) && existing.volgendeKilometerstand !== autoNext.km ? existing.volgendeKilometerstand : '',
    intervalMaanden: src.intervalMaanden ?? task?.intervalMaanden ?? '',
    intervalKilometers: src.intervalKilometers ?? task?.intervalKilometers ?? ''
  };
  const garages = [...new Set(Data.records.map(x => x.uitvoerderNaam).filter(Boolean))];
  const body = `<form class="form" novalidate>
    <div class="form-errors" hidden></div>
    ${task ? `<div class="notice">${ICON.calendar}<span>Je registreert gepland onderhoud als uitgevoerd: <strong>${esc(task.titel)}</strong>. Na opslaan wordt de planning automatisch bijgewerkt.</span></div>` : ''}
    ${copyFrom ? `<div class="notice">${ICON.copy}<span>Kopie van een eerdere registratie. Controleer datum en kilometerstand.</span></div>` : ''}
    <fieldset><legend>Werkzaamheid</legend>
      <div class="grid2">
        ${fld('Motor', sel('motorcycleId', motoOptions(mId), mId), { req: true })}
        ${fld('Categorie', sel('categorieId', catOptions(), r.categorieId), { req: true })}
        ${fld('Datum', inp('datum', r.datum, `type="date" max="${todayISO()}"`), { req: true })}
        ${fld('Kilometerstand (' + unit() + ')', inp('kilometerstand', r.kilometerstand, 'type="number" inputmode="numeric" min="0" step="1"'))}
      </div>
      ${fld('Titel van de werkzaamheid', inp('titel', r.titel, 'autocomplete="off" placeholder="bijv. Olie en oliefilter vervangen"'), { req: true })}
      ${fld('Uitgebreide omschrijving', txt('omschrijving', r.omschrijving))}
    </fieldset>
    <fieldset><legend>Uitvoerder</legend>
      <div class="seg" role="radiogroup" aria-label="Uitgevoerd door">
        <label><input type="radio" name="uitvoerderType" value="zelf" ${r.uitvoerderType === 'zelf' ? 'checked' : ''}><span>Zelf uitgevoerd</span></label>
        <label><input type="radio" name="uitvoerderType" value="garage" ${r.uitvoerderType === 'garage' ? 'checked' : ''}><span>Garage</span></label>
      </div>
      ${fld('Naam garage of uitvoerder', inp('uitvoerderNaam', r.uitvoerderNaam, 'list="garage-list" autocomplete="off"'))}
      <datalist id="garage-list">${garages.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
    </fieldset>
    <fieldset><legend>Gebruikte onderdelen</legend>
      <div id="parts">${r.onderdelen.map(partRowHtml).join('')}</div>
      <button type="button" class="btn small ghost" id="add-part">${ICON.plus}<span>Onderdeel toevoegen</span></button>
    </fieldset>
    <fieldset><legend>Kosten</legend>
      <div class="grid3">
        ${fld('Materiaalkosten', inp('materiaalkosten', moneyIn(r.materiaalkosten), 'inputmode="decimal" placeholder="0,00" autocomplete="off"'))}
        ${fld('Arbeidskosten', inp('arbeidskosten', moneyIn(r.arbeidskosten), 'inputmode="decimal" placeholder="0,00" autocomplete="off"'))}
        ${fld('Overige kosten', inp('overigeKosten', moneyIn(r.overigeKosten), 'inputmode="decimal" placeholder="0,00" autocomplete="off"'))}
      </div>
      <p class="total-line">Totale kosten: <output id="total">${fmtMoney(0)}</output></p>
      <div class="grid2">
        ${fld('Betaalwijze', sel('betaalwijze', [['', '—'], ['pin', 'Pin'], ['contant', 'Contant'], ['creditcard', 'Creditcard'], ['overboeking', 'Overboeking'], ['anders', 'Anders']], r.betaalwijze))}
        ${fld('Garantie tot', inp('garantiedatum', r.garantiedatum, 'type="date"'))}
      </div>
      ${fld('Notities', txt('notities', r.notities))}
    </fieldset>
    ${planLocked ? `<fieldset><legend>Volgend onderhoud</legend>
      <p class="hint">Deze beurt hoort bij de planning <strong>${esc(linkedTask.titel)}</strong>. Die planning is inmiddels bijgewerkt door een latere beurt van ${fmtDate(linkedTask.laatsteOnderhoudsdatum)}. Wijzig het interval bij die laatste beurt of in de planning zelf.</p>
    </fieldset>` : ''}
    ${planEditable ? `<fieldset><legend>Volgend onderhoud (optioneel)</legend>
      ${linkedTask ? `<p class="hint">Gekoppeld aan de planning <strong>${esc(linkedTask.titel)}</strong>. Wijzigingen hier werken die planning bij.</p>` : ''}
      <p class="hint">Vul een interval in, dan berekent de app de volgende datum en kilometerstand. Of vul ze zelf in. De app verzint geen fabrieksintervallen.</p>
      <div class="grid2">
        ${fld('Terugkerend interval in maanden', inp('intervalMaanden', r.intervalMaanden, 'type="number" inputmode="numeric" min="0" step="1"'))}
        ${fld('Terugkerend interval in ' + unit(), inp('intervalKilometers', r.intervalKilometers, 'type="number" inputmode="numeric" min="0" step="1"'))}
        ${fld('Volgend onderhoud op datum', inp('volgendeDatum', r.volgendeDatum, 'type="date"'))}
        ${fld('Volgend onderhoud bij kilometerstand', inp('volgendeKilometerstand', r.volgendeKilometerstand, 'type="number" inputmode="numeric" min="0" step="1"'))}
      </div>
      <p class="hint strong" id="next-hint"></p>
    </fieldset>` : ''}
  </form>`;
  const modal = openModal({
    title: existing ? 'Onderhoud wijzigen' : 'Onderhoud registreren', body, size: 'wide',
    footer: `<button class="btn" data-close>Annuleren</button><button class="btn primary" data-save>Opslaan</button>`
  });
  const el = modal.el;
  const form = $('form', el);
  bindCategorySelect($('[name=categorieId]', el));
  const costs = () => ['materiaalkosten', 'arbeidskosten', 'overigeKosten'].map(n => parseNum($(`[name=${n}]`, el).value));
  const updTotal = () => { $('#total', el).textContent = fmtMoney(round2(costs().reduce((s, c) => s + (isNum(c) ? c : 0), 0))); };
  const updNext = () => {
    const h = $('#next-hint', el); if (!h) return;
    const v = formValues(form);
    const n = computeNext(v);
    h.textContent = (n.datum || isNum(n.km)) ? 'Er wordt gepland onderhoud aangemaakt: ' + [n.datum ? fmtDate(n.datum) : null, isNum(n.km) ? fmtDist(n.km) : null].filter(Boolean).join(' of ') + ', wat het eerst komt.' : (task || linkedTask ? 'Geen volgend onderhoud ingevuld: de ' + (linkedTask ? 'gekoppelde planning' : 'geplande taak') + ' wordt als voltooid gemarkeerd.' : '');
  };
  form.addEventListener('input', () => { updTotal(); updNext(); });
  form.addEventListener('change', updNext);
  updTotal(); updNext();
  $('#add-part', el).addEventListener('click', () => { $('#parts', el).insertAdjacentHTML('beforeend', partRowHtml()); });
  $('#parts', el).addEventListener('click', e => { const b = e.target.closest('[data-rm-part]'); if (b) b.closest('.part-row').remove(); });
  $('[name=motorcycleId]', el).addEventListener('change', e => {
    const mm = getMoto(e.target.value); const kmEl = $('[name=kilometerstand]', el);
    if (isNew && mm && isNum(mm.actueleKilometerstand)) kmEl.value = mm.actueleKilometerstand;
  });

  $('[data-save]', el).addEventListener('click', async () => {
    const v = formValues(form);
    const errors = [];
    if (!v.motorcycleId) errors.push({ field: 'motorcycleId', msg: 'Kies een motor.' });
    if (!v.categorieId || v.categorieId === '__new') errors.push({ field: 'categorieId', msg: 'Kies een categorie.' });
    if (!isValidISODate(v.datum)) errors.push({ field: 'datum', msg: 'Vul een geldige datum in.' });
    else if (v.datum > todayISO()) errors.push({ field: 'datum', msg: 'De datum ligt in de toekomst. Gebruik “Onderhoud plannen” voor toekomstig werk.' });
    const km = parseNum(v.kilometerstand);
    if (Number.isNaN(km) || (isNum(km) && km < 0)) errors.push({ field: 'kilometerstand', msg: 'De kilometerstand moet een positief getal zijn.' });
    if (!v.titel) errors.push({ field: 'titel', msg: 'Vul een titel in, bijvoorbeeld “Olie vervangen”.' });
    const names = { materiaalkosten: 'Materiaalkosten', arbeidskosten: 'Arbeidskosten', overigeKosten: 'Overige kosten' };
    const c = {};
    for (const n of Object.keys(names)) {
      const x = parseNum(v[n]);
      if (Number.isNaN(x)) errors.push({ field: n, msg: `${names[n]}: vul een geldig bedrag in, bijvoorbeeld 49,95.` });
      else if (isNum(x) && x < 0) errors.push({ field: n, msg: `${names[n]} mogen niet negatief zijn.` });
      c[n] = isNum(x) ? round2(x) : 0;
    }
    if (v.garantiedatum && !isValidISODate(v.garantiedatum)) errors.push({ field: 'garantiedatum', msg: 'De garantiedatum is ongeldig.' });
    const parts = $$('.part-row', el).map(row => {
      const p = {}; $$('[data-p]', row).forEach(i => { p[i.dataset.p] = i.value.trim(); });
      const a = parseNum(p.aantal);
      if (Number.isNaN(a) || (isNum(a) && a < 0)) errors.push({ msg: `Aantal bij onderdeel “${p.naam || 'zonder naam'}” is ongeldig.` });
      return { naam: p.naam, onderdeelnummer: p.onderdeelnummer, aantal: isNum(a) ? a : null };
    }).filter(p => p.naam || p.onderdeelnummer);
    let next = { datum: null, km: null };
    if (planEditable) {
      for (const n of ['intervalMaanden', 'intervalKilometers', 'volgendeKilometerstand']) {
        const x = parseNum(v[n]);
        if (Number.isNaN(x) || (isNum(x) && x < 0)) errors.push({ field: n, msg: 'Intervallen en kilometerstanden moeten positieve getallen zijn.' });
      }
      if (v.volgendeDatum && !isValidISODate(v.volgendeDatum)) errors.push({ field: 'volgendeDatum', msg: 'De datum voor volgend onderhoud is ongeldig.' });
      next = computeNext(v);
      if (next.datum && isValidISODate(v.datum) && next.datum <= v.datum) errors.push({ field: 'volgendeDatum', msg: 'De datum voor volgend onderhoud moet na de onderhoudsdatum liggen.' });
    }
    showFormErrors(el, errors);
    if (errors.length) return;

    const obj = {
      ...(existing || { id: uid() }),
      motorcycleId: v.motorcycleId, datum: v.datum, kilometerstand: isNum(km) ? Math.round(km) : null,
      categorieId: v.categorieId, titel: v.titel, omschrijving: v.omschrijving,
      uitvoerderType: v.uitvoerderType || 'zelf', uitvoerderNaam: v.uitvoerderNaam, onderdelen: parts,
      materiaalkosten: c.materiaalkosten, arbeidskosten: c.arbeidskosten, overigeKosten: c.overigeKosten,
      totaleKosten: round2(c.materiaalkosten + c.arbeidskosten + c.overigeKosten),
      betaalwijze: v.betaalwijze, garantiedatum: v.garantiedatum || null, notities: v.notities
    };
    if (planEditable) {
      Object.assign(obj, { volgendeDatum: next.datum, volgendeKilometerstand: next.km, intervalMaanden: posInt(v.intervalMaanden), intervalKilometers: posInt(v.intervalKilometers), taskId: isNew ? (task ? task.id : null) : (linkedTask ? linkedTask.id : null) });
    }
    if (isNew && copyFrom) delete obj.aangemaaktOp;
    // dubbele registratie?
    if (Data.records.some(x => x.id !== obj.id && recordKey(x) === recordKey(obj))) {
      if (!await confirmBox('Er bestaat al een registratie met dezelfde motor, datum, titel en kosten. Toch opslaan?', { title: 'Mogelijk dubbel', ok: 'Toch opslaan' })) return;
    }
    // hoort dit bij een openstaande planning?
    let linkTask = isNew ? task : linkedTask;
    const wantsNext = () => !!next.datum || isNum(next.km);
    if (planEditable && !linkTask && (isNew || wantsNext())) {
      const open = Data.tasks.find(t => !t.voltooid && t.motorcycleId === obj.motorcycleId && t.categorieId === obj.categorieId && (!t.laatsteOnderhoudsdatum || t.laatsteOnderhoudsdatum <= obj.datum));
      if (open && await confirmBox(`Er staat gepland onderhoud open in dezelfde categorie: <strong>${esc(open.titel)}</strong>. Wil je dat met deze registratie als uitgevoerd verwerken?`, { title: 'Gepland onderhoud afronden?', ok: 'Ja, verwerken' })) {
        linkTask = open; obj.taskId = open.id;
        if (!isNum(obj.intervalMaanden) && !isNum(obj.intervalKilometers) && !next.datum && !isNum(next.km)) {
          obj.intervalMaanden = open.intervalMaanden ?? null; obj.intervalKilometers = open.intervalKilometers ?? null;
          next = computeNext({ ...v, intervalMaanden: obj.intervalMaanden ?? '', intervalKilometers: obj.intervalKilometers ?? '' });
          obj.volgendeDatum = next.datum; obj.volgendeKilometerstand = next.km;
        }
      }
    }
    // nieuwe planning op basis van een oude beurt terwijl er al een recentere beurt is?
    if (planEditable && !linkTask && wantsNext()) {
      const newer = Data.records.filter(x => x.id !== obj.id && x.motorcycleId === obj.motorcycleId && x.categorieId === obj.categorieId && x.datum > obj.datum).sort((a, b) => b.datum.localeCompare(a.datum))[0];
      if (newer && !await confirmBox(`Er is al een recentere beurt in deze categorie: <strong>${esc(newer.titel)}</strong> op ${fmtDate(newer.datum)}. Een planning op basis van deze oudere beurt staat waarschijnlijk meteen op “te laat”. Zet het interval liever bij die laatste beurt. Toch doorgaan?`, { title: 'Oudere beurt', ok: 'Toch doorgaan' })) return;
    }
    // bij wijzigen alleen de planning bijwerken als er iets relevants veranderd is
    const planChanged = isNew || (planEditable && ['datum', 'kilometerstand', 'intervalMaanden', 'intervalKilometers', 'volgendeDatum', 'volgendeKilometerstand', 'taskId'].some(k => (existing[k] ?? null) !== (obj[k] ?? null)));
    try {
      await Data.save('records', obj);
      // kilometerstand meenemen als die hoger is dan de laatst bekende
      const mm = getMoto(obj.motorcycleId);
      if (isNew && isNum(obj.kilometerstand) && mm && (!isNum(mm.actueleKilometerstand) || obj.kilometerstand > mm.actueleKilometerstand) && obj.datum >= (mm.datumKilometerstand || '')) {
        await Data.save('mileage', { id: uid(), motorcycleId: mm.id, datum: obj.datum, kilometerstand: obj.kilometerstand, notitie: 'Via onderhoud: ' + obj.titel });
        await recomputeKm(mm.id);
      }
      if (planChanged && (linkTask || wantsNext())) {
        const newTaskId = await applyRecordToPlanning(obj, linkTask, next);
        if (newTaskId) { obj.taskId = newTaskId; await Data.save('records', obj); }
      }
      modal.close();
      toast(existing ? 'Registratie gewijzigd.' : 'Onderhoud geregistreerd.');
      refresh();
    } catch (e) { toast(friendlyError(e), 'error'); }
  });
}
function posInt(v) { const n = parseNum(v); return isNum(n) && n > 0 ? Math.round(n) : null; }

/** Berekent volgend onderhoud uit ingevulde waarden of uit het interval. */
function computeNext(v) {
  const iM = posInt(v.intervalMaanden), iK = posInt(v.intervalKilometers);
  const km = parseNum(v.kilometerstand);
  let datum = v.volgendeDatum && isValidISODate(v.volgendeDatum) ? v.volgendeDatum : null;
  let nk = parseNum(v.volgendeKilometerstand);
  nk = isNum(nk) ? Math.round(nk) : null;
  if (!datum && iM && isValidISODate(v.datum)) datum = addMonths(v.datum, iM);
  if (nk === null && iK && isNum(km)) nk = Math.round(km) + iK;
  return { datum, km: nk };
}

/** Werkt de planning bij na een nieuwe onderhoudsregistratie. */
async function applyRecordToPlanning(rec, task, next) {
  const hasNext = !!next.datum || isNum(next.km);
  if (task) {
    await Data.save('tasks', {
      ...task,
      laatsteOnderhoudsdatum: rec.datum, laatsteOnderhoudsKilometerstand: rec.kilometerstand,
      intervalMaanden: rec.intervalMaanden, intervalKilometers: rec.intervalKilometers,
      volgendeDatum: next.datum, volgendeKilometerstand: next.km,
      voltooid: !hasNext, status: hasNext ? 'open' : 'voltooid', voltooidOp: hasNext ? null : rec.datum
    });
  } else if (hasNext) {
    const id = uid();
    await Data.save('tasks', {
      id, motorcycleId: rec.motorcycleId, categorieId: rec.categorieId, titel: rec.titel, omschrijving: '',
      laatsteOnderhoudsdatum: rec.datum, laatsteOnderhoudsKilometerstand: rec.kilometerstand,
      volgendeDatum: next.datum, volgendeKilometerstand: next.km,
      intervalMaanden: rec.intervalMaanden, intervalKilometers: rec.intervalKilometers,
      waarschuwingDagen: null, waarschuwingKilometers: null, prioriteit: 'normaal', status: 'open', voltooid: false
    });
    return id;
  }
  return null;
}

function openRecordDetail(id) {
  const r = Data.records.find(x => x.id === id);
  if (!r) return;
  const m = getMoto(r.motorcycleId);
  const row = (k, v) => v || v === 0 ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  const body = `<dl class="facts cols2">
      ${row('Motor', esc(motoName(m)))}${row('Datum', fmtDate(r.datum))}
      ${row('Kilometerstand', fmtDist(r.kilometerstand))}${row('Categorie', esc(catLabel(r.categorieId)))}
      ${row('Uitgevoerd door', r.uitvoerderType === 'garage' ? 'Garage' : 'Zelf')}${row('Garage / uitvoerder', esc(r.uitvoerderNaam))}
      ${row('Materiaalkosten', fmtMoney(r.materiaalkosten))}${row('Arbeidskosten', fmtMoney(r.arbeidskosten))}
      ${row('Overige kosten', fmtMoney(r.overigeKosten))}${row('<strong>Totaal</strong>', '<strong>' + fmtMoney(r.totaleKosten) + '</strong>')}
      ${row('Betaalwijze', esc(r.betaalwijze))}${row('Garantie tot', r.garantiedatum ? fmtDate(r.garantiedatum) : '')}
    </dl>
    ${r.omschrijving ? `<h3 class="sub">Omschrijving</h3><p class="pre">${esc(r.omschrijving)}</p>` : ''}
    ${r.onderdelen && r.onderdelen.length ? `<h3 class="sub">Onderdelen</h3><table class="tbl"><thead><tr><th>Onderdeel</th><th>Nummer</th><th>Aantal</th></tr></thead><tbody>${r.onderdelen.map(p => `<tr><td>${esc(p.naam)}</td><td>${esc(p.onderdeelnummer)}</td><td>${p.aantal ?? ''}</td></tr>`).join('')}</tbody></table>` : ''}
    ${r.notities ? `<h3 class="sub">Notities</h3><p class="pre">${esc(r.notities)}</p>` : ''}`;
  const modal = openModal({
    title: r.titel, body, size: 'wide',
    footer: `<button class="btn danger ghost" data-del>${ICON.trash}<span>Verwijderen</span></button><span class="spacer"></span>
      <button class="btn" data-copy>${ICON.copy}<span>Kopiëren</span></button><button class="btn primary" data-edit>${ICON.edit}<span>Wijzigen</span></button>`
  });
  $('[data-edit]', modal.el).addEventListener('click', () => { modal.close(); openRecordForm({ id }); });
  $('[data-copy]', modal.el).addEventListener('click', () => { modal.close(); openRecordForm({ copyFrom: id }); });
  $('[data-del]', modal.el).addEventListener('click', async () => { if (await deleteRecord(id)) modal.close(); });
}

async function deleteRecord(id) {
  const r = Data.records.find(x => x.id === id);
  if (!r) return false;
  if (!await confirmBox(`De registratie <strong>${esc(r.titel)}</strong> van ${fmtDate(r.datum)} definitief verwijderen?`, { ok: 'Verwijderen', danger: true })) return false;
  try { await Data.remove('records', id); toast('Registratie verwijderd.'); refresh(); return true; }
  catch (e) { toast(friendlyError(e), 'error'); return false; }
}

/* ======================================================================
   Onderhoud plannen
   ====================================================================== */
function openTaskForm({ id = null, motoId = null } = {}) {
  const t = id ? Data.tasks.find(x => x.id === id) : null;
  const mId = t?.motorcycleId || motoId || activeMotos()[0]?.id;
  if (!mId) { toast('Voeg eerst een motor toe.', 'warn'); return; }
  const st = settings();
  const n = v => v ?? '';
  const body = `<form class="form" novalidate>
    <div class="form-errors" hidden></div>
    <div class="grid2">
      ${fld('Motor', sel('motorcycleId', motoOptions(mId), mId), { req: true })}
      ${fld('Categorie', sel('categorieId', catOptions(), t?.categorieId || 'cat-motorolie'), { req: true })}
    </div>
    ${fld('Titel', inp('titel', t?.titel, 'autocomplete="off" placeholder="bijv. Motorolie en filter"'), { req: true })}
    ${fld('Omschrijving / notitie', txt('omschrijving', t?.omschrijving))}
    ${fld('Prioriteit', sel('prioriteit', [['laag', 'Laag'], ['normaal', 'Normaal'], ['hoog', 'Hoog']], t?.prioriteit || 'normaal'))}
    <fieldset><legend>Laatst uitgevoerd</legend>
      <p class="hint" id="last-hint"></p>
      <div class="grid2">
        ${fld('Datum laatste onderhoud', inp('laatsteOnderhoudsdatum', n(t?.laatsteOnderhoudsdatum), `type="date" max="${todayISO()}"`))}
        ${fld('Kilometerstand laatste onderhoud', inp('laatsteOnderhoudsKilometerstand', n(t?.laatsteOnderhoudsKilometerstand), 'type="number" inputmode="numeric" min="0" step="1"'))}
      </div>
    </fieldset>
    <fieldset><legend>Interval (zelf in te stellen)</legend>
      <p class="hint">Gebruik de waarden uit je werkplaatshandboek of van je garage. De app verzint geen fabrieksintervallen.</p>
      <div class="grid2">
        ${fld('Interval in maanden', inp('intervalMaanden', n(t?.intervalMaanden), 'type="number" inputmode="numeric" min="0" step="1"'))}
        ${fld('Interval in ' + unit(), inp('intervalKilometers', n(t?.intervalKilometers), 'type="number" inputmode="numeric" min="0" step="1"'))}
      </div>
    </fieldset>
    <fieldset><legend>Eerstvolgende keer</legend>
      <p class="hint">Leeg laten = automatisch berekenen uit laatst uitgevoerd + interval. Het onderhoud is nodig zodra de datum óf de kilometerstand bereikt is.</p>
      <div class="grid2">
        ${fld('Eerstvolgende datum', inp('volgendeDatum', n(t?.volgendeDatum), 'type="date"'))}
        ${fld('Eerstvolgende kilometerstand', inp('volgendeKilometerstand', n(t?.volgendeKilometerstand), 'type="number" inputmode="numeric" min="0" step="1"'))}
        ${fld('Waarschuwing vooraf (dagen)', inp('waarschuwingDagen', n(t?.waarschuwingDagen), `type="number" inputmode="numeric" min="0" step="1" placeholder="standaard ${st.standaardWaarschuwingDagen}"`))}
        ${fld('Waarschuwing vooraf (' + unit() + ')', inp('waarschuwingKilometers', n(t?.waarschuwingKilometers), `type="number" inputmode="numeric" min="0" step="1" placeholder="standaard ${st.standaardWaarschuwingKilometers}"`))}
      </div>
      <p class="hint strong" id="plan-hint"></p>
    </fieldset>
  </form>`;
  const modal = openModal({
    title: t ? 'Gepland onderhoud wijzigen' : 'Onderhoud plannen', body, size: 'wide',
    footer: `${t ? `<button class="btn danger ghost" data-del>${ICON.trash}<span>Verwijderen</span></button><span class="spacer"></span>` : ''}<button class="btn" data-close>Annuleren</button><button class="btn primary" data-save>Opslaan</button>`
  });
  const el = modal.el, form = $('form', el);
  bindCategorySelect($('[name=categorieId]', el));
  const calc = () => {
    const v = formValues(form);
    const iM = posInt(v.intervalMaanden), iK = posInt(v.intervalKilometers);
    let d = v.volgendeDatum && isValidISODate(v.volgendeDatum) ? v.volgendeDatum : null;
    let k = parseNum(v.volgendeKilometerstand); k = isNum(k) ? Math.round(k) : null;
    const lk = parseNum(v.laatsteOnderhoudsKilometerstand);
    if (!d && iM && isValidISODate(v.laatsteOnderhoudsdatum)) d = addMonths(v.laatsteOnderhoudsdatum, iM);
    if (k === null && iK && isNum(lk)) k = Math.round(lk) + iK;
    return { d, k, v };
  };
  const upd = () => {
    const { d, k, v } = calc();
    const preview = taskStatus({ volgendeDatum: d, volgendeKilometerstand: k, waarschuwingDagen: posIntOrZero(v.waarschuwingDagen), waarschuwingKilometers: posIntOrZero(v.waarschuwingKilometers) }, getMoto(v.motorcycleId));
    $('#plan-hint', el).innerHTML = (d || isNum(k) ? `Volgende keer: ${[d ? fmtDate(d) : null, isNum(k) ? fmtDist(k) : null].filter(Boolean).join(' of ')}. ` : '') + `Status: ${badge(preview.status)} ${esc(preview.reason)}`;
  };
  // vul ‘laatst uitgevoerd’ voor uit de historie van deze categorie
  const suggestLast = () => {
    const v = formValues(form);
    const last = Data.records.filter(r => r.motorcycleId === v.motorcycleId && r.categorieId === v.categorieId).sort((a, b) => b.datum.localeCompare(a.datum))[0];
    $('#last-hint', el).innerHTML = last ? `Laatste registratie in deze categorie: ${esc(last.titel)} op ${fmtDate(last.datum)}${isNum(last.kilometerstand) ? ' bij ' + fmtDist(last.kilometerstand) : ''}. <button type="button" class="linkbtn" id="use-last">Overnemen</button>` : '';
    const b = $('#use-last', el);
    if (b) b.addEventListener('click', () => {
      $('[name=laatsteOnderhoudsdatum]', el).value = last.datum;
      $('[name=laatsteOnderhoudsKilometerstand]', el).value = last.kilometerstand ?? '';
      upd();
    });
  };
  form.addEventListener('input', upd);
  form.addEventListener('change', e => { if (e.target.name === 'categorieId' || e.target.name === 'motorcycleId') suggestLast(); upd(); });
  suggestLast(); upd();
  if (t) $('[data-del]', el).addEventListener('click', async () => { if (await deleteTask(t.id)) modal.close(); });

  $('[data-save]', el).addEventListener('click', async () => {
    const { d, k, v } = calc();
    const errors = [];
    if (!v.titel) errors.push({ field: 'titel', msg: 'Vul een titel in.' });
    if (!v.categorieId || v.categorieId === '__new') errors.push({ field: 'categorieId', msg: 'Kies een categorie.' });
    for (const f of ['laatsteOnderhoudsdatum', 'volgendeDatum']) if (v[f] && !isValidISODate(v[f])) errors.push({ field: f, msg: 'Een van de datums is ongeldig.' });
    if (v.laatsteOnderhoudsdatum && v.laatsteOnderhoudsdatum > todayISO()) errors.push({ field: 'laatsteOnderhoudsdatum', msg: 'De datum van het laatste onderhoud ligt in de toekomst.' });
    for (const f of ['laatsteOnderhoudsKilometerstand', 'volgendeKilometerstand', 'intervalMaanden', 'intervalKilometers', 'waarschuwingDagen', 'waarschuwingKilometers']) {
      const x = parseNum(v[f]);
      if (Number.isNaN(x) || (isNum(x) && x < 0)) errors.push({ field: f, msg: 'Getallen moeten positief zijn.' });
    }
    showFormErrors(el, errors);
    if (errors.length) return;
    if (!d && !isNum(k)) {
      if (!await confirmBox('Je hebt geen datum, kilometerstand of interval ingevuld. De taak krijgt dan status grijs en de app kan je niet waarschuwen. Toch opslaan?', { ok: 'Toch opslaan' })) return;
    }
    const lk = parseNum(v.laatsteOnderhoudsKilometerstand);
    const obj = {
      ...(t || { id: uid(), voltooid: false, status: 'open' }),
      motorcycleId: v.motorcycleId, categorieId: v.categorieId, titel: v.titel, omschrijving: v.omschrijving,
      prioriteit: v.prioriteit,
      laatsteOnderhoudsdatum: v.laatsteOnderhoudsdatum || null, laatsteOnderhoudsKilometerstand: isNum(lk) ? Math.round(lk) : null,
      intervalMaanden: posInt(v.intervalMaanden), intervalKilometers: posInt(v.intervalKilometers),
      volgendeDatum: d, volgendeKilometerstand: k,
      waarschuwingDagen: posIntOrZero(v.waarschuwingDagen), waarschuwingKilometers: posIntOrZero(v.waarschuwingKilometers)
    };
    try { await Data.save('tasks', obj); modal.close(); toast(t ? 'Planning gewijzigd.' : 'Onderhoud gepland.'); refresh(); }
    catch (e) { toast(friendlyError(e), 'error'); }
  });
}
function posIntOrZero(v) { const n = parseNum(v); return isNum(n) && n >= 0 ? Math.round(n) : null; }

/** Taak afvinken zonder uitgebreide registratie. Bij een interval schuift de planning door. */
async function tickTask(id) {
  const t = Data.tasks.find(x => x.id === id);
  if (!t) return;
  const m = getMoto(t.motorcycleId);
  const km = m && isNum(m.actueleKilometerstand) ? m.actueleKilometerstand : null;
  const recurring = t.intervalMaanden || t.intervalKilometers;
  const msg = recurring
    ? `<strong>${esc(t.titel)}</strong> afvinken als vandaag uitgevoerd${isNum(km) ? ' bij ' + fmtDist(km) : ''}? De volgende keer wordt berekend met het interval. Er wordt een registratie zonder kosten aangemaakt. Wil je kosten en onderdelen vastleggen, kies dan <em>Uitvoeren en registreren</em>.`
    : `<strong>${esc(t.titel)}</strong> als voltooid markeren? Er wordt een registratie zonder kosten aangemaakt.`;
  if (!await confirmBox(msg, { title: 'Onderhoud afvinken', ok: 'Afvinken' })) return;
  const today = todayISO();
  const rec = {
    id: uid(), motorcycleId: t.motorcycleId, datum: today, kilometerstand: km, categorieId: t.categorieId, titel: t.titel,
    omschrijving: t.omschrijving || '', uitvoerderType: 'zelf', uitvoerderNaam: '', onderdelen: [],
    materiaalkosten: 0, arbeidskosten: 0, overigeKosten: 0, totaleKosten: 0, betaalwijze: '', garantiedatum: null, notities: 'Afgevinkt vanuit planning',
    intervalMaanden: t.intervalMaanden || null, intervalKilometers: t.intervalKilometers || null, taskId: t.id
  };
  const next = computeNext({ datum: today, kilometerstand: km ?? '', intervalMaanden: t.intervalMaanden ?? '', intervalKilometers: t.intervalKilometers ?? '' });
  rec.volgendeDatum = next.datum; rec.volgendeKilometerstand = next.km;
  try {
    await Data.save('records', rec);
    await applyRecordToPlanning(rec, t, next);
    toast(next.datum || isNum(next.km) ? 'Afgevinkt. De volgende keer is ingepland.' : 'Gemarkeerd als voltooid.');
    refresh();
  } catch (e) { toast(friendlyError(e), 'error'); }
}

async function reopenTask(id) {
  const t = Data.tasks.find(x => x.id === id);
  if (!t) return;
  try { await Data.save('tasks', { ...t, voltooid: false, status: 'open', voltooidOp: null }); toast('Taak staat weer open.'); refresh(); }
  catch (e) { toast(friendlyError(e), 'error'); }
}

async function deleteTask(id) {
  const t = Data.tasks.find(x => x.id === id);
  if (!t) return false;
  if (!await confirmBox(`Gepland onderhoud <strong>${esc(t.titel)}</strong> verwijderen? Uitgevoerde registraties blijven bewaard.`, { ok: 'Verwijderen', danger: true })) return false;
  try { await Data.remove('tasks', id); toast('Planning verwijderd.'); refresh(); return true; }
  catch (e) { toast(friendlyError(e), 'error'); return false; }
}

/* ======================================================================
   Categorieën
   ====================================================================== */
function openCategoryForm({ id = null, onSaved } = {}) {
  const c = id ? catById(id) : null;
  const body = `<form class="form" novalidate><div class="form-errors" hidden></div>
    ${fld('Naam', inp('naam', c?.naam, 'autocomplete="off"'), { req: true })}
    <div class="grid2">
      ${fld('Icoon (optioneel)', inp('icoon', c?.icoon, 'maxlength="8" autocomplete="off" placeholder="Kies hieronder of typ een emoji"'))}
      ${fld('Kleur', inp('kleur', c?.kleur || '#e8792f', 'type="color"'))}
    </div>
    <div class="icon-pick" role="group" aria-label="Icoon kiezen">
      ${CAT_ICONS.map(i => `<button type="button" class="icon-opt" data-icon="${esc(i)}" aria-label="Icoon ${esc(i)}" aria-pressed="false">${esc(i)}</button>`).join('')}
      <button type="button" class="icon-opt none" data-icon="" aria-label="Geen icoon" aria-pressed="false">✕</button>
    </div></form>`;
  const modal = openModal({ title: c ? 'Categorie wijzigen' : 'Nieuwe categorie', body, size: 'small', footer: `<button class="btn" data-close>Annuleren</button><button class="btn primary" data-save>Opslaan</button>` });
  const el = modal.el;
  const icoonEl = $('[name=icoon]', el);
  const markIcon = () => $$('.icon-opt', el).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.icon === icoonEl.value.trim())));
  $('.icon-pick', el).addEventListener('click', e => { const b = e.target.closest('.icon-opt'); if (!b) return; icoonEl.value = b.dataset.icon; markIcon(); });
  icoonEl.addEventListener('input', markIcon);
  markIcon();
  const save = async () => {
    const v = formValues($('form', el));
    const errors = [];
    if (!v.naam) errors.push({ field: 'naam', msg: 'Vul een naam in.' });
    else if (Data.categories.some(x => x.id !== c?.id && x.naam.trim().toLowerCase() === v.naam.toLowerCase())) errors.push({ field: 'naam', msg: 'Deze categorie bestaat al.' });
    showFormErrors(el, errors);
    if (errors.length) return;
    try {
      const saved = await Data.save('categories', { ...(c || { id: 'cat-' + uid(), standaard: false }), naam: v.naam, icoon: v.icoon, kleur: v.kleur });
      modal.close(); toast('Categorie opgeslagen.');
      if (onSaved) onSaved(saved); else refresh();
    } catch (e) { toast(friendlyError(e), 'error'); }
  };
  $('[data-save]', el).addEventListener('click', save);
  $('form', el).addEventListener('submit', e => { e.preventDefault(); save(); });
}

/** “Overige” is het vangnet voor alles zonder categorie en kan daarom niet weg. */
const FALLBACK_CAT = 'cat-overige';

function deleteCategory(id) {
  const c = catById(id);
  if (!c || id === FALLBACK_CAT) return;
  const recs = Data.records.filter(r => r.categorieId === id);
  const tasks = Data.tasks.filter(t => t.categorieId === id);
  const used = recs.length + tasks.length;
  const targets = [...Data.categories].filter(x => x.id !== id).sort((a, b) => a.naam.localeCompare(b.naam, 'nl')).map(x => [x.id, (x.icoon ? x.icoon + ' ' : '') + x.naam]);
  const parts = [recs.length ? `${recs.length} ${recs.length === 1 ? 'registratie' : 'registraties'}` : '', tasks.length ? `${tasks.length} ${tasks.length === 1 ? 'planning' : 'planningen'}` : ''].filter(Boolean).join(' en ');
  const body = `<form class="form" novalidate>
    <p>De categorie <strong>${esc(catLabel(id))}</strong> verwijderen?</p>
    ${used ? `<p>Deze categorie wordt gebruikt door <strong>${parts}</strong>. Die gaan niet verloren, maar krijgen de categorie die je hieronder kiest.</p>
      ${fld('Verplaatsen naar', sel('doel', targets, FALLBACK_CAT), { req: true })}` : '<p class="muted">Deze categorie wordt nergens gebruikt.</p>'}
    ${c.standaard ? '<p class="hint">Dit is een standaardcategorie. Je kunt hem later opnieuw aanmaken via “Categorie toevoegen”.</p>' : ''}
  </form>`;
  const modal = openModal({ title: 'Categorie verwijderen', body, size: 'small', footer: `<button class="btn" data-close>Annuleren</button><button class="btn danger" data-save>Verwijderen</button>` });
  const el = modal.el;
  $('[data-save]', el).addEventListener('click', async () => {
    const doel = used ? $('[name=doel]', el).value : FALLBACK_CAT;
    if (!catById(doel) || doel === id) { toast('Kies een categorie om naar te verplaatsen.', 'warn'); return; }
    try {
      for (const r of recs) await Data.save('records', { ...r, categorieId: doel });
      for (const t of tasks) await Data.save('tasks', { ...t, categorieId: doel });
      await Data.remove('categories', id);
      modal.close();
      toast(used ? `Categorie verwijderd. ${used}× verplaatst naar “${catById(doel).naam}”.` : 'Categorie verwijderd.'); refresh();
    } catch (e) { toast(friendlyError(e), 'error'); }
  });
}


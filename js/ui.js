'use strict';
/* ==========================================================================
   ui.js — bouwstenen voor het scherm: iconen, vensters, meldingen, velden
   ========================================================================== */

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------- Iconen (lokaal, als SVG) ---------- */
const svg = (p, extra = '') => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
const ICON = {
  dashboard: svg('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  bike: svg('<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 10h5.5l4 6.5"/><path d="M14.5 10 13 6.5h3"/><path d="M9 10 7.5 7.5H5"/><path d="M11 16.5h3.5L12 10"/>'),
  calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="m9 15 2 2 4-4"/>'),
  history: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'),
  gauge: svg('<path d="M12 14 16 9"/><path d="M3.5 18a9 9 0 1 1 17 0"/><circle cx="12" cy="14" r="1.5"/>'),
  euro: svg('<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>'),
  backup: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  upload: svg('<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  wrench: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.6-.5-.5-2.6z"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>'),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  check: svg('<path d="m5 12 5 5 9-10"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>'),
  archive: svg('<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8M10 12h4"/>'),
  back: svg('<path d="m15 18-6-6 6-6"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  shield: svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>')
};
const STATUS_ICON = {
  groen: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  oranje: svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>'),
  rood: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'),
  grijs: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.2M12 17v.5"/>'),
  voltooid: svg('<path d="m5 12 5 5 9-10"/>')
};

function badge(status, label) {
  return `<span class="badge st-${status}">${STATUS_ICON[status] || ''}<span>${esc(label || STATUS_LABEL[status])}</span></span>`;
}

/* ---------- Formuliervelden ---------- */
function fld(label, input, { hint = '', req = false, cls = '' } = {}) {
  return `<label class="field ${cls}"><span class="lbl">${esc(label)}${req ? ' <em class="req" title="verplicht">*</em>' : ''}</span>${input}${hint ? `<small class="hint">${hint}</small>` : ''}</label>`;
}
function inp(name, value, attrs = '') { return `<input name="${name}" value="${esc(value ?? '')}" ${attrs}>`; }
function txt(name, value, attrs = '') { return `<textarea name="${name}" rows="3" ${attrs}>${esc(value ?? '')}</textarea>`; }
function sel(name, options, selected, attrs = '') {
  return `<select name="${name}" ${attrs}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(selected ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}
function formValues(form) {
  const o = {};
  $$('input,select,textarea', form).forEach(el => {
    if (!el.name) return;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.type !== 'file') o[el.name] = el.value.trim();
  });
  return o;
}
function showFormErrors(root, errors) {
  const box = $('.form-errors', root);
  $$('.invalid', root).forEach(el => el.classList.remove('invalid'));
  if (!errors.length) { box.hidden = true; return; }
  box.innerHTML = '<strong>Controleer de invoer:</strong><ul>' + errors.map(e => `<li>${esc(e.msg)}</li>`).join('') + '</ul>';
  box.hidden = false;
  errors.forEach(e => { if (e.field) { const el = $(`[name="${e.field}"]`, root); if (el) el.classList.add('invalid'); } });
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ---------- Vensters (modals) ---------- */
const desktopPointer = () => window.matchMedia && window.matchMedia('(pointer: fine)').matches;

function openModal({ title, body, footer = '', size = '', onClose }) {
  const wrap = document.createElement('div');
  const mid = 'm-' + uid();
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="${mid}">
      <header class="modal-head"><h2 id="${mid}">${esc(title)}</h2>
      <button type="button" class="icon-btn" data-close aria-label="Sluiten">${ICON.x}</button></header>
      <div class="modal-body">${body}</div>
      ${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('modal-open');
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    wrap.remove();
    if (!$('.modal-backdrop')) document.body.classList.remove('modal-open');
    if (onClose) onClose();
  };
  $$('[data-close]', wrap).forEach(b => b.addEventListener('click', close));
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  if (desktopPointer()) setTimeout(() => { const f = $('.modal-body input:not([type=hidden]),.modal-body select,.modal-body textarea', wrap); if (f) f.focus({ preventScroll: true }); }, 40);
  return { el: wrap, close, setTitle: t => { $('h2', wrap).textContent = t; } };
}

function confirmBox(message, { title = 'Weet je het zeker?', ok = 'Ja, doorgaan', danger = false } = {}) {
  return new Promise(resolve => {
    let answered = false;
    const m = openModal({
      title, size: 'small',
      body: `<p>${message}</p>`,
      footer: `<button class="btn" data-close>Annuleren</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok)}</button>`,
      onClose: () => { if (!answered) resolve(false); }
    });
    $('[data-ok]', m.el).addEventListener('click', () => { answered = true; m.close(); resolve(true); });
    setTimeout(() => $('[data-ok]', m.el).focus(), 50);
  });
}

/** Keuzevenster met meerdere knoppen. options: [{v, t, cls}] */
function chooseBox(message, options, { title = 'Let op' } = {}) {
  return new Promise(resolve => {
    let answered = false;
    const m = openModal({
      title, size: 'small', body: `<p>${message}</p><div class="choice-list">${options.map(o => `<button class="btn ${o.cls || ''}" data-v="${o.v}">${esc(o.t)}</button>`).join('')}</div>`,
      onClose: () => { if (!answered) resolve(null); }
    });
    $$('[data-v]', m.el).forEach(b => b.addEventListener('click', () => { answered = true; m.close(); resolve(b.dataset.v); }));
  });
}

function promptBox(title, label, { placeholder = '', required = true } = {}) {
  return new Promise(resolve => {
    let answered = false;
    const m = openModal({
      title, size: 'small',
      body: `<div class="form-errors" hidden></div>${fld(label, inp('answer', '', `placeholder="${esc(placeholder)}" autocomplete="off"`))}`,
      footer: `<button class="btn" data-close>Annuleren</button><button class="btn primary" data-ok>Opslaan</button>`,
      onClose: () => { if (!answered) resolve(null); }
    });
    const go = () => {
      const v = $('[name=answer]', m.el).value.trim();
      if (required && !v) { showFormErrors(m.el, [{ field: 'answer', msg: 'Vul een reden in.' }]); return; }
      answered = true; m.close(); resolve(v);
    };
    $('[data-ok]', m.el).addEventListener('click', go);
    $('[name=answer]', m.el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    setTimeout(() => $('[name=answer]', m.el).focus(), 50);
  });
}

/* ---------- Korte meldingen ---------- */
function toast(msg, type = 'ok') {
  const box = $('#toasts');
  if (!box) return;
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.setAttribute('role', type === 'error' ? 'alert' : 'status');
  t.innerHTML = (type === 'ok' ? ICON.check : ICON.info) + `<span>${esc(msg)}</span>`;
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), type === 'error' ? 6000 : 3200);
  setTimeout(() => t.remove(), type === 'error' ? 6500 : 3700);
}

/** Vertaalt technische fouten naar gewone taal. */
function friendlyError(e, fallback) {
  const name = e && (e.name || '');
  if (name === 'QuotaExceededError') return 'Er is niet genoeg opslagruimte op dit apparaat. Verwijder grote foto’s of maak ruimte vrij, en maak een back-up.';
  return fallback || 'De registratie kon niet worden opgeslagen. Probeer het opnieuw of maak eerst een back-up van je gegevens.';
}

/* ---------- Bestanden downloaden ---------- */
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function downloadFile(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  // Op iPhone/iPad werkt het deelmenu ("Bewaar in Bestanden") betrouwbaarder dan een download.
  if (isIOS() && navigator.canShare && window.File) {
    try {
      const file = new File([blob], name, { type: mime });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

/* ---------- Foto's verkleinen en lokaal bewaren ---------- */
function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type || !file.type.startsWith('image/')) { reject(new Error('Dit bestand is geen afbeelding. Kies een foto (JPG of PNG).')); return; }
    if (file.size > 30 * 1024 * 1024) { reject(new Error('Deze foto is erg groot (meer dan 30 MB). Kies een kleinere foto.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1000;
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Deze foto kon niet worden gelezen. Probeer een JPG- of PNG-bestand.')); };
    img.src = url;
  });
}

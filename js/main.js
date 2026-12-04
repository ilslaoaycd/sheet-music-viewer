import { Viewer } from './viewer.js';
import { attachGestures } from './gestures.js';
import { settings, buildSettingsForm, SCHEMA } from './settings.js';
import { openSheet, pushScreen, setupSheet, back, closeAll, anyOpen } from './sheets.js';
import { library, support, permission } from './library.js';
import { Metronome } from './metronome.js';
import { $, toast, formatBytes, timeAgo, icon, el } from './ui.js';

const app = $('#app');
const viewerEl = $('#viewer');
const viewer = new Viewer(viewerEl, $('#stage'), $('#spinner'));
const metronome = new Metronome();
let current = null; // { rec, name, file }

if (history.state?.score) history.replaceState(null, '');
for (const d of document.querySelectorAll('dialog.sheet')) setupSheet(d);

// ---------------------------------------------------------------- views

function setView(view) {
  app.dataset.view = view;
  $('#home').hidden = view !== 'home';
  viewerEl.hidden = view !== 'score';
  $('#btn-resume').hidden = !(view === 'home' && viewer.engine);
  $('#btn-home').setAttribute('aria-label', 'Library');
  if (view === 'home') {
    if (app.classList.contains('presenting')) stopPresenting();
    document.title = 'Free Sheet Music Viewer: Full-Screen PDF Reader for Musicians | Isaac Lloyd';
    renderHome();
  } else if (current) {
    document.title = `${current.name} · Sheet Music Viewer`;
  }
}

function goHome() {
  if (app.dataset.view === 'home') return;
  if (history.state?.score) history.back();
  else setView('home');
}

function resumeScore() {
  if (!viewer.engine) return;
  history.pushState({ score: 1 }, '');
  setView('score');
  viewer.show({ keep: true });
}

addEventListener('popstate', (e) => {
  if (anyOpen()) return;
  if (!e.state?.score && app.dataset.view === 'score') setView('home');
  else if (e.state?.score && app.dataset.view === 'home' && viewer.engine) { setView('score'); viewer.show({ keep: true }); }
});

// ---------------------------------------------------------------- opening scores

let loadingTimer = 0;
function setLoading(on, name = '') {
  clearTimeout(loadingTimer);
  if (on) {
    $('#loading-text').textContent = `Opening ${name}…`;
    $('#loading-bar').style.width = '0';
    loadingTimer = setTimeout(() => { $('#loading').hidden = false; }, 150);
  } else {
    $('#loading').hidden = true;
  }
}

function askPassword(wrong) {
  setLoading(false);
  const dlg = $('#sheet-password');
  const input = $('#password-input');
  input.value = '';
  $('#password-text').textContent = wrong ? 'That password didn’t work. Try again.' : 'This PDF is protected. Enter its password to open it.';
  return new Promise((resolve) => {
    let value = null;
    const form = $('#password-form');
    const submit = (e) => {
      e.preventDefault();
      value = input.value;
      back();
    };
    form.addEventListener('submit', submit);
    openSheet(dlg, {
      onClose: () => {
        form.removeEventListener('submit', submit);
        resolve(value);
      },
    });
    setTimeout(() => input.focus(), 50);
  });
}

const isPdf = (f) => f && (/\.pdf$/i.test(f.name || '') || f.type === 'application/pdf');

async function openFile(file, { handle = null } = {}) {
  if (!file) return;
  if (!isPdf(file)) {
    toast(`“${file.name}” isn’t a PDF. Choose a .pdf file.`, { error: true });
    return;
  }
  closeAll();
  setLoading(true, file.name);
  let rec = null;
  try {
    rec = await library.remember(file, { handle });
  } catch (err) {
    console.warn('[library] unavailable:', err); // e.g. private browsing; the viewer still works
  }
  try {
    await viewer.open(file, {
      askPassword,
      onProgress: (f) => { $('#loading-bar').style.width = `${Math.round(f * 100)}%`; },
    });
  } catch (err) {
    setLoading(false);
    if (err.code !== 'cancelled') {
      toast(err.code === 'password' ? 'This PDF needs a password to open.'
        : `Couldn’t open “${file.name}”. It may be damaged or not a real PDF.`, { error: true, ms: 4500 });
    }
    if (rec && !rec.pages) library.remove(rec.id).catch(() => {});
    if (!viewer.engine) setView('home');
    return;
  }
  current = { rec, file, name: file.name.replace(/\.pdf$/i, '') };
  $('#file-name').textContent = current.name;
  $('#file-name').title = file.name;
  viewer.setRotation(rec?.rotation || 0);
  const startPage = settings.get('resume') && rec?.lastPage ? Math.min(rec.lastPage, viewer.numPages) : 1;
  if (app.dataset.view !== 'score') history.pushState({ score: 1 }, '');
  setView('score');
  await viewer.show({ page: startPage });
  setLoading(false);
  if (startPage > 1) toast(`Picked up where you left off: page ${startPage}`);

  if (rec) {
    (async () => {
      try {
        await library.update(rec.id, { pages: viewer.numPages });
        if (settings.get('keepCopies')) await library.saveCopy(rec, file);
        if (!rec.thumb) await library.update(rec.id, { thumb: await viewer.snapshot(240) });
      } catch (err) {
        console.warn('[library] could not save:', err);
      }
    })();
  }
}

async function pickFile() {
  warmEngine();
  if (support.filePicker) {
    try {
      const [handle] = await showOpenFilePicker({
        id: 'smv-open',
        types: [{ description: 'PDF scores', accept: { 'application/pdf': ['.pdf'] } }],
      });
      openFile(await handle.getFile(), { handle });
    } catch (err) {
      if (err.name !== 'AbortError') $('#file-input').click();
    }
  } else {
    $('#file-input').click();
  }
}

let warmed = false;
function warmEngine() {
  if (warmed || settings.get('engine') === 'pdfjs') return;
  warmed = true;
  import('./engines/pdfium.js').then((m) => m.warmUp()).catch(() => {});
}

$('#btn-open').addEventListener('click', pickFile);
$('#btn-open').addEventListener('pointerenter', warmEngine);
$('#file-input').addEventListener('change', (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  openFile(f);
});

// Drag and drop anywhere
let dragDepth = 0;
addEventListener('dragenter', (e) => {
  if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
  dragDepth++;
  document.body.classList.add('dragover');
  warmEngine();
});
addEventListener('dragleave', () => {
  if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragover'); }
});
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('dragover');
  const item = [...(e.dataTransfer?.items || [])].find((i) => i.kind === 'file');
  const handlePromise = item?.getAsFileSystemHandle?.(); // must be called during the event
  const file = [...(e.dataTransfer?.files || [])].find(isPdf) || e.dataTransfer?.files?.[0];
  let handle = null;
  try { handle = (await handlePromise) || null; } catch {}
  if (handle && handle.kind !== 'file') handle = null;
  openFile(file, { handle });
});

// Installed app: "Open with" from the OS file manager
if ('launchQueue' in window) {
  launchQueue.setConsumer(async (params) => {
    const h = params.files?.[0];
    if (h) openFile(await h.getFile(), { handle: h });
  });
}

// Android share target (the service worker stashes the shared file)
if (new URLSearchParams(location.search).has('shared')) {
  history.replaceState(null, '', location.pathname);
  caches.open('smv-share').then(async (c) => {
    const res = await c.match('shared-file');
    if (!res) return;
    await c.delete('shared-file');
    const name = decodeURIComponent(res.headers.get('x-name') || 'Shared.pdf');
    openFile(new File([await res.blob()], name, { type: 'application/pdf' }));
  }).catch(() => {});
}

// ---------------------------------------------------------------- page state

let saveTimer = 0;
viewer.addEventListener('page', ({ detail: { page, end, numPages } }) => {
  const label = page === end ? `${page} / ${numPages}` : `${page}–${end} / ${numPages}`;
  $('#page-label').textContent = label;
  $('#present-page').textContent = label;
  $('#progress > div').style.width = `${(end / numPages) * 100}%`;
  $('#btn-prev').disabled = page <= 1;
  $('#btn-next').disabled = end >= numPages;
  $('#btn-spread').setAttribute('aria-pressed', String(viewer.spread));
  if (current?.rec) {
    clearTimeout(saveTimer);
    const id = current.rec.id;
    saveTimer = setTimeout(() => library.update(id, { lastPage: page }).catch(() => {}), 400);
  }
});
viewer.addEventListener('rotate', ({ detail }) => {
  if (current?.rec) library.update(current.rec.id, { rotation: detail.rotation }).catch(() => {});
});
viewer.addEventListener('error', ({ detail }) => {
  console.warn('[viewer]', detail);
  toast('A page couldn’t be drawn. Try again or switch the PDF engine in Settings.', { error: true });
});

// ---------------------------------------------------------------- gestures

attachGestures(viewerEl, {
  viewer,
  onTap(x, y, type) {
    const presenting = app.classList.contains('presenting');
    const w = viewerEl.clientWidth;
    if (viewer.zoom > 1.01) { if (presenting) showControls(); return; }
    const zones = settings.get('tapZones');
    const fx = x / w;
    let dir = 0;
    if (zones === 'sides') dir = fx < 1 / 3 ? -1 : fx > 2 / 3 ? 1 : 0;
    else if (zones === 'classic') dir = fx < 1 / 3 ? -1 : 1;
    else if (zones === 'halves') dir = fx < 0.5 ? -1 : 1;
    if (presenting && (dir === 0 || y < 56)) { toggleControls(); return; }
    if (dir > 0) viewer.next();
    else if (dir < 0) viewer.prev();
    if (presenting) hideControlsSoon();
  },
  onDoubleTap() {
    if (viewer.zoom > 1.01) { viewer.resetZoom(); return true; }
    return false;
  },
  onSwipe(dir) {
    if (!settings.get('swipe')) return;
    dir > 0 ? viewer.next() : viewer.prev();
  },
  onWheel: (() => {
    let acc = 0;
    let lastTurn = 0;
    let lastEvent = 0;
    return (dx, dy, shift) => {
      if (shift && !dx) [dx, dy] = [dy, 0];
      if (viewer.canPan) { viewer.panBy(-dx, -dy); return; }
      if (settings.get('wheel') !== 'turn') return;
      const now = performance.now();
      if (now - lastEvent > 250) acc = 0;
      lastEvent = now;
      acc += Math.abs(dy) > Math.abs(dx) ? dy : dx;
      if (Math.abs(acc) > 50 && now - lastTurn > 400) {
        acc > 0 ? viewer.next() : viewer.prev();
        acc = 0;
        lastTurn = now;
      }
    };
  })(),
});

// ---------------------------------------------------------------- present mode

let wakeLock = null;
let hideTimer = 0;
let wentFullscreen = false;

async function lockScreen() {
  if (!settings.get('wakeLock') || !navigator.wakeLock) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}

function startPresenting() {
  if (!viewer.engine) return;
  closeAll();
  app.classList.add('presenting');
  viewer.presenting = true;
  $('#btn-present span').textContent = 'Leave';
  $('#btn-present').title = 'Stop presenting (Esc)';
  if (viewer.zoom > 1) viewer.resetZoom(false);
  if (settings.get('fullscreen')) {
    const root = document.documentElement;
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (req) {
      wentFullscreen = true;
      Promise.resolve(req.call(root, { navigationUI: 'hide' })).catch(() => { wentFullscreen = false; });
    }
  }
  lockScreen();
  hideControlsSoon();
}

function stopPresenting() {
  app.classList.remove('presenting', 'controls-hidden');
  viewer.presenting = false;
  $('#btn-present span').textContent = 'Present';
  $('#btn-present').title = 'Present (P)';
  clearTimeout(hideTimer);
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {});
  }
  wentFullscreen = false;
}

const togglePresenting = () => (app.classList.contains('presenting') ? stopPresenting() : startPresenting());

function showControls() {
  app.classList.remove('controls-hidden');
  hideControlsSoon();
}
function hideControlsSoon() {
  clearTimeout(hideTimer);
  if (!app.classList.contains('presenting') || !settings.get('autoHide')) return;
  hideTimer = setTimeout(() => {
    if (!$('#more-menu').hidden) return hideControlsSoon();
    app.classList.add('controls-hidden');
  }, 3000);
}
function toggleControls() {
  if (app.classList.contains('controls-hidden')) showControls();
  else { clearTimeout(hideTimer); app.classList.add('controls-hidden'); }
}

for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
  document.addEventListener(ev, () => {
    const fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fs && wentFullscreen && app.classList.contains('presenting')) stopPresenting();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && app.classList.contains('presenting')) lockScreen();
});
$('#toolbar').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showControls(); });
viewerEl.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && app.classList.contains('presenting') && e.clientY < 70) showControls();
});

// ---------------------------------------------------------------- tools

function applyPaper() {
  const paper = settings.get('paper');
  app.classList.toggle('paper-sepia', paper === 'sepia');
  app.classList.toggle('paper-night', paper === 'night');
  $('#btn-night').setAttribute('aria-pressed', String(paper === 'night'));
}

let dayPaper = settings.get('paper') === 'night' ? 'white' : settings.get('paper');
function toggleNight() {
  const p = settings.get('paper');
  if (p !== 'night') dayPaper = p;
  settings.set('paper', p === 'night' ? dayPaper : 'night');
}

function applyFitButton() {
  const width = settings.get('fit') === 'width';
  const use = `#i-fit-${width ? 'page' : 'width'}`;
  const label = width ? 'Fit whole page' : 'Fit page width';
  $('#btn-fit use').setAttribute('href', use);
  $('#btn-fit').setAttribute('aria-label', label);
  $('#btn-fit').title = `${label} (F)`;
  const item = $('#more-menu [data-action="fit"]');
  item.querySelector('use').setAttribute('href', use);
  item.querySelector('span').textContent = label;
}

function applyPresentClasses() {
  app.classList.toggle('show-page-number', !!settings.get('pageNumber'));
  app.classList.toggle('show-progress', !!settings.get('progress'));
}

const toggleFit = () => settings.set('fit', settings.get('fit') === 'width' ? 'page' : 'width');
const toggleSpread = () => settings.set('layout', viewer.spread ? 'single' : 'spread');

const actions = {
  home: goHome,
  prev: () => viewer.prev(),
  next: () => viewer.next(),
  page: openGoTo,
  rotate: () => viewer.rotate(),
  fit: toggleFit,
  spread: toggleSpread,
  night: toggleNight,
  grid: openGrid,
  metronome: toggleMetronomePanel,
  help: () => openSheet($('#sheet-help')),
  settings: openSettings,
  present: togglePresenting,
};
for (const [name, fn] of Object.entries(actions)) {
  const btn = $(`#btn-${name}`);
  btn?.addEventListener('click', () => {
    fn();
    if (app.classList.contains('presenting')) hideControlsSoon();
  });
}
$('#btn-resume').addEventListener('click', resumeScore);

// "More" menu for narrow screens
const moreBtn = $('#btn-more');
const menu = $('#more-menu');
function setMenu(open) {
  menu.hidden = !open;
  moreBtn.setAttribute('aria-expanded', String(open));
  if (open) menu.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
}
moreBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(menu.hidden); });
menu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  setMenu(false);
  actions[b.dataset.action]?.();
});
document.addEventListener('pointerdown', (e) => {
  if (!menu.hidden && !menu.contains(e.target) && e.target !== moreBtn && !moreBtn.contains(e.target)) setMenu(false);
});
menu.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { setMenu(false); moreBtn.focus(); }
});

// ---------------------------------------------------------------- go to page

function openGoTo(prefill = '') {
  if (!viewer.engine) return;
  const input = $('#goto-input');
  input.max = viewer.numPages;
  input.placeholder = `1–${viewer.numPages}`;
  input.value = prefill;
  openSheet($('#sheet-goto'));
  setTimeout(() => { input.focus(); input.select(); }, 30);
}
$('#goto-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = parseInt($('#goto-input').value, 10);
  back();
  if (n) viewer.goTo(n);
});

// ---------------------------------------------------------------- page grid

let gridObserver = null;
function openGrid() {
  if (!viewer.engine) return;
  const list = $('#page-grid');
  list.textContent = '';
  gridObserver?.disconnect();
  gridObserver = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      gridObserver.unobserve(en.target);
      const p = Number(en.target.dataset.page);
      viewer.thumbnail(p, 120).then((bmp) => {
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext('2d').drawImage(bmp, 0, 0);
        en.target.querySelector('.thumb').replaceChildren(c);
      }).catch(() => {});
    }
  }, { root: $('#sheet-grid .sheet-body'), rootMargin: '300px' });
  const frag = document.createDocumentFragment();
  for (let p = 1; p <= viewer.numPages; p++) {
    const current = p >= viewer.page && p <= viewer.viewEnd;
    const btn = el('button', { type: 'button', dataset: { page: p }, 'aria-current': current ? 'page' : null, 'aria-label': `Page ${p}` },
      el('span', { class: 'thumb' }), el('span', {}, String(p)));
    btn.addEventListener('click', () => { back(); viewer.goTo(p); });
    frag.append(el('li', {}, btn));
  }
  list.append(frag);
  openSheet($('#sheet-grid'), { onClose: () => gridObserver?.disconnect() });
  for (const b of list.querySelectorAll('button')) gridObserver.observe(b);
  requestAnimationFrame(() => list.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }));
}

// ---------------------------------------------------------------- metronome

const met = {
  panel: $('#metronome'),
  bpm: $('#met-bpm'),
  toggle: $('#met-toggle'),
  beats: $('#met-beats'),
  flash: $('#beat-flash'),
};
function syncMetronome() {
  metronome.bpm = settings.get('bpm');
  metronome.beats = settings.get('beats');
  metronome.accent = settings.get('accent');
  metronome.volume = settings.get('volume') / 100;
  if (document.activeElement !== met.bpm) met.bpm.value = metronome.bpm;
  if (met.beats.children.length !== metronome.beats) {
    met.beats.replaceChildren(...Array.from({ length: Math.min(metronome.beats, 12) }, () => document.createElement('i')));
  }
}
function toggleMetronomePanel() {
  const open = met.panel.hidden;
  met.panel.hidden = !open;
  $('#btn-metronome').setAttribute('aria-pressed', String(open));
  if (!open) metronome.stop();
}
metronome.addEventListener('state', () => {
  met.toggle.setAttribute('aria-pressed', String(metronome.running));
  met.toggle.setAttribute('aria-label', metronome.running ? 'Stop metronome' : 'Start metronome');
  met.toggle.querySelector('use').setAttribute('href', metronome.running ? '#i-stop' : '#i-play');
  if (!metronome.running) for (const i of met.beats.children) i.className = '';
});
metronome.addEventListener('beat', ({ detail: { beat, strong } }) => {
  [...met.beats.children].forEach((i, n) => { i.className = n === beat ? `on${strong ? ' accent' : ''}` : ''; });
  if (settings.get('flash')) {
    met.flash.className = 'beat-flash';
    void met.flash.offsetWidth;
    met.flash.className = `beat-flash on${strong ? ' accent' : ''}`;
  }
});
met.toggle.addEventListener('click', () => metronome.toggle());
$('#met-down').addEventListener('click', () => settings.set('bpm', Math.max(20, settings.get('bpm') - 1)));
$('#met-up').addEventListener('click', () => settings.set('bpm', Math.min(300, settings.get('bpm') + 1)));
met.bpm.addEventListener('change', () => settings.set('bpm', Math.min(300, Math.max(20, parseInt(met.bpm.value, 10) || 100))));
$('#met-tap').addEventListener('click', () => {
  const bpm = metronome.tap();
  if (bpm) settings.set('bpm', bpm);
});
$('#met-close').addEventListener('click', toggleMetronomePanel);

// ---------------------------------------------------------------- settings sheet

let refreshStorage = () => {};
function renderStorage(box) {
  const status = el('p', { class: 'setting-status' });
  const folderRow = el('div', { class: 'setting-actions' });
  const actionsRow = el('div', { class: 'setting-actions' });
  box.append(status, folderRow, actionsRow);
  refreshStorage = async () => {
    const [{ usage, quota, persisted }, list, folder] = await Promise.all([
      library.usage(), library.list().catch(() => []), library.getFolder().catch(() => null),
    ]);
    const copies = list.filter((r) => r.stored).length;
    status.textContent = `${list.length} score${list.length === 1 ? '' : 's'} in history, ${copies} saved on this device. `
      + `Using ${formatBytes(usage)}${quota ? ` of ${formatBytes(quota)} available` : ''}. `
      + (persisted ? 'Storage is protected from automatic clean-up.' : 'The browser may clear this storage if the device runs low on space.');
    folderRow.replaceChildren();
    if (support.folder) {
      folderRow.append(el('button', { type: 'button', class: 'secondary-btn', onclick: connectFolder }, icon('folder'), folder ? `Change folder (${folder.name})` : 'Connect a music folder'));
      if (folder) folderRow.append(el('button', { type: 'button', class: 'secondary-btn', onclick: async () => { await library.forgetFolder(); refreshStorage(); renderHome(); } }, 'Disconnect folder'));
    }
    actionsRow.replaceChildren(
      ...(!persisted && support.persist ? [el('button', { type: 'button', class: 'secondary-btn', onclick: async () => { const ok = await library.requestPersist(); toast(ok ? 'Storage protected.' : 'The browser didn’t allow it. It usually does once the site is installed or used often.'); refreshStorage(); } }, 'Protect storage')] : []),
      el('button', { type: 'button', class: 'secondary-btn', disabled: !copies, onclick: async () => { await library.clearCopies(); toast('Saved copies deleted. History kept.'); refreshStorage(); renderHome(); } }, 'Delete saved copies'),
      el('button', { type: 'button', class: 'secondary-btn danger-btn', disabled: !list.length, onclick: clearLibrary }, 'Clear library'),
    );
  };
}

let clearArmed = 0;
async function clearLibrary(e) {
  const btn = e.currentTarget;
  if (Date.now() - clearArmed > 4000) {
    clearArmed = Date.now();
    btn.textContent = 'Tap again to delete everything';
    setTimeout(() => { if (btn.isConnected) btn.textContent = 'Clear library'; }, 4000);
    return;
  }
  clearArmed = 0;
  await library.clear();
  toast('Library cleared.');
  refreshStorage();
  renderHome();
}

function renderAbout(box) {
  box.className = 'about';
  box.append(
    el('p', {}, 'A free, open-source sheet music reader. Your PDFs are opened by your browser and never uploaded; the library lives only in this browser on this device.'),
    el('p', {}, 'Made by ', el('a', { href: 'https://isaachlloyd.com/' }, 'Isaac Lloyd'), '. ', el('a', { href: 'https://github.com/ilslaoaycd/sheet-music-viewer' }, 'Source code on GitHub'), '. PDF rendering by PDFium (WebAssembly) with pdf.js as a fallback.'),
    el('div', { class: 'setting-actions' }, el('button', { type: 'button', class: 'secondary-btn', onclick: () => { settings.reset(); toast('Settings reset.'); } }, 'Reset all settings')),
  );
}

let settingsBuilt = false;
function openSettings() {
  const dlg = $('#sheet-settings');
  if (!settingsBuilt) {
    dlg.classList.add('settings');
    const nav = buildSettingsForm($('#settings-body'), { storage: renderStorage, about: renderAbout });
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-section]');
      if (!b) return;
      for (const s of dlg.querySelectorAll('.settings-section')) s.classList.toggle('active', s.dataset.section === b.dataset.section);
      pushScreen(dlg, b.dataset.section, b.textContent);
    });
    settingsBuilt = true;
  }
  refreshStorage();
  openSheet(dlg);
}

settings.onChange((key) => {
  if (key === 'paper') applyPaper();
  if (key === 'fit') applyFitButton();
  if (['pageNumber', 'progress'].includes(key)) applyPresentClasses();
  if (['bpm', 'beats', 'accent', 'volume'].includes(key)) syncMetronome();
  if (['layout', 'cover', 'fit', 'quality'].includes(key) && viewer.engine) viewer.show({ page: viewer.page, keep: key === 'quality' });
  if (key === 'prefetch' && viewer.engine) viewer.show({ page: viewer.page, keep: true });
  if (key === 'engine' && viewer.engine) toast('The engine change applies to the next score you open.');
  if (key === 'keepCopies' && settings.get(key) && current?.rec) {
    library.saveCopy(current.rec, current.file).then(() => refreshStorage()).catch(() => {});
  }
  if (key === 'autoHide') settings.get(key) ? hideControlsSoon() : showControls();
});

// ---------------------------------------------------------------- home / library

const thumbUrls = new Map();
let folderFiles = [];

async function renderHome() {
  let list = [];
  try { list = await library.list(); } catch { /* storage unavailable */ }
  const q = $('#recent-search').value.trim().toLowerCase();
  const shown = q ? list.filter((r) => r.name.toLowerCase().includes(q)) : list;
  $('#recent-shelf').hidden = !list.length;
  $('#recent-search').hidden = list.length < 8;
  const ul = $('#recent-list');
  for (const u of thumbUrls.values()) URL.revokeObjectURL(u);
  thumbUrls.clear();
  ul.replaceChildren(...shown.map((rec) => {
    let thumb;
    if (rec.thumb) {
      const url = URL.createObjectURL(rec.thumb);
      thumbUrls.set(rec.id, url);
      thumb = el('img', { src: url, alt: '', loading: 'lazy', decoding: 'async' });
    } else thumb = icon('music');
    const name = rec.name.replace(/\.pdf$/i, '');
    const meta = [rec.pages ? `Page ${Math.min(rec.lastPage || 1, rec.pages)} of ${rec.pages}` : null, timeAgo(rec.lastOpened)].filter(Boolean).join(' · ');
    return el('li', { class: 'score-card' },
      el('button', { type: 'button', class: 'open', title: rec.name, onclick: () => openRecent(rec) },
        el('span', { class: 'score-thumb' }, thumb),
        el('span', { class: 'score-title' }, name),
        el('span', { class: 'score-meta' }, meta + (rec.stored || rec.handle ? '' : ' · not saved'))),
      el('span', { class: 'score-actions' },
        el('button', { type: 'button', class: rec.pinned ? 'pinned' : '', 'aria-label': rec.pinned ? `Unpin ${name}` : `Pin ${name}`, title: rec.pinned ? 'Unpin' : 'Pin to the top', onclick: async () => { await library.update(rec.id, { pinned: !rec.pinned }); renderHome(); } }, icon('star')),
        el('button', { type: 'button', 'aria-label': `Remove ${name} from this device`, title: 'Remove from this device', onclick: async () => { await library.remove(rec.id); toast(`Removed “${name}”`); renderHome(); } }, icon('trash'))));
  }));
  renderFolder();
}
$('#recent-search').addEventListener('input', renderHome);

async function openRecent(rec) {
  warmEngine();
  setLoading(true, rec.name);
  const file = await library.getFile(rec).catch(() => null);
  setLoading(false);
  if (!file) {
    toast(`“${rec.name}” isn’t saved on this device any more. Open it again to add it back.`, { error: true, ms: 5000 });
    return;
  }
  openFile(file, { handle: rec.handle });
}

async function connectFolder() {
  try {
    const dir = await showDirectoryPicker({ id: 'smv-folder', mode: 'read' });
    await library.setFolder(dir);
    folderFiles = [];
    await renderFolder(true);
    refreshStorage();
    $('#folder-shelf').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    if (err.name !== 'AbortError') toast('Couldn’t open that folder.', { error: true });
  }
}

async function renderFolder(rescan = false) {
  $('#btn-folder').hidden = !support.folder;
  if (!support.folder) return;
  const dir = await library.getFolder().catch(() => null);
  $('#folder-shelf').hidden = !dir;
  $('#btn-folder').hidden = !!dir;
  if (!dir) return;
  $('#folder-name').textContent = dir.name;
  const granted = await permission(dir);
  $('#btn-folder-grant').hidden = granted;
  $('#folder-search').hidden = !granted;
  if (!granted) { $('#folder-list').replaceChildren(); return; }
  if (rescan || !folderFiles.length) {
    $('#folder-list').replaceChildren(el('li', {}, el('span', { class: 'path' }, 'Looking for PDFs…')));
    try { folderFiles = await library.listFolder(dir); } catch { folderFiles = []; }
  }
  const q = $('#folder-search').value.trim().toLowerCase();
  const shown = q ? folderFiles.filter((f) => `${f.path}/${f.name}`.toLowerCase().includes(q)) : folderFiles;
  $('#folder-list').replaceChildren(...(shown.length ? shown.slice(0, 500).map((f) => el('li', {},
    el('button', { type: 'button', onclick: async () => { warmEngine(); openFile(await f.handle.getFile(), { handle: f.handle }); } },
      icon('file'), el('span', {}, f.name.replace(/\.pdf$/i, ''), f.path ? el('span', { class: 'path' }, f.path) : null))))
    : [el('li', {}, el('span', { class: 'path' }, q ? 'No matches.' : 'No PDFs in this folder.'))]));
}
$('#btn-folder').addEventListener('click', connectFolder);
$('#btn-folder-refresh').addEventListener('click', () => renderFolder(true));
$('#folder-search').addEventListener('input', () => renderFolder());
$('#btn-folder-grant').addEventListener('click', async () => {
  const dir = await library.getFolder();
  if (dir && (await permission(dir, true))) renderFolder(true);
});

// ---------------------------------------------------------------- keyboard & pedals

const typing = (t) => t?.closest?.('input, textarea, select, [contenteditable="true"]');

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  if (anyOpen() || typing(e.target)) return;
  if (!menu.hidden) return;
  const k = e.key;
  const inScore = app.dataset.view === 'score' && viewer.engine;
  const presenting = app.classList.contains('presenting');
  let handled = true;

  const forward = (settings.get('keysPage') && k === 'PageDown')
    || (settings.get('keysArrows') && (k === 'ArrowRight' || k === 'ArrowDown'))
    || (settings.get('keysSpace') && ((k === ' ' && !e.shiftKey) || k === 'Enter'));
  const backward = (settings.get('keysPage') && k === 'PageUp')
    || (settings.get('keysArrows') && (k === 'ArrowLeft' || k === 'ArrowUp'))
    || (settings.get('keysSpace') && k === ' ' && e.shiftKey);

  if (inScore && forward) viewer.next();
  else if (inScore && backward) viewer.prev();
  else if (inScore && k === 'Home') viewer.first();
  else if (inScore && k === 'End') viewer.last();
  else if (inScore && /^[0-9]$/.test(k) && k !== '0') openGoTo(k);
  else if (inScore && (k === 'g' || k === 'G')) openGoTo();
  else if (inScore && (k === 't' || k === 'T')) openGrid();
  else if (inScore && (k === 'r' || k === 'R')) viewer.rotate();
  else if (inScore && (k === 'f' || k === 'F')) toggleFit();
  else if (inScore && (k === 'd' || k === 'D')) toggleSpread();
  else if (inScore && (k === 'p' || k === 'P')) togglePresenting();
  else if (inScore && (k === '+' || k === '=')) viewer.zoomBy(1.25);
  else if (inScore && (k === '-' || k === '_')) viewer.zoomBy(0.8);
  else if (inScore && k === '0') viewer.resetZoom();
  else if (inScore && k === 'Escape' && presenting) stopPresenting();
  else if (k === 'n' || k === 'N') toggleNight();
  else if (k === 'm' || k === 'M') toggleMetronomePanel();
  else if (k === 'l' || k === 'L') (inScore ? goHome() : resumeScore());
  else if (k === ',') openSettings();
  else if (k === '?' || k === 'F1' || (k === '/' && e.shiftKey)) openSheet($('#sheet-help'));
  else if (k === 'o' || k === 'O') pickFile();
  else handled = false;

  if (handled) {
    e.preventDefault(); // also stops Space/Enter from "clicking" a focused toolbar button
    if (presenting && (forward || backward)) hideControlsSoon();
  }
}, true);

// ---------------------------------------------------------------- startup

applyPaper();
applyFitButton();
applyPresentClasses();
syncMetronome();
setView('home');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(window.SMV?.sw || './sw.js', { scope: './' }).catch((err) => console.warn('[sw]', err));
  });
}

window.smv = { viewer, library, settings, metronome, openFile, SCHEMA }; // handy for debugging in the console

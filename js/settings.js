// One schema drives the defaults, the settings form and localStorage.
const KEY = 'smv:settings';

export const SCHEMA = [
  { id: 'turning', title: 'Page turning', items: [
    { key: 'tapZones', label: 'Tap to turn', hint: 'Tap the right side to go forward, the left side to go back', type: 'select', default: 'sides', options: [
      ['sides', 'Outer thirds'],
      ['classic', 'Left third back, rest forward'],
      ['halves', 'Left / right halves'],
      ['off', 'Off'],
    ] },
    { key: 'swipe', label: 'Swipe to turn pages', type: 'toggle', default: true },
    { key: 'keysPage', label: 'Page Up / Page Down', hint: 'Sent by most page-turner pedals', type: 'toggle', default: true },
    { key: 'keysArrows', label: 'Arrow keys', type: 'toggle', default: true },
    { key: 'keysSpace', label: 'Space and Enter go forward', type: 'toggle', default: true },
    { key: 'wheel', label: 'Mouse wheel', type: 'select', default: 'turn', options: [['turn', 'Turns pages'], ['pan', 'Only scrolls']] },
    { key: 'animation', label: 'Page turn effect', type: 'select', default: 'none', options: [['none', 'None (fastest)'], ['fade', 'Quick fade']] },
  ] },
  { id: 'display', title: 'Display', items: [
    { key: 'layout', label: 'Pages at once', type: 'select', default: 'single', options: [['single', 'One page'], ['spread', 'Two pages'], ['auto', 'Two when wide']] },
    { key: 'cover', label: 'First page on its own', hint: 'In two-page view, like a book cover', type: 'toggle', default: true },
    { key: 'fit', label: 'Fit', hint: 'Page width scrolls down before turning', type: 'select', default: 'page', options: [['page', 'Whole page'], ['width', 'Page width']] },
    { key: 'paper', label: 'Paper', type: 'select', default: 'white', options: [['white', 'White'], ['sepia', 'Warm'], ['night', 'Night (inverted)']] },
  ] },
  { id: 'present', title: 'Presenting', items: [
    { key: 'fullscreen', label: 'Go full screen', type: 'toggle', default: true },
    { key: 'wakeLock', label: 'Keep the screen awake', type: 'toggle', default: true },
    { key: 'autoHide', label: 'Hide controls after 3 seconds', type: 'toggle', default: true },
    { key: 'lockZoom', label: 'Lock zoom while presenting', hint: 'So a stray pinch can’t zoom the page', type: 'toggle', default: true },
    { key: 'pageNumber', label: 'Show the page number', type: 'toggle', default: true },
    { key: 'progress', label: 'Show a progress bar', type: 'toggle', default: true },
  ] },
  { id: 'metronome', title: 'Metronome', items: [
    { key: 'bpm', label: 'Tempo (BPM)', type: 'number', min: 20, max: 300, default: 100 },
    { key: 'beats', label: 'Beats per bar', type: 'select', default: 4, options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 12].map((n) => [n, String(n)]) },
    { key: 'accent', label: 'Accent the first beat', type: 'toggle', default: true },
    { key: 'volume', label: 'Volume', type: 'range', min: 0, max: 100, default: 70 },
    { key: 'flash', label: 'Flash the screen edge on each beat', type: 'toggle', default: false },
  ] },
  { id: 'library', title: 'Library & storage', items: [
    { key: 'keepCopies', label: 'Keep a copy of opened scores on this device', hint: 'So they reopen in one tap. Stored privately in this browser, never uploaded.', type: 'toggle', default: true },
    { key: 'resume', label: 'Reopen scores at the last page', type: 'toggle', default: true },
    { type: 'custom', id: 'storage' },
  ] },
  { id: 'performance', title: 'Performance', items: [
    { key: 'quality', label: 'Sharpness', type: 'select', default: 'auto', options: [['battery', 'Battery saver'], ['auto', 'Automatic'], ['high', 'Extra sharp']] },
    { key: 'prefetch', label: 'Pages to prepare ahead', hint: 'Makes page turns instant', type: 'select', default: 2, options: [0, 1, 2, 3, 4].map((n) => [n, String(n)]) },
    { key: 'engine', label: 'PDF engine', hint: 'Switch if a score doesn’t look right', type: 'select', default: 'auto', options: [['auto', 'PDFium (fastest)'], ['pdfjs', 'pdf.js']] },
  ] },
  { id: 'about', title: 'About', items: [{ type: 'custom', id: 'about' }] },
];

const DEFAULTS = Object.fromEntries(SCHEMA.flatMap((s) => s.items).filter((i) => i.key).map((i) => [i.key, i.default]));

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}

const values = load();
const listeners = new Set();

export const settings = {
  get: (k) => values[k],
  all: () => ({ ...values }),
  set(k, v) {
    if (values[k] === v) return;
    values[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(values)); } catch {}
    for (const fn of listeners) fn(k, v);
  },
  reset() {
    for (const k of Object.keys(DEFAULTS)) this.set(k, DEFAULTS[k]);
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

/**
 * Build the settings form into `body`. `custom` maps custom item ids to render functions.
 * Returns the section ids, for the phone navigation list.
 */
export function buildSettingsForm(body, custom = {}) {
  body.textContent = '';
  const nav = document.createElement('ul');
  nav.className = 'settings-nav';
  body.append(nav);
  const controls = new Map();

  for (const section of SCHEMA) {
    const li = document.createElement('li');
    const navBtn = document.createElement('button');
    navBtn.type = 'button';
    navBtn.textContent = section.title;
    navBtn.dataset.section = section.id;
    li.append(navBtn);
    nav.append(li);

    const sec = document.createElement('section');
    sec.className = 'settings-section';
    sec.dataset.section = section.id;
    const h = document.createElement('h3');
    h.textContent = section.title;
    sec.append(h);

    for (const item of section.items) {
      if (item.type === 'custom') {
        const box = document.createElement('div');
        box.dataset.custom = item.id;
        sec.append(box);
        custom[item.id]?.(box);
        continue;
      }
      const row = document.createElement('label');
      row.className = 'setting';
      const text = document.createElement('span');
      text.textContent = item.label;
      if (item.hint) {
        const small = document.createElement('small');
        small.textContent = item.hint;
        text.append(small);
      }
      row.append(text);
      let input;
      if (item.type === 'toggle') {
        const wrap = document.createElement('span');
        wrap.className = 'switch';
        input = document.createElement('input');
        input.type = 'checkbox';
        input.role = 'switch';
        wrap.append(input, document.createElement('i'));
        row.append(wrap);
        input.addEventListener('change', () => settings.set(item.key, input.checked));
      } else if (item.type === 'select') {
        input = document.createElement('select');
        for (const [val, label] of item.options) input.add(new Option(label, String(val)));
        row.append(input);
        input.addEventListener('change', () => {
          const raw = input.value;
          settings.set(item.key, typeof item.default === 'number' ? Number(raw) : raw);
        });
      } else {
        input = document.createElement('input');
        input.type = item.type;
        input.min = item.min;
        input.max = item.max;
        row.append(input);
        input.addEventListener(item.type === 'range' ? 'input' : 'change', () => {
          const n = Math.min(item.max, Math.max(item.min, Math.round(Number(input.value) || item.default)));
          settings.set(item.key, n);
        });
      }
      controls.set(item.key, { input, item });
      sec.append(row);
    }
    body.append(sec);
  }

  const sync = () => {
    for (const [key, { input, item }] of controls) {
      const v = settings.get(key);
      if (item.type === 'toggle') input.checked = !!v;
      else if (document.activeElement !== input) input.value = String(v);
    }
  };
  sync();
  settings.onChange(sync);
  return nav;
}

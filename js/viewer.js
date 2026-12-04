// Document lifecycle, layout (fit page/width, one or two pages), rotation, zoom/pan,
// and a prioritized render queue with an LRU bitmap cache so page turns are instant.
import { settings } from './settings.js';
import { EngineError } from './engines/common.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const lowMemory = coarse || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const CACHE_PX = lowMemory ? 40e6 : 96e6; // ~160 MB / ~380 MB of decoded pixels at most
const THUMB_MAX = 150;
const MAX_ZOOM = 6;

function limits() {
  switch (settings.get('quality')) {
    case 'battery': return { dprCap: 1.5, maxPx: 4e6 };
    case 'high': return { dprCap: 4, maxPx: 16e6 }; // iOS Safari's canvas limit is 16.7 MP
    default: return { dprCap: 3, maxPx: lowMemory ? 8e6 : 12e6 };
  }
}

async function createEngine(kind) {
  if (kind === 'pdfjs') {
    const { PdfjsEngine } = await import('./engines/pdfjs.js');
    return new PdfjsEngine();
  }
  const { PdfiumEngine } = await import('./engines/pdfium.js');
  return new PdfiumEngine();
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Viewer extends EventTarget {
  engine = null;
  numPages = 0;
  page = 1; // first page of the current view
  rotation = 0;
  zoom = 1;
  tx = 0;
  ty = 0;
  presenting = false;
  L = null; // current layout

  #gen = 0;
  #seq = 0;
  #sizes = new Map();
  #jobs = new Map();
  #busy = false;
  #cache = new Map(); // key -> { bmp, page, rot, px }
  #cachePx = 0;
  #thumbs = new Map();
  #canvases = [];
  #hiResTimer = 0;
  #shown = 0; // first page of the view currently on screen
  #pending = false; // a layout for a new view is in flight
  #spinnerTimer = 0;

  constructor(container, stage, spinner) {
    super();
    this.container = container;
    this.stage = stage;
    this.spinner = spinner;
    let t = 0;
    new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => this.engine && this.show({ keep: true }), 90);
    }).observe(container);
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener?.('change', () => this.engine && this.redraw());
  }

  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  get spread() {
    const l = settings.get('layout');
    if (l === 'spread') return true;
    if (l === 'auto') {
      const w = this.container.clientWidth, h = this.container.clientHeight;
      return w > h * 1.15 && w >= 700;
    }
    return false;
  }

  get canZoom() { return !(this.presenting && settings.get('lockZoom')); }

  // ---------- document ----------

  async open(blob, { askPassword, onProgress } = {}) {
    this.close();
    const gen = this.#gen;
    const pref = settings.get('engine');
    const order = pref === 'pdfjs' ? ['pdfjs']
      : typeof WebAssembly === 'object' && typeof Worker === 'function' ? ['pdfium', 'pdfjs'] : ['pdfjs'];
    let lastErr;
    for (const kind of order) {
      let engine;
      try {
        engine = await createEngine(kind);
        const info = await engine.open(await blob.arrayBuffer(), { askPassword, onProgress });
        if (gen !== this.#gen) { engine.destroy(); throw new EngineError('cancelled', 'Cancelled.'); }
        this.engine = engine;
        this.numPages = info.numPages;
        if (!this.numPages) throw new EngineError('invalid', 'This PDF has no pages.');
        return info;
      } catch (err) {
        engine?.destroy();
        lastErr = err instanceof EngineError ? err : new EngineError('unknown', err?.message || String(err));
        if (['password', 'cancelled'].includes(lastErr.code)) break;
        console.warn(`[viewer] ${kind} failed:`, err);
      }
    }
    this.engine = null;
    throw lastErr;
  }

  close() {
    this.#gen++;
    this.#seq++;
    for (const job of this.#jobs.values()) job.reject(new EngineError('cancelled', 'Closed.'));
    this.#jobs.clear();
    for (const { bmp } of this.#cache.values()) bmp.close?.();
    this.#cache.clear();
    this.#cachePx = 0;
    for (const bmp of this.#thumbs.values()) bmp.close?.();
    this.#thumbs.clear();
    this.#sizes.clear();
    this.engine?.destroy();
    this.engine = null;
    this.numPages = 0;
    this.page = 1;
    this.rotation = 0;
    this.zoom = 1;
    this.L = null;
    this.#shown = 0;
    this.#pending = false;
    this.stage.textContent = '';
    this.#canvases = [];
  }

  async #size(p) {
    let s = this.#sizes.get(p);
    if (!s) {
      s = await this.engine.pageSize(p);
      this.#sizes.set(p, s);
    }
    return this.rotation % 180 ? { width: s.height, height: s.width } : s;
  }

  // ---------- views (one page or a two-page spread) ----------

  viewStart(p) {
    p = clamp(p, 1, this.numPages);
    if (!this.spread) return p;
    if (settings.get('cover')) return p === 1 ? 1 : p - (p % 2);
    return p - ((p + 1) % 2);
  }

  viewPages(start) {
    if (!this.spread) return [start];
    if (settings.get('cover') && start === 1) return [1];
    return start + 1 <= this.numPages ? [start, start + 1] : [start];
  }

  #nextStart(start) {
    const n = start + this.viewPages(start).length;
    return n <= this.numPages ? n : null;
  }

  #prevStart(start) {
    return start > 1 ? this.viewStart(start - 1) : null;
  }

  get viewEnd() {
    const pages = this.viewPages(this.page);
    return pages[pages.length - 1];
  }

  async #layout(pages) {
    const W = this.container.clientWidth;
    const H = this.container.clientHeight;
    const sizes = await Promise.all(pages.map((p) => this.#size(p)));
    const pad = this.presenting || W < 600 ? 0 : 12;
    const ratios = sizes.map((s) => s.width / s.height);
    const sum = ratios.reduce((a, b) => a + b, 0);
    const availW = Math.max(50, W - pad * 2);
    const availH = Math.max(50, H - pad * 2);
    const h = settings.get('fit') === 'width' ? availW / sum : Math.min(availH, availW / sum);
    const slots = pages.map((page, i) => ({ page, w: Math.floor(ratios[i] * h), h: Math.floor(h) }));
    return { pages, slots, W, H, pad, Sw: slots.reduce((a, s) => a + s.w, 0), Sh: Math.floor(h) };
  }

  #pixels(slot, zoom = this.zoom) {
    const { dprCap, maxPx } = limits();
    const d = Math.min(devicePixelRatio || 1, dprCap) * zoom;
    let w = Math.round(slot.w * d);
    let h = Math.round(slot.h * d);
    if (w * h > maxPx) {
      const s = Math.sqrt(maxPx / (w * h));
      w = Math.floor(w * s);
      h = Math.floor(h * s);
    }
    return { w: Math.max(1, w), h: Math.max(1, h) };
  }

  #key(page, w, h) { return `${page}|${w}x${h}|${this.rotation}`; }

  // ---------- showing a view ----------

  /** Show the view containing page p. edge: 'top' | 'bottom'. keep: re-layout in place (resize). */
  async show({ page = this.page, edge = 'top', keep = false } = {}) {
    if (!this.engine) return;
    const seq = ++this.#seq;
    const start = this.viewStart(page);
    const changed = start !== this.#shown || !this.L;
    this.page = start; // updated synchronously so rapid pedal presses chain correctly
    this.#pending = true;
    const L = await this.#layout(this.viewPages(start));
    if (seq !== this.#seq) return;
    this.#pending = false;
    const prevL = this.L;
    this.#shown = start;
    this.L = L;

    // canvases
    while (this.#canvases.length < L.slots.length) {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      this.#canvases.push(c);
    }
    this.#canvases.length = L.slots.length;
    this.stage.replaceChildren(...this.#canvases);
    L.slots.forEach((s, i) => {
      const c = this.#canvases[i];
      c.style.width = `${s.w}px`;
      c.style.height = `${s.h}px`;
      c.setAttribute('aria-label', `Page ${s.page} of ${this.numPages}`);
      c.setAttribute('role', 'img');
    });
    this.stage.style.width = `${L.Sw}px`;
    this.stage.style.height = `${L.Sh}px`;

    // position
    if (keep && prevL && !changed) {
      // keep relative scroll position after a resize
      const fy = prevL.Sh ? (this.ty - prevL.pad) / (prevL.Sh * this.zoom) : 0;
      this.zoom = 1;
      this.tx = L.pad;
      this.ty = L.pad + fy * L.Sh;
    } else {
      this.zoom = 1;
      this.tx = L.pad;
      this.ty = edge === 'bottom' ? L.H - L.Sh - L.pad : L.pad;
    }
    this.#apply(false);

    if (changed && settings.get('animation') === 'fade') {
      this.stage.classList.remove('fade');
      void this.stage.offsetWidth;
      this.stage.classList.add('fade');
    }

    this.#drawAll(seq);
    this.#emit('page', { page: this.page, end: this.viewEnd, numPages: this.numPages });
    this.#prefetch(seq);
  }

  /** Re-render the current view at the current zoom without moving. */
  redraw() {
    if (!this.L) return;
    this.#drawAll(this.#seq);
  }

  #drawAll(seq) {
    const wanted = new Set();
    let pending = 0;
    this.L.slots.forEach((slot, i) => {
      const canvas = this.#canvases[i];
      const { w, h } = this.#pixels(slot);
      const key = this.#key(slot.page, w, h);
      wanted.add(key);
      canvas.dataset.key = key;
      const hit = this.#cache.get(key);
      if (hit) {
        this.#touch(key, hit);
        paint(canvas, hit.bmp);
        canvas.dataset.page = slot.page;
        canvas.dataset.rot = this.rotation;
        return;
      }
      if (canvas.dataset.page !== String(slot.page) || canvas.dataset.rot !== String(this.rotation)) {
        const ph = this.#placeholder(slot.page);
        if (ph) paint(canvas, ph);
        else { canvas.width = 1; canvas.height = 1; }
      }
      canvas.dataset.page = slot.page;
      canvas.dataset.rot = this.rotation;
      pending++;
      this.#request(slot.page, w, h, 0).then((bmp) => {
        if (canvas.dataset.key === key) paint(canvas, bmp);
      }, (err) => {
        if (err?.code !== 'cancelled' && err?.code !== 'dropped') this.#emit('error', err);
      }).finally(() => {
        if (--pending === 0) this.#setSpinner(false);
      });
    });
    this.#dropStale(wanted);
    this.#setSpinner(pending > 0);
  }

  #setSpinner(on) {
    clearTimeout(this.#spinnerTimer);
    if (on) this.#spinnerTimer = setTimeout(() => { this.spinner.hidden = false; }, 250);
    else this.spinner.hidden = true;
  }

  #placeholder(page) {
    let best = null;
    for (const e of this.#cache.values()) {
      if (e.page === page && e.rot === this.rotation && (!best || e.px > best.px)) best = e;
    }
    return best?.bmp || null;
  }

  async #prefetch(seq) {
    const n = settings.get('prefetch');
    if (!n) return;
    const targets = [];
    let s = this.page;
    for (let i = 0; i < n; i++) {
      s = this.#nextStart(s);
      if (!s) break;
      targets.push([s, 1 + i]);
    }
    const back = this.#prevStart(this.page);
    if (back) targets.push([back, 1.5]);
    for (const [start, prio] of targets) {
      const L = await this.#layout(this.viewPages(start));
      if (seq !== this.#seq) return;
      for (const slot of L.slots) {
        const { w, h } = this.#pixels(slot, 1);
        this.#request(slot.page, w, h, prio).catch(() => {});
      }
    }
  }

  // ---------- render queue + cache ----------

  #request(page, w, h, prio, { cache = true } = {}) {
    const key = this.#key(page, w, h) + (cache ? '' : '|t');
    const hit = cache && this.#cache.get(key);
    if (hit) { this.#touch(key, hit); return Promise.resolve(hit.bmp); }
    let job = this.#jobs.get(key);
    if (job) {
      job.prio = Math.min(job.prio, prio);
      return job.promise;
    }
    job = { key, page, w, h, rot: this.rotation, prio, cache, gen: this.#gen };
    job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    this.#jobs.set(key, job);
    this.#pump();
    return job.promise;
  }

  #dropStale(wanted) {
    for (const [key, job] of this.#jobs) {
      if (!job.running && job.prio < 5 && !wanted.has(key)) {
        this.#jobs.delete(key);
        job.reject(Object.assign(new Error('dropped'), { code: 'dropped' }));
      }
    }
  }

  async #pump() {
    if (this.#busy) return;
    this.#busy = true;
    try {
      while (this.#jobs.size) {
        let job = null;
        for (const j of this.#jobs.values()) if (!job || j.prio < job.prio) job = j;
        job.running = true;
        const engine = this.engine;
        try {
          const bmp = await engine.render(job.page, job.w, job.h, job.rot);
          if (job.gen !== this.#gen) { bmp.close?.(); job.reject(new EngineError('cancelled', 'Closed.')); continue; }
          if (job.cache) this.#put(job.key, { bmp, page: job.page, rot: job.rot, px: job.w * job.h });
          job.resolve(bmp);
        } catch (err) {
          job.reject(err);
        } finally {
          if (this.#jobs.get(job.key) === job) this.#jobs.delete(job.key);
        }
      }
    } finally {
      this.#busy = false;
    }
  }

  #touch(key, entry) {
    this.#cache.delete(key);
    this.#cache.set(key, entry);
  }

  #put(key, entry) {
    this.#cache.set(key, entry);
    this.#cachePx += entry.px;
    const keep = new Set(this.#canvases.map((c) => c.dataset.key));
    for (const [k, e] of this.#cache) {
      if (this.#cachePx <= CACHE_PX || this.#cache.size <= 2) break;
      if (keep.has(k) || k === key) continue;
      this.#cache.delete(k);
      this.#cachePx -= e.px;
      e.bmp.close?.();
    }
  }

  /** Small render of a page for the page grid / library (separately cached). */
  async thumbnail(page, width = 160) {
    const k = `${page}|${width}|${this.rotation}`;
    const hit = this.#thumbs.get(k);
    if (hit) return hit;
    const s = await this.#size(page);
    const w = Math.round(width * Math.min(devicePixelRatio || 1, 2));
    const h = Math.round(w * s.height / s.width);
    const bmp = await this.#request(page, w, h, 5, { cache: false });
    this.#thumbs.set(k, bmp);
    if (this.#thumbs.size > THUMB_MAX) {
      const [oldK, old] = this.#thumbs.entries().next().value;
      this.#thumbs.delete(oldK);
      old.close?.();
    }
    return bmp;
  }

  /** JPEG snapshot of page 1 for the library card. */
  async snapshot(width = 240) {
    const bmp = await this.thumbnail(1, width / Math.min(devicePixelRatio || 1, 2));
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bmp.width, bmp.height)
      : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
    c.getContext('2d').drawImage(bmp, 0, 0);
    return c.convertToBlob ? c.convertToBlob({ type: 'image/jpeg', quality: 0.75 })
      : new Promise((r) => c.toBlob(r, 'image/jpeg', 0.75));
  }

  // ---------- navigation ----------

  #canScroll(dir) {
    const L = this.L;
    if (!L || this.#pending) return false;
    const C = L.Sh * this.zoom;
    if (C + L.pad * 2 <= L.H + 1) return false;
    return dir > 0 ? this.ty > L.H - C - L.pad + 1 : this.ty < L.pad - 1;
  }

  next() {
    if (!this.engine) return;
    if (this.#canScroll(1)) return this.#scrollStep(1);
    const n = this.#nextStart(this.page);
    if (n) this.show({ page: n, edge: 'top' });
  }

  prev() {
    if (!this.engine) return;
    if (this.#canScroll(-1)) return this.#scrollStep(-1);
    const p = this.#prevStart(this.page);
    if (p) this.show({ page: p, edge: settings.get('fit') === 'width' ? 'bottom' : 'top' });
  }

  goTo(page) {
    if (!this.engine) return;
    this.show({ page: clamp(Math.round(page) || 1, 1, this.numPages), edge: 'top' });
  }

  first() { this.goTo(1); }
  last() { this.goTo(this.numPages); }

  #scrollStep(dir) {
    this.ty -= dir * this.L.H * 0.85;
    this.#apply(true);
  }

  rotate() {
    this.rotation = (this.rotation + 90) % 360;
    this.#emit('rotate', { rotation: this.rotation });
    this.show({ page: this.page });
  }

  setRotation(r) { this.rotation = ((r % 360) + 360) % 360; }

  // ---------- zoom / pan ----------

  get canPan() {
    const L = this.L;
    if (!L) return false;
    return L.Sw * this.zoom + L.pad * 2 > L.W + 1 || L.Sh * this.zoom + L.pad * 2 > L.H + 1;
  }

  get canPanX() {
    const L = this.L;
    return !!L && L.Sw * this.zoom + L.pad * 2 > L.W + 1;
  }

  zoomAt(factor, cx, cy) {
    if (!this.L || !this.canZoom) return;
    const z = clamp(this.zoom * factor, 1, MAX_ZOOM);
    const f = z / this.zoom;
    if (f === 1) return;
    this.tx = cx - (cx - this.tx) * f;
    this.ty = cy - (cy - this.ty) * f;
    this.zoom = z;
    this.#apply(false);
    this.#scheduleHiRes();
  }

  zoomBy(factor) {
    if (!this.L) return;
    this.zoomAt(factor, this.L.W / 2, this.L.H / 2);
  }

  resetZoom(animate = true) {
    if (!this.L) return;
    this.zoom = 1;
    this.tx = this.L.pad;
    this.ty = Math.min(this.ty, this.L.pad);
    this.#apply(animate);
    this.#scheduleHiRes();
  }

  panBy(dx, dy) {
    this.tx += dx;
    this.ty += dy;
    this.#apply(false);
  }

  #scheduleHiRes() {
    clearTimeout(this.#hiResTimer);
    this.#hiResTimer = setTimeout(() => this.redraw(), 220);
    this.#emit('zoom', { zoom: this.zoom });
  }

  #apply(animate) {
    const L = this.L;
    if (!L) return;
    const fit = (t, content, view) => (content + L.pad * 2 <= view
      ? (view - content) / 2
      : clamp(t, view - content - L.pad, L.pad));
    this.tx = fit(this.tx, L.Sw * this.zoom, L.W);
    this.ty = fit(this.ty, L.Sh * this.zoom, L.H);
    this.stage.classList.toggle('animate', !!animate);
    this.stage.style.transform = `translate3d(${this.tx}px, ${this.ty}px, 0) scale(${this.zoom})`;
    if (animate) setTimeout(() => this.stage.classList.remove('animate'), 220);
  }
}

function paint(canvas, bmp) {
  try {
    if (canvas.width !== bmp.width || canvas.height !== bmp.height) {
      canvas.width = bmp.width;
      canvas.height = bmp.height;
    }
    canvas.getContext('2d', { alpha: false }).drawImage(bmp, 0, 0);
  } catch {
    /* bitmap was evicted and closed meanwhile; the next render repaints */
  }
}

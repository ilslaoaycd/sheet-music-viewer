// Pointer-event gestures for the viewer: tap, double-tap, swipe, one-finger pan,
// two-finger pinch, mouse drag, Ctrl/trackpad-pinch wheel zoom and Safari gesture events.
// h = { onTap(x, y), onDoubleTap(x, y), onSwipe(dir), onWheel(e), viewer }
export function attachGestures(el, h) {
  const pts = new Map();
  let mode = null; // null | 'pan' | 'pinch' | 'swipe'
  let start = null;
  let pinch = null;
  let multi = false;
  let lastTap = { t: 0, x: 0, y: 0 };
  const v = h.viewer;
  const local = (e) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const mid = () => {
    const [a, b] = [...pts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { el.setPointerCapture(e.pointerId); } catch {}
    pts.set(e.pointerId, local(e));
    if (pts.size === 1) {
      multi = false;
      mode = null;
      start = { ...local(e), t: performance.now(), type: e.pointerType };
    } else if (pts.size === 2) {
      multi = true;
      mode = v.canZoom ? 'pinch' : null;
      pinch = mid();
    }
  });

  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    const p = local(e);
    pts.set(e.pointerId, p);
    if (mode === 'pinch' && pts.size === 2) {
      const m = mid();
      if (pinch.d > 0) v.zoomAt(m.d / pinch.d, m.x, m.y);
      v.panBy(m.x - pinch.x, m.y - pinch.y);
      pinch = m;
      return;
    }
    if (pts.size !== 1 || multi || !start) return;
    const dx = p.x - start.x;
    const dy = p.y - start.y;
    if (!mode) {
      if (Math.hypot(dx, dy) < 8) return;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      if (v.canPan && (!horizontal || v.canPanX)) mode = 'pan';
      else if (horizontal) mode = 'swipe';
      else mode = 'none';
    }
    if (mode === 'pan') v.panBy(p.x - prev.x, p.y - prev.y);
  });

  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 1 && mode === 'pinch') { mode = 'done'; return; }
    if (pts.size) return;
    const s = start;
    start = null;
    if (!s || multi || e.type === 'pointercancel') { mode = null; return; }
    const p = local(e);
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const dt = performance.now() - s.t;
    if (mode === 'swipe') {
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 700) h.onSwipe(dx < 0 ? 1 : -1);
    } else if (!mode && dt < 500) {
      const now = performance.now();
      if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30 && h.onDoubleTap?.(p.x, p.y)) {
        lastTap.t = 0;
      } else {
        lastTap = { t: now, x: p.x, y: p.y };
        h.onTap(p.x, p.y, s.type);
      }
    }
    mode = null;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    let dy = e.deltaY;
    let dx = e.deltaX;
    if (e.deltaMode === 1) { dy *= 16; dx *= 16; } else if (e.deltaMode === 2) { dy *= 400; dx *= 400; }
    if (e.ctrlKey || e.metaKey) {
      v.zoomAt(Math.exp(-dy * 0.01), p.x, p.y);
      return;
    }
    h.onWheel(dx, dy, e.shiftKey);
  }, { passive: false });

  // Desktop Safari trackpad pinch
  let gScale = 1;
  el.addEventListener('gesturestart', (e) => { e.preventDefault(); gScale = 1; });
  el.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    const p = local(e);
    v.zoomAt(e.scale / gScale, p.x, p.y);
    gScale = e.scale;
  });
  el.addEventListener('gestureend', (e) => e.preventDefault());

  el.addEventListener('contextmenu', (e) => e.preventDefault()); // long-press menu over the score only
}

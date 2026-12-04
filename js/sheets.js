// Native <dialog> "sheets" that behave like app screens on phones: each open sheet
// (and each sub-screen inside one) is a history entry, so the browser/Android back
// button, the iOS edge swipe and our own swipe-from-left all close the top one.
const stack = []; // { dialog, screen?, onClose? }
const phone = matchMedia('(max-width: 719px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let ignorePop = 0;

if (history.state?.smv) history.replaceState(null, '');

export function isOpen(dialog) {
  return stack.some((e) => e.dialog === dialog);
}
export const anyOpen = () => stack.length > 0;

/** Open a sheet. Returns a promise that resolves when it closes. */
export function openSheet(dialog, { onClose } = {}) {
  if (isOpen(dialog)) return Promise.resolve();
  return new Promise((resolve) => {
    dialog.classList.remove('closing');
    dialog.style.transform = '';
    dialog.showModal();
    stack.push({ dialog, onClose: () => { onClose?.(); resolve(); } });
    history.pushState({ smv: stack.length }, '');
  });
}

/** Push a sub-screen inside an open sheet (e.g. one settings section). */
export function pushScreen(dialog, screen, title) {
  const h2 = dialog.querySelector('.sheet-bar h2');
  const rootTitle = h2.dataset.rootTitle || h2.textContent;
  h2.dataset.rootTitle = rootTitle;
  dialog.dataset.screen = screen;
  h2.textContent = title;
  dialog.querySelector('.sheet-body').scrollTop = 0;
  stack.push({
    dialog,
    screen,
    onClose: () => {
      delete dialog.dataset.screen;
      h2.textContent = rootTitle;
    },
  });
  history.pushState({ smv: stack.length }, '');
}

/** Close the top sheet/screen by going back in history (keeps history in sync). */
export function back() {
  if (stack.length) history.back();
}

/** Close everything immediately (used when presenting starts, etc.). */
export function closeAll() {
  if (!stack.length) return;
  const n = stack.length;
  ignorePop++;
  while (stack.length) finish(stack.pop(), false);
  history.go(-n);
}

function finish(entry, animate = true) {
  const { dialog, screen } = entry;
  entry.onClose?.();
  if (screen) return; // the sheet itself stays open
  if (animate && !reducedMotion.matches && !dialog.classList.contains('swiped')) {
    dialog.classList.add('closing');
    dialog.addEventListener('animationend', () => {
      dialog.classList.remove('closing');
      dialog.close();
    }, { once: true });
    setTimeout(() => dialog.open && dialog.classList.contains('closing') && (dialog.classList.remove('closing'), dialog.close()), 400);
  } else {
    dialog.classList.remove('swiped', 'dragging', 'snap');
    dialog.style.transform = '';
    dialog.close();
  }
}

addEventListener('popstate', (e) => {
  if (ignorePop) { ignorePop--; return; }
  const depth = e.state?.smv || 0;
  while (stack.length > depth) finish(stack.pop());
});

/** Wire up a dialog: Esc, backdrop click, close/back buttons, swipe back. */
export function setupSheet(dialog) {
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    back();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) back(); // click on the backdrop
    if (e.target.closest('[data-sheet-close]')) {
      e.preventDefault();
      // Close all of this dialog's screens, then the dialog itself.
      const depth = stack.filter((s) => s.dialog === dialog).length;
      history.go(-depth);
    }
    if (e.target.closest('[data-sheet-back]')) back();
  });
  if (!dialog.classList.contains('small')) swipeBack(dialog);
}

function scrollsSideways(el, stop) {
  for (; el && el !== stop; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') return true;
    if (el.matches?.('input[type="range"], select, textarea')) return true;
  }
  return false;
}

function swipeBack(dialog) {
  let start = null;
  let dx = 0;
  let target = dialog;

  dialog.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !phone.matches || start) return;
    if (scrollsSideways(e.target, dialog)) return;
    start = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, edge: e.clientX < 28, active: false };
    dx = 0;
    const top = stack[stack.length - 1];
    target = top?.dialog === dialog && top.screen ? dialog.querySelector('.sheet-body') : dialog;
  });
  dialog.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const mx = e.clientX - start.x;
    const my = e.clientY - start.y;
    if (!start.active) {
      if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { start = null; return; }
      if (mx > 12 && (start.edge || mx > Math.abs(my) * 1.5)) {
        start.active = true;
        try { dialog.setPointerCapture(e.pointerId); } catch {}
        dialog.classList.add('dragging');
      } else return;
    }
    dx = Math.max(0, mx);
    target.style.transform = `translateX(${dx}px)`;
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const s = start;
    start = null;
    if (!s.active) return;
    dialog.classList.remove('dragging');
    const v = dx / Math.max(1, performance.now() - s.t);
    const width = dialog.clientWidth;
    if (e.type !== 'pointercancel' && (dx > width * 0.35 || v > 0.6)) {
      dialog.classList.add('snap');
      target.style.transform = `translateX(${width}px)`;
      setTimeout(() => {
        dialog.classList.remove('snap');
        const top = stack[stack.length - 1];
        if (top?.screen) target.style.transform = '';
        else dialog.classList.add('swiped');
        back();
      }, 180);
    } else {
      dialog.classList.add('snap');
      target.style.transform = '';
      setTimeout(() => dialog.classList.remove('snap'), 220);
    }
  };
  dialog.addEventListener('pointerup', end);
  dialog.addEventListener('pointercancel', end);
}

// PDFium (WebAssembly) engine: everything runs in a dedicated worker, so parsing
// and rasterizing never block the UI thread.
import { EngineError, assetUrl } from './common.js';

let worker = null;
let seq = 0;
const pending = new Map();

function call(cmd, args, transfer = []) {
  if (!worker) {
    worker = new Worker(assetUrl('js/engines/pdfium.worker.js'), { type: 'module', name: 'pdfium' });
    worker.onmessage = ({ data }) => {
      const p = pending.get(data.id);
      if (!p) return;
      pending.delete(data.id);
      data.ok ? p.resolve(data.result) : p.reject(new EngineError(data.error.code, data.error.message));
    };
    worker.onerror = (e) => {
      for (const p of pending.values()) p.reject(new EngineError('unknown', e.message || 'The PDF engine failed to start.'));
      pending.clear();
      worker = null;
    };
  }
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, cmd, args }, transfer);
  });
}

export class PdfiumEngine {
  name = 'PDFium';
  #sizes = null;
  numPages = 0;

  async open(data, { askPassword, onProgress } = {}) {
    onProgress?.(0.1);
    let info;
    try {
      info = await call('open', {
        data, lib: assetUrl('vendor/pdfium/pdfium.js'), wasm: assetUrl('vendor/pdfium/pdfium.wasm'),
      }, [data]);
    } catch (err) {
      if (err.code !== 'password') throw err;
      let wrong = false;
      for (;;) {
        const pw = askPassword ? await askPassword(wrong) : null;
        if (pw == null) { await call('close'); throw new EngineError('cancelled', 'Opening was cancelled.'); }
        try { info = await call('unlock', { password: pw }); break; } catch (e) {
          if (e.code !== 'password') throw e;
          wrong = true;
        }
      }
    }
    onProgress?.(1);
    this.#sizes = info.sizes;
    this.numPages = info.numPages;
    return { numPages: info.numPages };
  }

  async pageSize(n) {
    return { width: this.#sizes[(n - 1) * 2], height: this.#sizes[(n - 1) * 2 + 1] };
  }

  render(n, width, height, rotation = 0) {
    return call('render', { page: n, width, height, rotation });
  }

  destroy() {
    if (worker) call('close').catch(() => {});
    this.#sizes = null;
    this.numPages = 0;
  }
}

/** Start compiling the wasm early (e.g. when the file picker opens). */
export function warmUp() {
  call('warm', { lib: assetUrl('vendor/pdfium/pdfium.js'), wasm: assetUrl('vendor/pdfium/pdfium.wasm') }).catch(() => {});
}

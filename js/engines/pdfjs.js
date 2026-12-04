// pdf.js engine: parses in pdf.js's own worker, rasterizes into an OffscreenCanvas
// on the main thread and hands back an ImageBitmap.
import * as pdfjsLib from '../../build/pdf.mjs';
import { EngineError, assetUrl } from './common.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = assetUrl('build/pdf.worker.mjs');

const abs = (p) => new URL(p, document.baseURI).href;

export class PdfjsEngine {
  name = 'pdf.js';
  #doc = null;
  #task = null;
  #pages = new Map(); // page number -> PDFPageProxy (small LRU)
  #sizes = new Map();

  /**
   * @param {ArrayBuffer} data  transferred to pdf.js's worker (detached afterwards)
   * @param {{askPassword?: (wrong:boolean)=>Promise<string|null>, onProgress?: (f:number)=>void}} opts
   */
  async open(data, { askPassword, onProgress } = {}) {
    const task = pdfjsLib.getDocument({
      data: new Uint8Array(data),
      wasmUrl: abs('web/wasm/'),
      cMapUrl: abs('web/cmaps/'),
      cMapPacked: true,
      standardFontDataUrl: abs('web/standard_fonts/'),
      iccUrl: abs('web/iccs/'),
      isEvalSupported: false,
      enableXfa: false,
    });
    this.#task = task;
    if (onProgress) task.onProgress = ({ loaded, total }) => total && onProgress(loaded / total);
    task.onPassword = async (update, reason) => {
      const pw = askPassword ? await askPassword(reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD) : null;
      if (pw == null) task.destroy();
      else update(pw);
    };
    try {
      this.#doc = await task.promise;
    } catch (err) {
      if (err?.name === 'PasswordException') throw new EngineError('password', 'This PDF is password protected.');
      if (task.destroyed) throw new EngineError('cancelled', 'Opening was cancelled.');
      throw new EngineError('invalid', err?.message || 'This file could not be read as a PDF.');
    }
    return { numPages: this.#doc.numPages };
  }

  get numPages() { return this.#doc?.numPages ?? 0; }

  async #page(n) {
    let p = this.#pages.get(n);
    if (p) { this.#pages.delete(n); this.#pages.set(n, p); return p; }
    p = await this.#doc.getPage(n);
    this.#pages.set(n, p);
    if (this.#pages.size > 12) {
      const [oldN, oldP] = this.#pages.entries().next().value;
      this.#pages.delete(oldN);
      oldP.cleanup();
    }
    return p;
  }

  /** Size in PDF points with the page's own /Rotate applied. */
  async pageSize(n) {
    let s = this.#sizes.get(n);
    if (!s) {
      const vp = (await this.#page(n)).getViewport({ scale: 1 });
      s = { width: vp.width, height: vp.height };
      this.#sizes.set(n, s);
    }
    return s;
  }

  /** Render page n to exactly width x height device pixels, rotated an extra `rotation` degrees. */
  async render(n, width, height, rotation = 0) {
    const page = await this.#page(n);
    const rot = (page.rotate + rotation) % 360;
    const base = page.getViewport({ scale: 1, rotation: rot });
    const viewport = page.getViewport({ scale: width / base.width, rotation: rot });
    const canvas = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(width, height)
      : Object.assign(document.createElement('canvas'), { width, height });
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    const task = page.render({ canvasContext: ctx, viewport });
    await task.promise;
    return canvas.transferToImageBitmap ? canvas.transferToImageBitmap() : createImageBitmap(canvas);
  }

  destroy() {
    for (const p of this.#pages.values()) p.cleanup();
    this.#pages.clear();
    this.#sizes.clear();
    this.#task?.destroy();
    this.#doc = null;
    this.#task = null;
  }
}

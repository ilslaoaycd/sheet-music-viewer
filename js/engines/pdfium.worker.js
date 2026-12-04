// PDFium (WebAssembly) render worker. Owns the document; renders pages to
// ImageBitmaps and transfers them to the main thread. Never touches the network
// except to fetch its own wasm binary.
let mod = null;
let doc = 0;
let docPtr = 0;
let docLen = 0;

const FPDF_ANNOT = 0x01;
const FPDF_REVERSE_BYTE_ORDER = 0x10;
const ERR = { 1: 'unknown', 2: 'invalid', 3: 'invalid', 4: 'password', 5: 'unsupported', 6: 'unsupported' };

let ready = null;
function ensure(lib, wasm) {
  // one shared promise: a warm-up and an open can arrive together
  ready ??= (async () => {
    const { init } = await import(lib);
    const wasmBinary = await (await fetch(wasm)).arrayBuffer();
    const m = await init({ wasmBinary });
    m.PDFiumExt_Init();
    mod = m;
  })().catch((err) => { ready = null; throw err; });
  return ready;
}

const heap = () => mod.pdfium.HEAPU8;
const malloc = (n) => mod.pdfium.wasmExports.malloc(n);
const free = (p) => mod.pdfium.wasmExports.free(p);

function closeDoc() {
  if (doc) mod.FPDF_CloseDocument(doc);
  if (docPtr) free(docPtr);
  doc = docPtr = docLen = 0;
}

function load(password) {
  doc = mod.FPDF_LoadMemDocument(docPtr, docLen, password || '');
  if (!doc) {
    const code = ERR[mod.FPDF_GetLastError()] || 'unknown';
    if (code !== 'password') closeDoc();
    throw Object.assign(new Error(code === 'password' ? 'This PDF is password protected.' : 'This file could not be read as a PDF.'), { code });
  }
  const numPages = mod.FPDF_GetPageCount(doc);
  const sizes = new Float32Array(numPages * 2);
  const sz = malloc(8);
  for (let i = 0; i < numPages; i++) {
    if (mod.FPDF_GetPageSizeByIndexF(doc, i, sz)) {
      const f = new Float32Array(heap().buffer, sz, 2);
      sizes[i * 2] = f[0];
      sizes[i * 2 + 1] = f[1];
    } else {
      sizes[i * 2] = 612; sizes[i * 2 + 1] = 792;
    }
  }
  free(sz);
  return { numPages, sizes };
}

const handlers = {
  async warm({ lib, wasm }) {
    await ensure(lib, wasm);
    return true;
  },
  async open({ data, password, lib, wasm }) {
    await ensure(lib, wasm);
    closeDoc();
    const bytes = new Uint8Array(data);
    docLen = bytes.length;
    docPtr = malloc(docLen);
    if (!docPtr) throw Object.assign(new Error('Not enough memory to open this file.'), { code: 'unknown' });
    heap().set(bytes, docPtr);
    return load(password);
  },
  unlock({ password }) {
    if (!docPtr) throw Object.assign(new Error('No document.'), { code: 'invalid' });
    return load(password);
  },
  render({ page, width, height, rotation }) {
    if (!doc) throw Object.assign(new Error('No document.'), { code: 'cancelled' });
    // All PDFium calls stay synchronous so an open/close message can never run in between.
    const p = mod.FPDF_LoadPage(doc, page - 1);
    if (!p) throw Object.assign(new Error(`Page ${page} could not be loaded.`), { code: 'invalid' });
    const bmp = mod.FPDFBitmap_Create(width, height, 1);
    let pixels;
    try {
      mod.FPDFBitmap_FillRect(bmp, 0, 0, width, height, 0xffffffff);
      mod.FPDF_RenderPageBitmap(bmp, p, 0, 0, width, height, ((rotation / 90) | 0) % 4, FPDF_ANNOT | FPDF_REVERSE_BYTE_ORDER);
      const ptr = mod.FPDFBitmap_GetBuffer(bmp);
      const stride = mod.FPDFBitmap_GetStride(bmp);
      const h = heap();
      if (stride === width * 4) {
        pixels = new Uint8ClampedArray(h.buffer.slice(ptr, ptr + width * height * 4));
      } else {
        pixels = new Uint8ClampedArray(width * height * 4);
        for (let y = 0; y < height; y++) pixels.set(h.subarray(ptr + y * stride, ptr + y * stride + width * 4), y * width * 4);
      }
    } finally {
      mod.FPDFBitmap_Destroy(bmp);
      mod.FPDF_ClosePage(p);
    }
    return createImageBitmap(new ImageData(pixels, width, height));
  },
  close() {
    if (mod) closeDoc();
    return true;
  },
};

self.onmessage = async ({ data: { id, cmd, args } }) => {
  try {
    const result = await handlers[cmd](args);
    self.postMessage({ id, ok: true, result }, result instanceof ImageBitmap ? [result] : []);
  } catch (err) {
    self.postMessage({ id, ok: false, error: { code: err.code || 'unknown', message: err.message } });
  }
};

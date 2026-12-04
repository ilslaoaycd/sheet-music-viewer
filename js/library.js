// Local-only score library. Everything lives in this browser on this device:
//  - IndexedDB "scores": history (name, size, pages, last page, rotation, thumbnail, file handle)
//  - Origin Private File System "scores/<id>.pdf": copies of opened PDFs (IndexedDB blob fallback)
//  - IndexedDB "kv": the connected music folder's directory handle
// Nothing here ever touches the network.
const DB_NAME = 'smv';
let dbp = null;

function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const d = req.result;
      d.createObjectStore('scores', { keyPath: 'id' });
      d.createObjectStore('files');
      d.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function op(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const hasOPFS = !!navigator.storage?.getDirectory;

async function scoresDir(create = true) {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle('scores', { create });
}

export const support = {
  opfs: hasOPFS,
  filePicker: typeof window.showOpenFilePicker === 'function',
  folder: typeof window.showDirectoryPicker === 'function',
  persist: !!navigator.storage?.persist,
};

/** Stable id from size + first and last 64 KB (fast even for huge files). */
export async function idFor(file) {
  const n = 65536;
  const head = await file.slice(0, n).arrayBuffer();
  const tail = await file.slice(Math.max(0, file.size - n)).arrayBuffer();
  const buf = new Uint8Array(16 + head.byteLength + tail.byteLength);
  new DataView(buf.buffer).setFloat64(0, file.size);
  buf.set(new Uint8Array(head), 16);
  buf.set(new Uint8Array(tail), 16 + head.byteLength);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return [...hash.slice(0, 10)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const library = {
  async list() {
    const all = (await op('scores', 'readonly', (s) => s.getAll())) || [];
    return all.sort((a, b) => (b.pinned - a.pinned) || (b.lastOpened - a.lastOpened));
  },

  get: (id) => op('scores', 'readonly', (s) => s.get(id)),
  put: (rec) => op('scores', 'readwrite', (s) => s.put(rec)),

  async update(id, patch) {
    const rec = await this.get(id);
    if (!rec) return null;
    Object.assign(rec, patch);
    await this.put(rec);
    return rec;
  },

  /** Add or refresh a history entry for a file that was just opened. */
  async remember(file, { handle = null, id = null } = {}) {
    id ??= await idFor(file);
    const old = await this.get(id);
    const rec = {
      id,
      name: file.name || old?.name || 'Untitled.pdf',
      size: file.size,
      pages: old?.pages || 0,
      lastPage: old?.lastPage || 1,
      rotation: old?.rotation || 0,
      opened: (old?.opened || 0) + 1,
      lastOpened: Date.now(),
      pinned: old?.pinned || false,
      thumb: old?.thumb || null,
      stored: old?.stored || null,
      handle: handle || old?.handle || null,
    };
    await this.put(rec);
    return rec;
  },

  /** Keep a private copy so the score reopens without a file picker. */
  async saveCopy(rec, file) {
    if (rec.stored) return rec.stored;
    let stored = null;
    if (hasOPFS) {
      try {
        const fh = await (await scoresDir()).getFileHandle(`${rec.id}.pdf`, { create: true });
        if (typeof fh.createWritable !== 'function') throw new Error('no createWritable');
        const w = await fh.createWritable();
        await w.write(file);
        await w.close();
        stored = 'opfs';
      } catch {
        try { await (await scoresDir()).removeEntry(`${rec.id}.pdf`); } catch {}
      }
    }
    if (!stored) {
      await op('files', 'readwrite', (s) => s.put(file, rec.id));
      stored = 'idb';
    }
    await this.update(rec.id, { stored });
    rec.stored = stored;
    this.requestPersist();
    return stored;
  },

  /**
   * Get the PDF back for a history entry. May ask for file permission (Chromium),
   * so call it from a click. Returns null if the file is gone.
   */
  async getFile(rec) {
    try {
      if (rec.stored === 'opfs') {
        const f = await (await (await scoresDir(false)).getFileHandle(`${rec.id}.pdf`)).getFile();
        return new File([f], rec.name, { type: 'application/pdf' });
      }
      if (rec.stored === 'idb') {
        const blob = await op('files', 'readonly', (s) => s.get(rec.id));
        if (blob) return new File([blob], rec.name, { type: 'application/pdf' });
      }
    } catch { /* copy missing; fall back to the handle */ }
    if (rec.handle && (await permission(rec.handle, true))) {
      try { return await rec.handle.getFile(); } catch { return null; }
    }
    return null;
  },

  async removeCopy(rec) {
    try { await (await scoresDir(false)).removeEntry(`${rec.id}.pdf`); } catch {}
    try { await op('files', 'readwrite', (s) => s.delete(rec.id)); } catch {}
  },

  async remove(id) {
    const rec = await this.get(id);
    if (rec) await this.removeCopy(rec);
    await op('scores', 'readwrite', (s) => s.delete(id));
  },

  /** Delete every saved copy and the history (the folder connection is kept). */
  async clear() {
    if (hasOPFS) {
      try { await (await navigator.storage.getDirectory()).removeEntry('scores', { recursive: true }); } catch {}
    }
    await op('files', 'readwrite', (s) => s.clear());
    await op('scores', 'readwrite', (s) => s.clear());
  },

  /** Drop the saved copies but keep the history (when "keep copies" is turned off). */
  async clearCopies() {
    for (const rec of await this.list()) {
      if (!rec.stored) continue;
      await this.removeCopy(rec);
      await this.update(rec.id, { stored: null });
    }
  },

  async usage() {
    const est = (await navigator.storage?.estimate?.()) || {};
    const persisted = (await navigator.storage?.persisted?.()) || false;
    return { usage: est.usage || 0, quota: est.quota || 0, persisted };
  },

  async requestPersist() {
    try {
      if (navigator.storage?.persist && !(await navigator.storage.persisted())) return await navigator.storage.persist();
    } catch {}
    return false;
  },

  // ---------- connected folder (Chromium desktop) ----------
  getFolder: () => op('kv', 'readonly', (s) => s.get('folder')),
  setFolder: (handle) => op('kv', 'readwrite', (s) => s.put(handle, 'folder')),
  forgetFolder: () => op('kv', 'readwrite', (s) => s.delete('folder')),

  async listFolder(dir, { maxDepth = 6, max = 4000 } = {}) {
    const out = [];
    async function walk(d, path, depth) {
      for await (const [name, h] of d.entries()) {
        if (out.length >= max) return;
        if (name.startsWith('.')) continue;
        if (h.kind === 'file' && /\.pdf$/i.test(name)) out.push({ name, path, handle: h });
        else if (h.kind === 'directory' && depth < maxDepth) await walk(h, path ? `${path}/${name}` : name, depth + 1);
      }
    }
    await walk(dir, '', 0);
    return out.sort((a, b) => (a.path + '/' + a.name).localeCompare(b.path + '/' + b.name, undefined, { numeric: true, sensitivity: 'base' }));
  },
};

/** Check (and optionally request, which needs a user gesture) read permission on a handle. */
export async function permission(handle, request = false) {
  if (!handle?.queryPermission) return true;
  try {
    if ((await handle.queryPermission({ mode: 'read' })) === 'granted') return true;
    if (request) return (await handle.requestPermission({ mode: 'read' })) === 'granted';
  } catch {}
  return false;
}

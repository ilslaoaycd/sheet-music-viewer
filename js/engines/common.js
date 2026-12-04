export class EngineError extends Error {
  /** @param {'password'|'invalid'|'cancelled'|'unsupported'|'unknown'} code */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Versioned, absolute URL for a static asset (index.php writes the versions into window.SMV.v). */
export function assetUrl(path) {
  const v = globalThis.SMV?.v?.[path];
  const url = new URL(path, globalThis.SMV?.base || document.baseURI);
  if (v) url.searchParams.set('v', v);
  return url.href;
}

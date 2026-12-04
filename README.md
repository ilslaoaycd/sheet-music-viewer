# Free Sheet Music Viewer

A free, full-screen sheet music reader that runs in your browser.

**Try it:** https://isaachlloyd.com/projects/sheetmusic/

## Features

- **Open scores locally.** Pick a PDF, drag it in, or connect a music folder (Chrome and Edge on a computer). Files are opened by your browser and never uploaded.
- **Library.** Recent scores show a thumbnail and the page you stopped on. They reopen in one tap from a private copy kept in this browser (Origin Private File System). You can pin, remove, or clear them.
- **Page turning.** Tap the sides or swipe. On a keyboard or a Bluetooth page-turner pedal, use Page Up/Down, the arrow keys, or Space/Enter. The keys are configurable, and rapid presses never get lost.
- **Instant page turns.** Upcoming pages are rendered ahead and cached.
- **Present mode.** Full screen, with the screen kept awake, controls that auto-hide, and an optional page number and progress bar.
- **Viewing tools.**
  - Two-page view, with an optional cover page.
  - Fit page or fit width. Fit width scrolls down before turning.
  - Rotate, with the rotation remembered per score.
  - Pinch, Ctrl+wheel and keyboard zoom.
  - A grid of all pages, and go to page.
- **Paper.** White, warm, or night (inverted).
- **Metronome.** Web Audio clicks with no drift, tap tempo, an accented first beat, and an optional visual flash.
- **Settings and help.** A settings screen and a help/keyboard shortcuts screen. On phones they behave like app screens: back button, edge swipe, or swipe from the left to go back.
- **Installable PWA.**
  - Works offline.
  - On desktop it handles "Open with → Sheet Music Viewer".
  - On Android it accepts PDFs shared from other apps.

## How it works

- `index.php`
  - The page shell, with the SEO head and an import map.
  - Every asset gets a `?v=<mtime>` version, so updates aren't stuck behind the 30-day cache.
- `js/viewer.js`
  - Layout, zoom and pan.
  - A prioritized render queue plus an LRU bitmap cache with a pixel budget.
  - Canvas sizes are capped so iOS never shows a blank page.
- `js/engines/`
  - Swappable PDF engines.
  - The default is **PDFium compiled to WebAssembly** (`vendor/pdfium`, from [`@embedpdf/pdfium`](https://www.npmjs.com/package/@embedpdf/pdfium), MIT + Apache-2.0). It runs entirely in a Web Worker.
  - [PDF.js](https://mozilla.github.io/pdf.js/) (`build/`, with its wasm, cmaps and fonts in `web/`) is the fallback.
  - In testing, PDFium rendered scanned scores about 35% faster and kept the UI thread free.
- `js/library.js`: IndexedDB for history and handles, and OPFS for the score copies.
- `js/sheets.js`: `<dialog>` sheets that act as history entries, which is how swipe/back navigation works.
- `js/settings.js`: one schema that drives the defaults, the settings form and storage.
- `sw.js`
  - Caches the app shell for offline use.
  - Never caches scores.

## Run it locally

There is no build step:

```sh
php -S localhost:8000
```

then open http://localhost:8000/.

`chrome_extension/` contains an older Chrome side-panel version of the viewer.

Licensed under the Apache License 2.0.

<?php
// Static assets get ?v=<mtime> so the 30-day HTTP cache never serves stale code.
$assets = [
  'app.css', 'sw.js', 'manifest.webmanifest',
  'js/main.js', 'js/viewer.js', 'js/gestures.js', 'js/sheets.js', 'js/settings.js',
  'js/library.js', 'js/metronome.js', 'js/ui.js',
  'js/engines/common.js', 'js/engines/pdfium.js', 'js/engines/pdfium.worker.js', 'js/engines/pdfjs.js',
  'vendor/pdfium/pdfium.js', 'vendor/pdfium/pdfium.wasm',
  'build/pdf.mjs', 'build/pdf.worker.mjs',
];
$v = [];
foreach ($assets as $a) {
  $f = __DIR__ . '/' . $a;
  if (is_file($f)) $v[$a] = base_convert((string) filemtime($f), 10, 36);
}
function asset($path) { global $v; return htmlspecialchars('./' . $path . (isset($v[$path]) ? '?v=' . $v[$path] : '')); }
$imports = [];
foreach ($v as $a => $ver) {
  if (preg_match('/\.(m?js)$/', $a) && $a !== 'sw.js') $imports['./' . $a] = './' . $a . '?v=' . $ver;
}
?><!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Free Sheet Music Viewer: Full-Screen PDF Reader for Musicians | Isaac Lloyd</title>
  <meta name="description" content="A free sheet music viewer that runs in your browser. Open a PDF score, turn pages with a tap, the arrow keys or a Bluetooth page-turner pedal, and go full screen to perform. Your files never leave your device.">
  <meta name="author" content="Isaac Lloyd">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://isaachlloyd.com/projects/sheetmusic/">

  <meta property="og:site_name" content="Isaac Lloyd">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Free Sheet Music Viewer">
  <meta property="og:description" content="Open a PDF score in your browser, turn pages with a tap, arrow keys or a page-turner pedal, and go full screen to perform. Free, and your files never leave your device.">
  <meta property="og:url" content="https://isaachlloyd.com/projects/sheetmusic/">
  <meta property="og:image" content="https://isaachlloyd.com/assets/images/projects/sheetmusic-og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="The Free Sheet Music Viewer showing a page of a PDF score in a dark, full-screen reader">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Free Sheet Music Viewer">
  <meta name="twitter:description" content="Open a PDF score in your browser, turn pages with a tap, arrow keys or a page-turner pedal, and go full screen to perform.">
  <meta name="twitter:image" content="https://isaachlloyd.com/assets/images/projects/sheetmusic-og.jpg">

  <meta name="theme-color" content="#2b2b2b">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Sheet Music">
  <link rel="icon" href="./favicon.ico">
  <link rel="apple-touch-icon" href="./android-chrome-512x512.png">
  <link rel="manifest" href="<?=asset('manifest.webmanifest')?>">
  <link rel="stylesheet" href="<?=asset('app.css')?>">
  <link rel="modulepreload" href="<?=asset('js/main.js')?>">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Free Sheet Music Viewer",
    "url": "https://isaachlloyd.com/projects/sheetmusic/",
    "description": "A free, browser-based sheet music viewer. Open a PDF score, turn pages with a tap, the arrow keys or a Bluetooth page-turner pedal, rotate and zoom, view two pages at once, and go full screen to perform. Keeps a private library of your scores on your device; files are never uploaded.",
    "applicationCategory": "MultimediaApplication",
    "operatingSystem": "Any",
    "browserRequirements": "Requires JavaScript and a modern web browser",
    "isAccessibleForFree": true,
    "image": "https://isaachlloyd.com/assets/images/projects/sheetmusic-og.jpg",
    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
    "author": { "@type": "Person", "name": "Isaac Lloyd", "url": "https://isaachlloyd.com/" },
    "sameAs": ["https://github.com/ilslaoaycd/sheet-music-viewer"]
  }
  </script>
  <script>window.SMV = { v: <?=json_encode($v, JSON_UNESCAPED_SLASHES)?>, sw: "<?=asset('sw.js')?>" };</script>
  <script type="importmap"><?=json_encode(['imports' => $imports], JSON_UNESCAPED_SLASHES)?></script>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <symbol id="i-prev" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></symbol>
    <symbol id="i-next" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></symbol>
    <symbol id="i-library" viewBox="0 0 24 24"><path d="M4 4h4v16H4zM10 4h4v16h-4zM15.5 5.2l3.8-1 4 15.4-3.8 1z"/></symbol>
    <symbol id="i-rotate" viewBox="0 0 24 24"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6M21 3v5h-5"/></symbol>
    <symbol id="i-fit-page" viewBox="0 0 24 24"><path d="M7 3h10v18H7zM4 8V5M20 8V5M4 16v3M20 16v3"/></symbol>
    <symbol id="i-fit-width" viewBox="0 0 24 24"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></symbol>
    <symbol id="i-spread" viewBox="0 0 24 24"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></symbol>
    <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.5 6.5 0 0 0 10 10z"/></symbol>
    <symbol id="i-grid" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></symbol>
    <symbol id="i-metronome" viewBox="0 0 24 24"><path d="M9 3h6l4 18H5zM12 16l5-9M6.5 14.5h11"/></symbol>
    <symbol id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.2a3 3 0 0 1 5.8 1c0 2-3 2.6-3 4.3M12 17.6v.1"/></symbol>
    <symbol id="i-settings" viewBox="0 0 24 24"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></symbol>
    <symbol id="i-more" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></symbol>
    <symbol id="i-present" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></symbol>
    <symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
    <symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4.5l12 7.5-12 7.5z"/></symbol>
    <symbol id="i-stop" viewBox="0 0 24 24"><path d="M6.5 6.5h11v11h-11z"/></symbol>
    <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
    <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
    <symbol id="i-star" viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></symbol>
    <symbol id="i-trash" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></symbol>
    <symbol id="i-folder" viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/></symbol>
    <symbol id="i-file" viewBox="0 0 24 24"><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8zM14 3v5h5M12 11v6M9 14h6"/></symbol>
    <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.6-4.5M4 3v4h4M4 13a8 8 0 0 0 14.6 4.5M20 21v-4h-4"/></symbol>
    <symbol id="i-music" viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></symbol>
  </defs>
</svg>

<div class="app" id="app" data-view="home">
  <header class="toolbar" id="toolbar">
    <div class="toolbar-group">
      <button class="icon-btn" id="btn-home" aria-label="Library" title="Library (L)"><svg><use href="#i-library"/></svg></button>
      <span class="score-only toolbar-group nav-group">
        <button class="icon-btn" id="btn-prev" aria-label="Previous page" title="Previous page (←)"><svg><use href="#i-prev"/></svg></button>
        <button class="page-btn" id="btn-page" aria-label="Go to page" title="Go to page (G)"><span id="page-label">0 / 0</span></button>
        <button class="icon-btn" id="btn-next" aria-label="Next page" title="Next page (→)"><svg><use href="#i-next"/></svg></button>
      </span>
      <span class="file-name score-only" id="file-name"></span>
    </div>
    <div class="toolbar-group">
      <span class="score-only toolbar-group tools" id="tools">
        <button class="icon-btn" id="btn-rotate" aria-label="Rotate" title="Rotate (R)"><svg><use href="#i-rotate"/></svg></button>
        <button class="icon-btn" id="btn-fit" aria-label="Fit width" title="Fit page / width (F)"><svg><use href="#i-fit-width"/></svg></button>
        <button class="icon-btn" id="btn-spread" aria-label="Two pages" aria-pressed="false" title="Two-page view (D)"><svg><use href="#i-spread"/></svg></button>
        <button class="icon-btn" id="btn-night" aria-label="Night mode" aria-pressed="false" title="Night mode (N)"><svg><use href="#i-moon"/></svg></button>
        <button class="icon-btn" id="btn-grid" aria-label="All pages" title="All pages (T)"><svg><use href="#i-grid"/></svg></button>
      </span>
      <button class="icon-btn tools" id="btn-metronome" aria-label="Metronome" aria-pressed="false" title="Metronome (M)"><svg><use href="#i-metronome"/></svg></button>
      <button class="icon-btn tools" id="btn-help" aria-label="Help and keyboard shortcuts" title="Help (?)"><svg><use href="#i-help"/></svg></button>
      <button class="icon-btn tools" id="btn-settings" aria-label="Settings" title="Settings (,)"><svg><use href="#i-settings"/></svg></button>
      <button class="icon-btn" id="btn-more" aria-label="More tools" aria-haspopup="menu" aria-expanded="false"><svg><use href="#i-more"/></svg></button>
      <button class="present-btn score-only" id="btn-present" title="Present (P)"><svg><use href="#i-present"/></svg><span>Present</span></button>
    </div>
    <div class="menu" id="more-menu" role="menu" hidden>
      <button role="menuitem" class="score-only" data-action="rotate"><svg><use href="#i-rotate"/></svg>Rotate</button>
      <button role="menuitem" class="score-only" data-action="fit"><svg><use href="#i-fit-width"/></svg><span>Fit width</span></button>
      <button role="menuitem" class="score-only" data-action="spread"><svg><use href="#i-spread"/></svg>Two-page view</button>
      <button role="menuitem" class="score-only" data-action="night"><svg><use href="#i-moon"/></svg>Night mode</button>
      <button role="menuitem" class="score-only" data-action="grid"><svg><use href="#i-grid"/></svg>All pages</button>
      <button role="menuitem" data-action="metronome"><svg><use href="#i-metronome"/></svg>Metronome</button>
      <button role="menuitem" data-action="help"><svg><use href="#i-help"/></svg>Help &amp; shortcuts</button>
      <button role="menuitem" data-action="settings"><svg><use href="#i-settings"/></svg>Settings</button>
    </div>
  </header>

  <main class="home" id="home">
    <section class="hero" id="dropzone">
      <h1>Free Sheet Music Viewer</h1>
      <p>Open a PDF score, turn pages with a tap, the arrow keys or a page-turner pedal, and go full screen to perform.</p>
      <div class="hero-actions">
        <button class="primary-btn" id="btn-open"><svg><use href="#i-file"/></svg>Open a PDF</button>
        <button class="secondary-btn" id="btn-folder" hidden><svg><use href="#i-folder"/></svg>Connect a music folder</button>
        <button class="secondary-btn" id="btn-resume" hidden><svg><use href="#i-next"/></svg>Back to score</button>
      </div>
      <p class="drop-hint">or drop a PDF anywhere on this page</p>
      <input type="file" id="file-input" accept="application/pdf,.pdf" hidden>
    </section>

    <section class="shelf" id="recent-shelf" hidden>
      <div class="shelf-head">
        <h2>Recent scores</h2>
        <input type="search" id="recent-search" placeholder="Search" aria-label="Search recent scores">
      </div>
      <ul class="score-grid" id="recent-list"></ul>
    </section>

    <section class="shelf" id="folder-shelf" hidden>
      <div class="shelf-head">
        <h2><svg class="inline-icon"><use href="#i-folder"/></svg><span id="folder-name">Music folder</span></h2>
        <input type="search" id="folder-search" placeholder="Search" aria-label="Search folder">
        <button class="icon-btn" id="btn-folder-refresh" aria-label="Refresh folder" title="Refresh"><svg><use href="#i-refresh"/></svg></button>
      </div>
      <button class="secondary-btn" id="btn-folder-grant" hidden>Allow access to the folder again</button>
      <ul class="file-list" id="folder-list"></ul>
    </section>

    <p class="privacy">Scores open in your browser and stay on this device. Nothing is uploaded.
      <a href="https://github.com/ilslaoaycd/sheet-music-viewer">Source on GitHub</a> · <a href="https://isaachlloyd.com/projects/">More projects</a></p>
  </main>

  <div class="viewer" id="viewer" hidden>
    <div class="stage" id="stage"></div>
    <div class="spinner" id="spinner" hidden></div>
  </div>

  <div class="present-page" id="present-page" aria-hidden="true"></div>
  <div class="progress" id="progress" aria-hidden="true"><div></div></div>

  <div class="loading" id="loading" hidden>
    <div class="loading-card"><div class="spinner"></div><p id="loading-text">Opening…</p><div class="loading-bar"><div id="loading-bar"></div></div></div>
  </div>

  <div class="metronome" id="metronome" hidden aria-label="Metronome">
    <button class="icon-btn" id="met-toggle" aria-label="Start metronome"><svg><use href="#i-play"/></svg></button>
    <button class="icon-btn" id="met-down" aria-label="Slower"><svg><use href="#i-minus"/></svg></button>
    <label class="met-bpm"><input type="number" id="met-bpm" min="20" max="300" inputmode="numeric" aria-label="Beats per minute"><span>BPM</span></label>
    <button class="icon-btn" id="met-up" aria-label="Faster"><svg><use href="#i-plus"/></svg></button>
    <button class="text-btn" id="met-tap">Tap</button>
    <span class="met-beats" id="met-beats" aria-hidden="true"></span>
    <button class="icon-btn" id="met-close" aria-label="Close metronome"><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="beat-flash" id="beat-flash" aria-hidden="true"></div>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>
</div>

<!-- Sheets: full-screen "app screens" on phones, cards on larger screens -->
<dialog class="sheet" id="sheet-settings" aria-labelledby="settings-title">
  <div class="sheet-bar">
    <button class="icon-btn sheet-back" data-sheet-back aria-label="Back"><svg><use href="#i-prev"/></svg></button>
    <h2 id="settings-title" data-root-title="Settings">Settings</h2>
    <button class="icon-btn sheet-close" data-sheet-close aria-label="Close"><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="sheet-body" id="settings-body"></div>
</dialog>

<dialog class="sheet" id="sheet-help" aria-labelledby="help-title">
  <div class="sheet-bar">
    <button class="icon-btn sheet-back" data-sheet-back aria-label="Back"><svg><use href="#i-prev"/></svg></button>
    <h2 id="help-title">Help</h2>
    <button class="icon-btn sheet-close" data-sheet-close aria-label="Close"><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="sheet-body help">
    <h3>Keyboard &amp; pedal</h3>
    <table class="keys">
      <tbody>
        <tr><td><kbd>→</kbd> <kbd>↓</kbd> <kbd>Page Down</kbd> <kbd>Space</kbd></td><td>Next page</td></tr>
        <tr><td><kbd>←</kbd> <kbd>↑</kbd> <kbd>Page Up</kbd> <kbd>Shift</kbd>+<kbd>Space</kbd></td><td>Previous page</td></tr>
        <tr><td><kbd>Home</kbd> <kbd>End</kbd></td><td>First / last page</td></tr>
        <tr><td><kbd>G</kbd> or type a number</td><td>Go to page</td></tr>
        <tr><td><kbd>T</kbd></td><td>All pages</td></tr>
        <tr><td><kbd>P</kbd></td><td>Present (full screen)</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Stop presenting / close</td></tr>
        <tr><td><kbd>R</kbd></td><td>Rotate</td></tr>
        <tr><td><kbd>F</kbd></td><td>Fit page / fit width</td></tr>
        <tr><td><kbd>D</kbd></td><td>Two-page view</td></tr>
        <tr><td><kbd>+</kbd> <kbd>−</kbd> <kbd>0</kbd></td><td>Zoom in / out / reset</td></tr>
        <tr><td><kbd>N</kbd></td><td>Night mode</td></tr>
        <tr><td><kbd>M</kbd></td><td>Metronome</td></tr>
        <tr><td><kbd>L</kbd></td><td>Library</td></tr>
        <tr><td><kbd>,</kbd></td><td>Settings</td></tr>
        <tr><td><kbd>?</kbd></td><td>This help</td></tr>
      </tbody>
    </table>
    <h3>Touch</h3>
    <ul>
      <li>Tap the right side of the page to go forward and the left side to go back. Tap the middle while presenting to show the controls.</li>
      <li>Swipe left or right to turn pages.</li>
      <li>Pinch to zoom and drag to move around. Double-tap to zoom back out.</li>
      <li>On these screens, swipe from the left edge or use your phone's back gesture to go back.</li>
    </ul>
    <h3>Page-turner pedals</h3>
    <p>Pair the pedal with your device over Bluetooth like a keyboard. Most pedals send Page Up/Page Down or the arrow keys, which work out of the box. You can choose which keys turn pages in Settings → Page turning.</p>
    <h3>Your scores stay on your device</h3>
    <p>PDFs are opened by your browser and never uploaded. Recent scores are saved in this browser's private storage so you can reopen them in one tap; turn this off or clear it in Settings → Library &amp; storage. In Chrome and Edge on a computer you can also connect a music folder.</p>
    <h3>Install it like an app</h3>
    <p>Use your browser's “Install” or “Add to Home Screen” option. It then works offline, opens full screen (on iPhone and iPad this is the only way to hide Safari's bars) and, on a computer, can open PDFs from your file manager with “Open with”.</p>
  </div>
</dialog>

<dialog class="sheet" id="sheet-grid" aria-labelledby="grid-title">
  <div class="sheet-bar">
    <button class="icon-btn sheet-back" data-sheet-back aria-label="Back"><svg><use href="#i-prev"/></svg></button>
    <h2 id="grid-title">All pages</h2>
    <button class="icon-btn sheet-close" data-sheet-close aria-label="Close"><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="sheet-body"><ol class="page-grid" id="page-grid"></ol></div>
</dialog>

<dialog class="sheet small" id="sheet-goto" aria-labelledby="goto-title">
  <form method="dialog" class="small-form" id="goto-form">
    <h2 id="goto-title">Go to page</h2>
    <input type="number" id="goto-input" min="1" inputmode="numeric" enterkeyhint="go" aria-label="Page number" required>
    <div class="form-actions"><button type="button" class="secondary-btn" data-sheet-close>Cancel</button><button class="primary-btn" type="submit">Go</button></div>
  </form>
</dialog>

<dialog class="sheet small" id="sheet-password" aria-labelledby="password-title">
  <form method="dialog" class="small-form" id="password-form">
    <h2 id="password-title">Password needed</h2>
    <p id="password-text">This PDF is protected. Enter its password to open it.</p>
    <input type="password" id="password-input" autocomplete="off" aria-label="PDF password" required>
    <div class="form-actions"><button type="button" class="secondary-btn" data-sheet-close>Cancel</button><button class="primary-btn" type="submit">Open</button></div>
  </form>
</dialog>

<script type="module" src="<?=asset('js/main.js')?>"></script>
</body>
</html>

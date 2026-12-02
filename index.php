<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta charset="UTF-8">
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

  <meta name="theme-color" content="#333333">
  <link rel="icon" href="./favicon.ico">
  <link rel="apple-touch-icon" href="./android-chrome-512x512.png">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Free Sheet Music Viewer",
    "url": "https://isaachlloyd.com/projects/sheetmusic/",
    "description": "A free, browser-based sheet music viewer. Open a PDF score, turn pages with a tap, the arrow keys or a Bluetooth page-turner pedal, rotate and zoom, and go full screen to perform. Files are opened locally and never uploaded.",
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
  <style>
    body, html {
      margin: 0;
      padding: 0;
      height: 100%;
      overflow: hidden;
      font-family: sans-serif;
    }

    .hidden {
      display: none !important;
    }

    span.icon {
      display: block;
      width: 1rem;
      height: 1rem;
      filter: invert(1);
    }

    span.icon.flipped {
      transform: scaleX(-1);
    }

    span.icon::before {
      content: '';
      display: block;
      width: 100%;
      height: 100%;
      background-repeat: no-repeat;
      background-position: center;
      background-size: 1rem 1rem;
    }

    .page-controls .icon::before {
      background-image: url('./assets/icons/arrowhead.png');
    }

    #settings .icon::before {
      background-image: url('./assets/icons/setting.png');
    }

    #rotate .icon::before {
      background-image: url('./assets/icons/rotate-right.png');
    }

    .application-wrapper {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: #333;
      color: white;
    }

    .application-wrapper.presenting {
      background: black;
    }

    .application-wrapper > header {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1rem;
      background: #444;
      z-index: 10;
    }

    .presenting > header {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
    }

    .application-wrapper.presenting > header{
      background: transparent;
      padding: 0;
    }

    .application-wrapper header div {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .presenting .page-controls > span {
      padding: 0.5rem;
      background: #222;
    }

    .presenting .page-controls > button {
      display: none;
    }

    .application-wrapper button, .application-wrapper input[type="file"] {
      display: block;
      background: #666;
      color: white;
      padding: 0.3rem 0.6rem;
      border: none;
      border-radius: 4px;
      cursor: pointer;
    }

    #viewer-container {
      overflow: hidden; 
      display: flex;
      flex: 1;
      justify-content: center;
      align-items: center;
    }

    #pdf-wrapper {
      aspect-ratio: 7 / 10;
      will-change: transform;
      transform-origin: top left;
      touch-action: none;
      max-width: 100%;
      max-height: 100%;
    }

    .presenting #pdf-wrapper {
      transform: none !important; // Lock to center in present mode
    }

    canvas {
      display: block;
      width: 100%;
      height: 100%;
      background: white;
    }

    .textLayer {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      color: black;
    }

    #pageProgress {
      display: none;
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      width: 100%;
      height: 5px;
      appearance: none; /* Remove default styles */
      -webkit-appearance: none;
      border: none;
    }

    #pageProgress::-webkit-progress-bar {
      background-color: #eee;
    }

    /* Filled value */
    #pageProgress::-webkit-progress-value {
      background-color: #ffd000;
    }

    .presenting #pageProgress {
      display: block;
    }
  </style>
</head>
<body>
<div class="application-wrapper">
  <header>
    <div class="page-controls">
      <button id="prev"><span class="icon flipped"></span></button>
      <span>Page <span id="page_count">0 / 0</span></span>
      <button id="next"><span class="icon"></button>
      <span id="fileName"></span>
    </div>
    <div>
      <button id="rotate"><span class="icon"></span></button>
      <button id="present" style="background: #ffd000; color: black; font-weight: bold;">Present</button>
      <button id="settings"><span class="icon"></button>
    </div>
  </header>
  <div class="filepicker">
    <div style="padding: 2rem; text-align: center; color: #bbb;">
      <h1 style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;">Free Sheet Music Viewer</h1>
      <label for="fileInput" style="cursor: pointer; display: inline-block; padding: 2rem 3rem; background: #222; border-radius: 1rem; border: 2px dashed #555;">
      <div style="font-size: 2rem; margin-bottom: 1rem;">🎵</div>
      <div>Drag &amp; drop a PDF file here<br>or click to select</div>
      </label>
      <input type="file" id="fileInput" accept="application/pdf" style="display: none;">
      <div id="dropzone" style="margin-top: 1rem; color: #888; font-size: 0.9rem;">or drop file anywhere on this area</div>
    </div>
  </div>
  <div id="viewer-container" class="hidden">
    <div id="pdf-wrapper">
      <canvas id="the-canvas"></canvas>
      <div class="textLayer" id="text-layer"></div>
    </div>
  </div>
  <progress id="pageProgress"></progress>
</div>


<script type="module">
  import * as pdfjsLib from './build/pdf.mjs';
  import { okzoomer, gestureToMatrix, getOrigin, applyMatrix } from './okzoomer.js';

  pdfjsLib.GlobalWorkerOptions.workerSrc = './build/pdf.worker.mjs';

  class Viewer {
    #state = "editing"; // private field (default is "editing", can be changed to "presenting")

    constructor(url) {
      this.url = url;
      this.applicationWrapper = document.querySelector('.application-wrapper');
      this.container = document.getElementById('viewer-container');
      this.canvas = document.getElementById('the-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.wrapper = document.getElementById('pdf-wrapper');
      this.textLayerDiv = document.getElementById('text-layer');
      this.pageCountElem = document.getElementById('page_count');
      this.pageProgress = document.getElementById('pageProgress');
      this.pdfDoc = null;
      this.page = new this.Page(this);
    }

    async load() {
      this.pdfDoc = await pdfjsLib.getDocument(this.url).promise;
      await this.page.load(1);
      this.container.classList.remove("hidden");
      document.querySelector(".filepicker").classList.add("hidden");
    }

    resetZoom() {
      this.page.scale = 1;
      this.page.pan = [0, 0];
      this.page.updateTransform();
    }

    shareLink() {
      const params = new URLSearchParams({
        page: this.page.currentPage,
        zoom: this.page.scale.toFixed(2),
        panX: this.page.pan[0].toFixed(0),
        panY: this.page.pan[1].toFixed(0)
      });
      const link = `${location.origin}${location.pathname}?${params.toString()}`;
      navigator.clipboard.writeText(link);
    }

    get state() {
      return this.#state;
    }

    set state(value) {
      this.#state = value;
      if (value === "presenting") {
        this.enterFullscreen();
        this.applicationWrapper.classList.add('presenting');
        document.getElementById('present').textContent = "Leave";
        this.disableGestures(); // Disable zoom and pan gestures
      } else {
        this.exitFullscreen();
        this.applicationWrapper.classList.remove('presenting');
        document.getElementById('present').textContent = "Present";
        this.enableGestures(); // Re-enable zoom and pan gestures
      }
      this.page.render(); // Re-render page after fullscreen change 
    }

    enterFullscreen() {
      const el = document.body; // which element to make fullscreen
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else if (el.msRequestFullscreen) el.msRequestFullscreen();
    }

    exitFullscreen() {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      }
    }

    disableGestures() {
      // Disable the pinch-to-zoom and panning gestures
      viewer.container.removeEventListener('touchstart', this.startGesture);
      viewer.container.removeEventListener('touchmove', this.doGesture);
      viewer.container.removeEventListener('touchend', this.endGesture);
    }

    enableGestures() {
      // Re-enable the pinch-to-zoom and panning gestures
      viewer.container.addEventListener('touchstart', this.startGesture);
      viewer.container.addEventListener('touchmove', this.doGesture);
      viewer.container.addEventListener('touchend', this.endGesture);
    }

    Page = class {
      constructor(viewer) {
        this.viewer = viewer;
        this.currentPage = 1;
        this.numPages = 0;
        this.scale = 1;
        this.pan = [0, 0];
        this.page = null;
        this.currentRenderTask = null;
      }

      async load(pageNum) {
        this.currentPage = pageNum;
        this.numPages = this.viewer.pdfDoc.numPages;
        this.viewer.pageProgress.max = this.numPages;
        this.viewer.pageProgress.value = this.currentPage;
        this.viewer.pageCountElem.textContent = `${this.currentPage} / ${this.viewer.pdfDoc.numPages}`;
        this.page = await this.viewer.pdfDoc.getPage(this.currentPage);
        await this.render();
      }

      async render() {
        const { canvas, ctx, wrapper, textLayerDiv } = this.viewer;

        // Use the manually set scale, not auto-calculated scale
        const scale = this.scale;

        // Get viewport with the manual scale applied
        const viewport = this.page.getViewport({ scale });

        const outputScale = window.devicePixelRatio || 1;

        // Set canvas dimensions according to the scale
        canvas.width = viewport.width * outputScale;
        canvas.height = viewport.height * outputScale;

        wrapper.style.aspectRatio = `${canvas.width} / ${canvas.height}`;

        ctx.setTransform(outputScale, 0, 0, outputScale, 0, 0);

        if (this.currentRenderTask) {
          this.currentRenderTask.cancel(); // Cancel any previous render task
        }

        const renderContext = { canvasContext: ctx, viewport };
        this.currentRenderTask = this.page.render(renderContext);

        try {
          await this.currentRenderTask.promise;
        } catch (err) {
          if (err && err.name === 'RenderingCancelledException') {
            console.log('Rendering cancelled:', err);
            return;
          } else {
            throw err; // rethrow unexpected errors
          }
        }

        // Render text layer if necessary
        /*const textContent = await this.page.getTextContent();
        textLayerDiv.innerHTML = ''; // Clear existing text*/
      }

      async next() {
        if (this.currentPage < this.numPages) {
          await this.load(this.currentPage + 1);
        }
      }

      async previous() {
        if (this.currentPage > 1) {
          await this.load(this.currentPage - 1);
        }
      }
    };
  }

  // Initialize the viewer
  window.viewer = new Viewer(); 
  
  // Drag & drop support for file picker area (visual feedback only)
  const filepicker = document.querySelector('.filepicker');
  filepicker.addEventListener('dragover', e => {
    e.preventDefault();
    filepicker.style.background = '#222';
    });
  filepicker.addEventListener('dragleave', e => {
    e.preventDefault();
    filepicker.style.background = '';
  });
    filepicker.addEventListener('drop', e => {
    e.preventDefault();
    filepicker.style.background = '';
  });

  // Allow dropping files anywhere in the document
    document.documentElement.addEventListener('dragover', e => {
    e.preventDefault();
  });

  document.documentElement.addEventListener('drop', async e => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      document.querySelector("#fileName").textContent = file.name;
      const url = URL.createObjectURL(file);
      window.viewer = new Viewer(url);
      await window.viewer.load();
    }
  });

  // File input handling
  document.getElementById('fileInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      document.querySelector("#fileName").textContent = file.name;
      const url = URL.createObjectURL(file);
      window.viewer = new Viewer(url);
      await window.viewer.load();
    }
  });

    // Hook up buttons
    document.getElementById('prev').onclick = () => viewer.page.previous();
    document.getElementById('next').onclick = () => viewer.page.next();
    document.getElementById('rotate').onclick = () => {
      viewer.page.scale = 1;
      viewer.page.pan = [0, 0];
      viewer.page.updateTransform(); 
      viewer.resetZoom();
    };

    document.getElementById('present').onclick = () => {
      viewer.state = viewer.state === "editing" ? "presenting" : "editing";
    };

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && viewer.state === "presenting") {
        viewer.state = "editing"; // only exit state if we left fullscreen
      }
    });



    // Touch + Click Navigation
    viewer.container.addEventListener('click', (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const thirdWidth = rect.width / 3;
      x < thirdWidth ? viewer.page.previous() : viewer.page.next(); // logic for left/right click
    });

    // Keyboard Navigation
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        viewer.page.previous();
      } else if (e.key === 'ArrowRight') {
        viewer.page.next();
      }
    });

    // Prevent default context menu on right click (or long press)
    document.addEventListener('contextmenu', e => e.preventDefault());



    let origin;
    let initial_ctm = new DOMMatrix();
    let el = document.querySelector('#pdf-wrapper');

    const handlers = viewer.state === "editing" ? { // only enable gestures in editing mode
      startGesture(gesture) {
        el.style.transform = '';
        origin = getOrigin(el, gesture);
        applyMatrix(
          el,
          gestureToMatrix(gesture, origin).multiply(initial_ctm)
        );
      },
      doGesture(gesture) {
        applyMatrix(
          el, 
          gestureToMatrix(gesture, origin).multiply(initial_ctm)
        );
      },
      endGesture(gesture) { //this all needs work. We shouldn't re render so often. We should work on scale limits. I wonder if we should just always render at a high scale
        initial_ctm = gestureToMatrix(gesture, origin).multiply(initial_ctm);
        var finalScale = applyMatrix(el, initial_ctm).a; // Get the final scale from the matrix
        viewer.page.scale = Math.max(0.75, Math.min(finalScale, 4)); // Update the scale based on the final matrix and clamp
        viewer.page.render(); // Re-render the page with the new scale
        console.log('Scale:', viewer.page.scale);
      }
    } : {};

    okzoomer(viewer.container, handlers);
    


    class Metronome {
  constructor(bpm = 120) {
    this._bpm = bpm;
    this._intervalId = null;
    this._audio = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
  }

  get tempo() {
    return this._bpm;
  }

  set tempo(bpm) {
    this._bpm = bpm;
    if (this._intervalId !== null) {
      this.stop();
      this.start();
    }
  }

  start() {
    if (this._intervalId !== null) return; // Already running
    const interval = 60000 / this._bpm;
    this._intervalId = setInterval(() => {
      this._audio.currentTime = 0;
      this._audio.play();
    }, interval);
  }

  stop() {
    if (this._intervalId !== null) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }
}
    const metronome = new Metronome(120); // Default BPM

    document.getElementById('settings').onclick = () => {
      const bpm = prompt("Enter BPM:", metronome.tempo);
      if (bpm !== null) {
        metronome.tempo = parseInt(bpm, 10);
        alert(`Metronome set to ${metronome.tempo} BPM`);
      }
    };

    document.getElementById('pageProgress').addEventListener('input', (e) => {
      viewer.page.currentPage = Math.round(e.target.value);
      viewer.page.load(viewer.page.currentPage);
    });
</script>
</body>
</html>
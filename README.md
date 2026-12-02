# Free Sheet Music Viewer

A free, full-screen sheet music reader that runs in your browser.

**Try it:** https://isaachlloyd.com/projects/sheetmusic/

- Open any PDF score by dragging it in or picking a file. Files are opened locally and never uploaded.
- Turn pages with a tap or click, the arrow keys, or a Bluetooth page-turner pedal (pedals that send arrow keys).
- Rotate, pinch to zoom, and go full screen with **Present** to perform.

## Run it locally

It's a single PHP page with no build step:

```sh
php -S localhost:8000
```

then open http://localhost:8000/.

`chrome_extension/` contains a Chrome side-panel version of the same viewer.

Built on [PDF.js](https://mozilla.github.io/pdf.js/). Licensed under the Apache License 2.0.

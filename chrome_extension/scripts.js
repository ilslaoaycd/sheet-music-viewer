import * as pdfjsLib from './build/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './build/pdf.worker.mjs';

const ICONS = {
    // SVGs for all icons
    arrowLeft: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M7.72 12.53a.75.75 0 010-1.06l7.5-7.5a.75.75 0 111.06 1.06L9.31 12l6.97 6.97a.75.75 0 11-1.06 1.06l-7.5-7.5z" clip-rule="evenodd" /></svg>`,
    arrowRight: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M16.28 11.47a.75.75 0 010 1.06l-7.5 7.5a.75.75 0 01-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 011.06-1.06l7.5 7.5z" clip-rule="evenodd" /></svg>`,
    zoomOut: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 100 13.5 6.75 6.75 0 000-13.5zM2.25 10.5a8.25 8.25 0 1114.59 5.28l4.69 4.69a.75.75 0 11-1.06 1.06l-4.69-4.69A8.25 8.25 0 012.25 10.5zm5.25-.75a.75.75 0 01.75-.75h4.5a.75.75 0 010 1.5h-4.5a.75.75 0 01-.75-.75z" clip-rule="evenodd" /></svg>`,
    zoomIn: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M10.5 3.75a6.75 6.75 0 100 13.5 6.75 6.75 0 000-13.5zM2.25 10.5a8.25 8.25 0 1114.59 5.28l4.69 4.69a.75.75 0 11-1.06 1.06l-4.69-4.69A8.25 8.25 0 012.25 10.5zm6.75-2.25a.75.75 0 01.75.75v2.25h2.25a.75.75 0 010 1.5h-2.25v2.25a.75.75 0 01-1.5 0v-2.25H6a.75.75 0 010-1.5h2.25V9a.75.75 0 01.75-.75z" clip-rule="evenodd" /></svg>`,
    rotate: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M11.752.966a1.5 1.5 0 011.06 1.06l.206 1.652a8.996 8.996 0 015.33 2.892.75.75 0 01-.366 1.332l-1.848-.369a.75.75 0 00-.7.155 6.012 6.012 0 00-4.196 3.181.75.75 0 01-1.286-.777 7.512 7.512 0 015.242-3.974l.95-.19a.75.75 0 01.527.112 7.495 7.495 0 00-4.48-2.45l-.206-1.652a.75.75 0 00-.53-.53l-1.652-.206a7.495 7.495 0 00-2.45-4.48.75.75 0 01.112-.527l-.19.95a7.512 7.512 0 01-3.974 5.242.75.75 0 01-.777-1.286 6.012 6.012 0 003.181-4.196.75.75 0 00.155-.7l-.369-1.848a.75.75 0 011.332-.366 8.996 8.996 0 012.892 5.33l1.652.206zM22.034 12.248a1.5 1.5 0 01-1.06 1.06l-1.652.206a8.996 8.996 0 01-5.33 2.892.75.75 0 01.366 1.332l1.848-.369a.75.75 0 00.7.155 6.012 6.012 0 004.196 3.181.75.75 0 011.286-.777 7.512 7.512 0 01-5.242-3.974l-.95-.19a.75.75 0 01-.527.112 7.495 7.495 0 004.48-2.45l.206-1.652a.75.75 0 00.53-.53l1.652-.206a7.495 7.495 0 002.45-4.48.75.75 0 01-.112-.527l.19.95a7.512 7.512 0 013.974 5.242.75.75 0 01.777-1.286 6.012 6.012 0 00-3.181-4.196.75.75 0 00-.155-.7l.369-1.848a.75.75 0 01-1.332-.366 8.996 8.996 0 01-2.892 5.33l-1.652.206z" clip-rule="evenodd" /></svg>`,
    sun: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.106a.75.75 0 010 1.06l-1.591 1.59a.75.75 0 11-1.06-1.06l1.59-1.59a.75.75 0 011.06 0zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.894 17.894a.75.75 0 011.06 0l1.59 1.591a.75.75 0 11-1.06 1.06l-1.59-1.59a.75.75 0 010-1.061zM12 18.75a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0v-2.25a.75.75 0 01.75-.75zM4.106 17.894a.75.75 0 010 1.06l-1.59 1.59a.75.75 0 11-1.06-1.06l1.59-1.59a.75.75 0 011.06 0zM6.75 12a.75.75 0 01-.75.75H3.75a.75.75 0 010-1.5h2.25A.75.75 0 016.75 12zM6.106 6.106a.75.75 0 011.06 0l1.591 1.59a.75.75 0 11-1.06 1.06L6.106 7.167a.75.75 0 010-1.06z"/></svg>`,
    moon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M9.528 1.718a.75.75 0 01.162.819A8.97 8.97 0 009 6a9 9 0 009 9 8.97 8.97 0 004.463-.949a.75.75 0 01.819.162l.805.806a.75.75 0 01-.059 1.062a10.5 10.5 0 01-9.39 4.125A10.5 10.5 0 012.25 10.5a10.5 10.5 0 014.125-9.39a.75.75 0 011.062-.059l.805.805z" clip-rule="evenodd" /></svg>`
};

function base64ToUint8Array(base64) {
    const binary_string = window.atob(base64.split(',')[1]);
    const len = binary_string.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary_string.charCodeAt(i);
    }
    return bytes;
}

class Viewer {
    #state = "editing";
    #dom = {};

    constructor() {
        this.applicationWrapper = document.querySelector('.application-wrapper');
        this.#dom.container = document.getElementById('viewer-container');
        this.#dom.canvas = document.getElementById('the-canvas');
        this.#dom.wrapper = document.getElementById('pdf-wrapper');
        this.#dom.pageNumInput = document.getElementById('page-num');
        this.#dom.pageCountElem = document.getElementById('page-count');
        this.#dom.pageProgress = document.getElementById('pageProgress');
        this.#dom.zoomSlider = document.getElementById('zoom-slider');
        this.#dom.presentBtn = document.getElementById('present');
        this.ctx = this.#dom.canvas.getContext('2d');
        this.pdfDoc = null;
        this.page = new this.Page(this);
    }

    async load(pdfData, title) {
        try {
            const pdfBytes = base64ToUint8Array(pdfData);
            this.pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
            document.getElementById('fileName').textContent = title;
            await this.page.load(1);
        } catch (error) {
            console.error("Error loading PDF:", error);
            document.body.innerHTML = `<h1>Error: Could not load PDF. The file may be corrupt or invalid.</h1>`;
        }
    }
    
    get state() { return this.#state; }
    set state(value) {
        this.#state = value;
        this.applicationWrapper.classList.toggle('presenting', value === 'presenting');
        if (value === 'presenting') {
            chrome.power.requestKeepAwake('display');
            this.#dom.presentBtn.textContent = "Leave";
            this.enterFullscreen();
        } else {
            chrome.power.releaseKeepAwake();
            this.#dom.presentBtn.textContent = "Present";
            this.exitFullscreen();
        }
        this.page.render();
    }

    enterFullscreen() {
        const el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }

    exitFullscreen() {
        if (document.fullscreenElement) document.exitFullscreen();
    }

    Page = class {
        constructor(viewer) {
            this.viewer = viewer;
            this.currentPage = 1;
            this.numPages = 0;
            this.scale = 1;
            this.rotation = 0;
            this.page = null;
        }

        async load(pageNum) {
            if (this.isLoading) return;
            this.isLoading = true;

            pageNum = Math.max(1, Math.min(pageNum, this.numPages || Infinity));
            this.currentPage = pageNum;
            this.numPages = this.viewer.pdfDoc.numPages;

            this.viewer.#dom.pageProgress.max = this.numPages;
            this.viewer.#dom.pageNumInput.max = this.numPages;
            this.updatePageIndicators();

            this.page = await this.viewer.pdfDoc.getPage(this.currentPage);
            await this.render();
            this.isLoading = false;
        }

        async render() {
            if (!this.page) return;
            const { canvas, ctx, wrapper } = this.viewer.#dom;
            
            const viewport = this.page.getViewport({ scale: this.scale, rotation: this.rotation });
            const outputScale = window.devicePixelRatio || 1;

            canvas.width = Math.floor(viewport.width * outputScale);
            canvas.height = Math.floor(viewport.height * outputScale);
            wrapper.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
            
            ctx.setTransform(outputScale, 0, 0, outputScale, 0, 0);

            const renderContext = { canvasContext: ctx, viewport };
            await this.page.render(renderContext).promise;
        }

        async next() {
            if (this.currentPage < this.numPages) await this.load(this.currentPage + 1);
        }

        async previous() {
            if (this.currentPage > 1) await this.load(this.currentPage - 1);
        }
        
        rotate() {
            this.rotation = (this.rotation + 90) % 360;
            this.render();
        }

        zoom(newScale) {
            this.scale = parseFloat(newScale);
            this.render();
        }

        updatePageIndicators() {
            const { pageNumInput, pageCountElem, pageProgress } = this.viewer.#dom;
            pageNumInput.value = this.currentPage;
            pageCountElem.textContent = this.numPages;
            pageProgress.value = this.currentPage;
        }
    };
}

// --- Main Execution ---
async function initializeViewer() {
    window.viewer = new Viewer();
    
    const { selectedMusicId } = await chrome.storage.local.get('selectedMusicId');
    if (!selectedMusicId) {
        document.body.innerHTML = '<h1>No sheet music selected.</h1><p>Open the side panel to choose a file.</p>';
        return;
    }
    
    const { sheetMusic = [] } = await chrome.storage.local.get('sheetMusic');
    const music = sheetMusic.find(item => item.id === selectedMusicId);
    
    if (!music) {
        document.body.innerHTML = '<h1>Error: Could not find the selected sheet music.</h1>';
        return;
    }
    
    await window.viewer.load(music.data, music.title);
    setupEventListeners();
    applyThemeFromStorage();
}

function setupEventListeners() {
    const dom = {
        prev: document.getElementById('prev'),
        next: document.getElementById('next'),
        pageNumInput: document.getElementById('page-num'),
        present: document.getElementById('present'),
        container: document.getElementById('viewer-container'),
        back: document.getElementById('back'),
        rotate: document.getElementById('rotate'),
        zoomIn: document.getElementById('zoom-in'),
        zoomOut: document.getElementById('zoom-out'),
        zoomSlider: document.getElementById('zoom-slider'),
        themeToggle: document.getElementById('theme-toggle'),
    };
    
    // Set SVG Icons
    dom.prev.innerHTML = ICONS.arrowLeft;
    dom.next.innerHTML = ICONS.arrowRight;
    dom.rotate.innerHTML = ICONS.rotate;
    dom.zoomIn.innerHTML = ICONS.zoomIn;
    dom.zoomOut.innerHTML = ICONS.zoomOut;
    
    // Page Navigation
    dom.prev.onclick = () => viewer.page.previous();
    dom.next.onclick = () => viewer.page.next();
    dom.pageNumInput.onchange = (e) => viewer.page.load(parseInt(e.target.value));

    // Presentation Mode
    dom.present.onclick = () => {
        viewer.state = viewer.state === "editing" ? "presenting" : "editing";
    };
    document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && viewer.state === "presenting") {
            viewer.state = "editing";
        }
    });
    dom.container.addEventListener('click', (e) => {
        if (viewer.state !== 'presenting' || e.target.closest('button')) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const thirdWidth = rect.width / 3;
        x < thirdWidth ? viewer.page.previous() : viewer.page.next();
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') viewer.page.previous();
        else if (e.key === 'ArrowRight') viewer.page.next();
        else if (e.key === 'f') dom.present.click();
    });

    // New Controls
    dom.back.onclick = () => chrome.tabs.update({ url: 'chrome://newtab' });
    dom.rotate.onclick = () => viewer.page.rotate();
    
    dom.zoomSlider.oninput = (e) => viewer.page.zoom(e.target.value);
    dom.zoomSlider.onchange = (e) => viewer.page.zoom(e.target.value);
    dom.zoomIn.onclick = () => {
        dom.zoomSlider.value = parseFloat(dom.zoomSlider.value) + 0.2;
        viewer.page.zoom(dom.zoomSlider.value);
    };
    dom.zoomOut.onclick = () => {
        dom.zoomSlider.value = parseFloat(dom.zoomSlider.value) - 0.2;
        viewer.page.zoom(dom.zoomSlider.value);
    };

    // Theme Toggle
    dom.themeToggle.addEventListener('click', async () => {
        const { theme } = await chrome.storage.local.get('theme');
        const newTheme = theme === 'dark' ? 'light' : 'dark';
        await chrome.storage.local.set({ theme: newTheme });
        applyTheme(newTheme, dom.themeToggle);
    });
}

function applyTheme(theme, button) {
    document.documentElement.setAttribute('data-theme', theme);
    button.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
    button.title = theme === 'dark' ? 'Activate Light Mode' : 'Activate Dark Mode';
}

async function applyThemeFromStorage() {
    const { theme } = await chrome.storage.local.get('theme');
    const themeToggle = document.getElementById('theme-toggle');
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    applyTheme(theme || systemTheme, themeToggle);
}

document.addEventListener('DOMContentLoaded', initializeViewer);
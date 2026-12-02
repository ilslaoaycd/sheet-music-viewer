const uploadBtn = document.getElementById('uploadBtn');
const titleInput = document.getElementById('title');
const fileInput = document.getElementById('fileInput');
const grid = document.getElementById('sheet-music-grid');
const themeToggle = document.getElementById('theme-toggle');

const ICONS = {
    sun: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.106a.75.75 0 010 1.06l-1.591 1.59a.75.75 0 11-1.06-1.06l1.59-1.59a.75.75 0 011.06 0zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.894 17.894a.75.75 0 011.06 0l1.59 1.591a.75.75 0 11-1.06 1.06l-1.59-1.59a.75.75 0 010-1.061zM12 18.75a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0v-2.25a.75.75 0 01.75-.75zM4.106 17.894a.75.75 0 010 1.06l-1.59 1.59a.75.75 0 11-1.06-1.06l1.59-1.59a.75.75 0 011.06 0zM6.75 12a.75.75 0 01-.75.75H3.75a.75.75 0 010-1.5h2.25A.75.75 0 016.75 12zM6.106 6.106a.75.75 0 011.06 0l1.591 1.59a.75.75 0 11-1.06 1.06L6.106 7.167a.75.75 0 010-1.06z"/></svg>`,
    moon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M9.528 1.718a.75.75 0 01.162.819A8.97 8.97 0 009 6a9 9 0 009 9 8.97 8.97 0 004.463-.949a.75.75 0 01.819.162l.805.806a.75.75 0 01-.059 1.062a10.5 10.5 0 01-9.39 4.125A10.5 10.5 0 012.25 10.5a10.5 10.5 0 014.125-9.39a.75.75 0 011.062-.059l.805.805z" clip-rule="evenodd" /></svg>`
};

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

async function displayMusic() {
    grid.innerHTML = '';
    const { sheetMusic = [] } = await chrome.storage.local.get('sheetMusic');

    if (sheetMusic.length === 0) {
        grid.innerHTML = '<p>Your library is empty. Upload some sheet music to get started!</p>';
        return;
    }

    sheetMusic.forEach(music => {
        const item = document.createElement('div');
        item.className = 'sheet-item';
        item.dataset.id = music.id;

        const icon = document.createElement('div');
        icon.className = 'icon';
        icon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M15 3.75a2.25 2.25 0 00-2.25 2.25v6.044A4.483 4.483 0 009.75 12a4.5 4.5 0 00-4.5 4.5A4.5 4.5 0 009.75 21a4.5 4.5 0 004.5-4.5V6A2.25 2.25 0 0012 3.75a2.25 2.25 0 00-2.25 2.25v6.75a.75.75 0 001.5 0V6A.75.75 0 0112 5.25a.75.75 0 01.75.75v8.25a3 3 0 01-3 3a3 3 0 01-3-3a3 3 0 013-3c.828 0 1.575.336 2.121.879V6A2.25 2.25 0 0012.75 3.75H15z" /></svg>`;

        const title = document.createElement('div');
        title.className = 'title';
        title.textContent = music.title;
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.58.22-2.365.468a.75.75 0 10.23 1.482l.149-.022a.75.75 0 01.704.016l.108.054a.75.75 0 00.706-.016l.148-.074a2.25 2.25 0 012.122 0l.148.074a.75.75 0 00.706.016l.108-.054a.75.75 0 01.704-.016l.149.022a.75.75 0 10.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 2.5a.75.75 0 01.75.75v.443c-.266.027-.533.064-.8.111a.75.75 0 01-.1 0c-.267-.047-.534-.084-.8-.111V3.25a.75.75 0 01.75-.75zM8.75 6.25a.75.75 0 01.75.75v7.5a.75.75 0 01-1.5 0v-7.5a.75.75 0 01.75-.75zM11.25 6.25a.75.75 0 01.75.75v7.5a.75.75 0 01-1.5 0v-7.5a.75.75 0 01.75-.75z" clip-rule="evenodd" /></svg>`;
        deleteBtn.title = `Delete ${music.title}`;

        item.addEventListener('click', async (e) => {
            if (e.target.closest('.delete-btn')) return;
            await chrome.storage.local.set({ selectedMusicId: music.id });

            const viewerUrl = chrome.runtime.getURL('index.html');
            const tabs = await chrome.tabs.query({ url: viewerUrl });
            if (tabs.length > 0) {
                chrome.tabs.update(tabs[0].id, { active: true, url: viewerUrl });
            } else {
                chrome.tabs.create({ url: viewerUrl });
            }
        });
        
        deleteBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (confirm(`Are you sure you want to delete "${music.title}"?`)) {
                const { sheetMusic } = await chrome.storage.local.get('sheetMusic');
                const newList = (sheetMusic || []).filter(item => item.id !== music.id);
                await chrome.storage.local.set({ sheetMusic: newList });
                displayMusic();
            }
        });

        item.appendChild(icon);
        item.appendChild(title);
        item.appendChild(deleteBtn);
        grid.appendChild(item);
    });
}

uploadBtn.addEventListener('click', async () => {
    const title = titleInput.value.trim();
    const file = fileInput.files[0];

    if (!title || !file) {
        alert('Please provide a title and select a PDF file.');
        return;
    }

    try {
        const fileData = await fileToBase64(file);
        const newMusic = {
            id: `sheet_${Date.now()}`,
            title: title,
            data: fileData
        };

        const { sheetMusic = [] } = await chrome.storage.local.get('sheetMusic');
        sheetMusic.push(newMusic);
        await chrome.storage.local.set({ sheetMusic: sheetMusic });

        titleInput.value = '';
        fileInput.value = '';
        displayMusic();
    } catch (error) {
        console.error('Error uploading file:', error);
        alert('Failed to upload file. See console for details.');
    }
});

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeToggle.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
    themeToggle.title = theme === 'dark' ? 'Activate Light Mode' : 'Activate Dark Mode';
}

themeToggle.addEventListener('click', async () => {
    const { theme } = await chrome.storage.local.get('theme');
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    await chrome.storage.local.set({ theme: newTheme });
    applyTheme(newTheme);
});

async function initialize() {
    const { theme } = await chrome.storage.local.get('theme');
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    applyTheme(theme || systemTheme);
    displayMusic();
}

document.addEventListener('DOMContentLoaded', initialize);
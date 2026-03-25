const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// Data persistence
// ---------------------------------------------------------------------------

const isDev = process.argv.includes('--dev');

function getDataPath() {
  return path.join(app.getPath('userData'), 'notes.json');
}

function loadNotes() {
  const dataPath = getDataPath();
  try {
    if (fs.existsSync(dataPath)) {
      const raw = fs.readFileSync(dataPath, 'utf8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to load notes:', err);
  }
  return {};
}

function saveNotes() {
  const dataPath = getDataPath();
  try {
    fs.writeFileSync(dataPath, JSON.stringify(notesData, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save notes:', err);
  }
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

/** @type {Object.<string, {id:string, content:string, color:string, x:number, y:number, width:number, height:number}>} */
let notesData = loadNotes();

/** @type {Object.<string, BrowserWindow>} */
const noteWindows = {};

let tray = null;

// ---------------------------------------------------------------------------
// Note window factory
// ---------------------------------------------------------------------------

const NOTE_DEFAULTS = {
  width: 280,
  height: 320,
  color: 'yellow',
  content: '',
};

function generateId() {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getSpawnPosition() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  return {
    x: Math.floor(Math.random() * (width - 320)) + 40,
    y: Math.floor(Math.random() * (height - 360)) + 40,
  };
}

function createNoteWindow(noteData) {
  const { id, x, y, width, height, color, content } = noteData;

  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    minWidth: 200,
    minHeight: 200,
    transparent: true,
    frame: false,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadFile('note.html');

  win.webContents.once('did-finish-load', () => {
    win.webContents.send('init-note', { id, color, content });
  });

  // Persist position / size changes
  const persistBounds = () => {
    if (!noteWindows[id]) return;
    const bounds = win.getBounds();
    if (notesData[id]) {
      notesData[id].x = bounds.x;
      notesData[id].y = bounds.y;
      notesData[id].width = bounds.width;
      notesData[id].height = bounds.height;
      saveNotes();
    }
  };

  win.on('moved', persistBounds);
  win.on('resized', persistBounds);

  win.on('closed', () => {
    delete noteWindows[id];
  });

  noteWindows[id] = win;

  if (isDev) {
    win.webContents.openDevTools({ mode: 'detach' });
  }

  return win;
}

function createNote(overrides = {}) {
  const id = generateId();
  const pos = getSpawnPosition();
  const noteData = {
    id,
    content: NOTE_DEFAULTS.content,
    color: NOTE_DEFAULTS.color,
    x: pos.x,
    y: pos.y,
    width: NOTE_DEFAULTS.width,
    height: NOTE_DEFAULTS.height,
    ...overrides,
  };
  notesData[id] = noteData;
  saveNotes();
  createNoteWindow(noteData);
  return id;
}

// ---------------------------------------------------------------------------
// IPC handlers
// ---------------------------------------------------------------------------

ipcMain.on('note-update-content', (event, { id, content }) => {
  if (notesData[id]) {
    notesData[id].content = content;
    saveNotes();
  }
});

ipcMain.on('note-update-color', (event, { id, color }) => {
  if (notesData[id]) {
    notesData[id].color = color;
    saveNotes();
  }
});

ipcMain.on('note-delete', (event, { id }) => {
  delete notesData[id];
  saveNotes();
  const win = noteWindows[id];
  if (win && !win.isDestroyed()) {
    win.destroy();
  }
  delete noteWindows[id];
});

ipcMain.on('note-new', () => {
  createNote();
});

// Allows renderer to request its own window to start drag
ipcMain.on('note-start-drag', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.webContents.startDrag({ file: '' }); // no-op trick; actual drag via -webkit-app-region
});

// ---------------------------------------------------------------------------
// Tray
// ---------------------------------------------------------------------------

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
  let icon;

  if (fs.existsSync(iconPath)) {
    icon = nativeImage.createFromPath(iconPath);
  } else {
    // Fallback: create a tiny colored square as icon
    icon = nativeImage.createFromDataURL(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABiSURBVFhH7ZExDoAgDEW/3s' +
      'KBGGNiYuIqDuIOHoMTuIMHcCaGhE0hbSiNJT7SW1/eSwHAObcBwB5CaADeOYQW4J1DaAHeOYQW4J1DaAHeOYQW4J1DaAHeOYQW4J1DaDEAAADAfwMbv/YVniPiAAAAABJRU5ErkJggg=='
    );
  }

  icon = icon.resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('PostIt – Sticky Notes');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'New Note',
      click: () => createNote(),
    },
    { type: 'separator' },
    {
      label: 'Quit PostIt',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    createNote();
  });
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

app.whenReady().then(() => {
  // Prevent the app from quitting when all windows are closed – stay in tray on all platforms
  app.on('window-all-closed', (e) => {
    e.preventDefault();
  });

  // macOS: re-activate via dock if no notes are open
  app.on('activate', () => {
    if (Object.keys(noteWindows).length === 0) {
      createNote();
    }
  });

  createTray();

  // Restore persisted notes
  const savedNotes = Object.values(notesData);
  if (savedNotes.length === 0) {
    // First launch – create a welcome note
    createNote({ content: 'Welcome to PostIt!\n\nClick the tray icon to create a new note.' });
  } else {
    savedNotes.forEach((noteData) => createNoteWindow(noteData));
  }
});

app.on('before-quit', () => {
  app.isQuitting = true;
});

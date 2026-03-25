# PostIt

A lightweight sticky notes desktop app built with Electron. Notes live on your screen, persist across sessions, and are accessible from the system tray.

## Features

- **Multiple notes** — create as many sticky notes as you need
- **5 colors** — yellow, pink, blue, green, purple
- **Always on top** — notes float above other windows
- **Persistent** — notes are saved automatically and restored on next launch
- **System tray** — app runs in the tray, no taskbar clutter
- **Resizable & draggable** — position and resize each note freely
- **Keyboard shortcuts** — `Ctrl+N` new note, `Ctrl+W` delete note

## Platforms

| Platform | Architecture | Installer |
|----------|-------------|-----------|
| Windows  | x64         | NSIS `.exe` |
| macOS    | x64 + arm64 (universal) | `.dmg` |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm

### Install dependencies

```bash
npm install
```

### Run in development

```bash
npm start
# or with DevTools open:
npm run dev
```

## Build

### Windows

```bash
npm run build
```

Produces a `.exe` NSIS installer in `dist/`.

### macOS

```bash
npm run build:mac
```

Produces a universal `.dmg` (x64 + arm64) in `dist/`.

> **Note:** Cross-compilation is not supported. Build Windows installers on Windows and macOS packages on macOS (or use a CI service like GitHub Actions).

## Usage

1. Launch the app — a welcome note appears on first run.
2. **New note:** click the tray icon, right-click tray → *New Note*, or press `Ctrl+N` inside a note.
3. **Change color:** click one of the colored dots in the note header.
4. **Delete note:** click the trash icon or press `Ctrl+W`.
5. **Quit:** right-click the tray icon → *Quit PostIt*.

## Project Structure

```
PostIt/
├── main.js        # Main process — windows, tray, IPC, persistence
├── preload.js     # Context-isolated IPC bridge
├── note.html      # Sticky note UI
├── assets/
│   ├── tray-icon.png   # Tray icon (runtime)
│   ├── icon.ico        # Windows app icon (build)
│   └── icon.icns       # macOS app icon (build)
└── package.json
```

## Data Storage

Notes are saved as JSON in the Electron `userData` directory:

- **Windows:** `%APPDATA%\PostIt\notes.json`
- **macOS:** `~/Library/Application Support/PostIt/notes.json`

## License

MIT

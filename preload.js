const { contextBridge, ipcRenderer } = require('electron');

/**
 * Expose a safe, minimal API to the renderer process.
 * All IPC is routed through this bridge so the renderer
 * never has direct access to Node internals.
 */
contextBridge.exposeInMainWorld('postit', {
  // Called once when the window loads; main sends the note data back
  onInit: (callback) => {
    ipcRenderer.on('init-note', (_event, data) => callback(data));
  },

  // Notify main that text content changed
  updateContent: (id, content) => {
    ipcRenderer.send('note-update-content', { id, content });
  },

  // Notify main that the user picked a new color
  updateColor: (id, color) => {
    ipcRenderer.send('note-update-color', { id, color });
  },

  // Ask main to delete this note and close the window
  deleteNote: (id) => {
    ipcRenderer.send('note-delete', { id });
  },

  // Ask main to open a brand-new note
  newNote: () => {
    ipcRenderer.send('note-new');
  },
});

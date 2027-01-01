// What the game's page can ask of the window it's in (main.js). window.vettaDesktop is also how it knows it's the
// installed game: there's no browser tab to close, no microphone service, no other players.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('vettaDesktop', {
  version: ipcRenderer.sendSync('version'),
  quit: () => ipcRenderer.send('quit'),
  fullScreen: (on) => ipcRenderer.send('full-screen', !!on),
  isFullScreen: () => ipcRenderer.sendSync('is-full-screen'),
  // the game's log (src/core/GameLog.js), written to Documents/VETTA/logs and nowhere else
  log: { write: (s) => ipcRenderer.send('log-write', String(s)), open: () => ipcRenderer.send('log-open') },
  // a newer version: looked for, fetched, put in (update.js); on: each new state of it
  update: { check: () => ipcRenderer.invoke('update-check'), get: () => ipcRenderer.invoke('update-get'), cancel: () => ipcRenderer.invoke('update-cancel'), install: () => ipcRenderer.invoke('update-install'), on: (f) => { const g = (_e, s) => f(s); ipcRenderer.on('update', g); return () => ipcRenderer.removeListener('update', g); } },
});

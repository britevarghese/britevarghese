// What the game's page can ask of the window it's in (main.js). window.vettaDesktop is also how it knows it's the
// installed game: there's no browser tab to close, no microphone service, no other players.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('vettaDesktop', {
  version: ipcRenderer.sendSync('version'),
  quit: () => ipcRenderer.send('quit'),
  fullScreen: (on) => ipcRenderer.send('full-screen', !!on),
  isFullScreen: () => ipcRenderer.sendSync('is-full-screen'),
});

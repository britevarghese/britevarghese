// What the desktop app tells the game's page (main.js), and what the page can ask of it: the address its invite links
// should carry while this PC hosts a game on its network (null otherwise: the page's own), hosting or not and joining a
// friend's game (from the game's own menus), when a newer TRAILBREAK has downloaded (its version); and, in the "Join a
// game" window, how to answer.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('trailbreakDesktop', {
  inviteBase: ipcRenderer.sendSync('invite-base'),
  // how the game stands on the network now ({ hosting, inviteBase, addresses, joined }), and when that changes
  network: () => ipcRenderer.sendSync('network'),
  onNetwork: (cb) => { ipcRenderer.on('network-changed', (_e, state) => cb(state)); },
  // host this game for friends on the same network, or stop (resolves with the new state); open the "Join a game" window
  setHosting: (on) => ipcRenderer.invoke('set-hosting', !!on),
  join: () => ipcRenderer.send('join-game'),
  // the window over the whole screen, or not (Esc stays the game's own key in it); whether it is; and when that changes (F11)
  fullScreen: (on) => ipcRenderer.send('full-screen', !!on),
  isFullScreen: () => ipcRenderer.sendSync('is-full-screen'),
  onFullScreen: (cb) => { ipcRenderer.on('full-screen', (_e, on) => cb(!!on)); },
  // how many frames a second the screen the window is on shows
  displayHz: () => ipcRenderer.invoke('display-hz'),
  // the PC's graphics cards ([{ vendor, device, active }]), and Windows' own settings page for them
  graphicsCards: () => ipcRenderer.invoke('graphics-cards'),
  graphicsSettings: () => ipcRenderer.send('graphics-settings'),
  onUpdate: (cb) => { ipcRenderer.on('update-ready', (_e, version) => cb(String(version))); },
  answerJoin: (where) => ipcRenderer.send('join-answer', typeof where === 'string' ? where.slice(0, 500) : null),
});

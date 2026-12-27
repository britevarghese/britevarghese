// What the desktop app tells the game's page (main.js), and what the page can ask of it: the address its invite links
// should carry while this PC hosts a game on its network (null otherwise: the page's own), hosting or not and joining a
// friend's game (from the game's own menus), how its update stands and doing something about it; and, in the "Join a
// game" window, how to answer.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('trailbreakDesktop', {
  inviteBase: ipcRenderer.sendSync('invite-base'),
  // how the game stands on the network now ({ hosting, inviteBase, addresses, joined }), and when that changes
  network: () => ipcRenderer.sendSync('network'),
  onNetwork: (cb) => { ipcRenderer.on('network-changed', (_e, state) => cb(state)); },
  // the game's saves in a file beside the page's own ({ at, data }, or null), and writing them there (src/core/Saves.js)
  saves: () => ipcRenderer.sendSync('saves'),
  keepSaves: (s) => ipcRenderer.send('keep-saves', s),
  // a picture taken in photo mode, or a video of the replay, kept in the player's Pictures or Videos (src/ui/PhotoMode.js keepFile): resolves with where, or null
  saveMedia: (name, bytes) => ipcRenderer.invoke('save-media', String(name), bytes),
  // host this game for friends on the same network, or stop (resolves with the new state); open the "Join a game" window
  setHosting: (on) => ipcRenderer.invoke('set-hosting', !!on),
  join: () => ipcRenderer.send('join-game'),
  // the window over the whole screen, or not (Esc stays the game's own key in it); whether it is; and when that changes (F11)
  fullScreen: (on) => ipcRenderer.send('full-screen', !!on),
  isFullScreen: () => ipcRenderer.sendSync('is-full-screen'),
  onFullScreen: (cb) => { ipcRenderer.on('full-screen', (_e, on) => cb(!!on)); },
  // the bar the page draws on the window (src/ui/WindowBar.js): Windows' own buttons on it in the page's colour, the app's
  // menu opened at a place on the page, and the window put away or closed
  barColour: (colour) => ipcRenderer.send('bar-colour', String(colour)),
  windowMenu: (x, y) => ipcRenderer.send('window-menu', Number(x) || 0, Number(y) || 0),
  minimize: () => ipcRenderer.send('window-minimize'),
  quit: () => ipcRenderer.send('window-close'),
  // how many frames a second the screen the window is on shows
  displayHz: () => ipcRenderer.invoke('display-hz'),
  // the PC's graphics cards ([{ vendor, device, active }]), and Windows' own settings page for them
  graphicsCards: () => ipcRenderer.invoke('graphics-cards'),
  graphicsSettings: () => ipcRenderer.send('graphics-settings'),
  // how the game's own update stands ({ version, status, next, percent, done, total, speed, why, admin }: updates.js), and
  // when that changes; look for one now; close, install the one that is ready and open again
  updates: () => ipcRenderer.sendSync('updates'),
  onUpdates: (cb) => { ipcRenderer.on('updates', (_e, state) => cb(state)); },
  checkUpdates: () => ipcRenderer.send('check-updates'),
  installUpdate: () => ipcRenderer.send('install-update'),
  answerJoin: (where) => ipcRenderer.send('join-answer', typeof where === 'string' ? where.slice(0, 500) : null),
});

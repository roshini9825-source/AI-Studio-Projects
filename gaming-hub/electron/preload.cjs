'use strict';
const { contextBridge, ipcRenderer } = require('electron');
// Minimal, explicit API surface. No generic ipc passthrough.
contextBridge.exposeInMainWorld('gameverseDesktop', {
  version: () => ipcRenderer.invoke('app:version'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('window:isFullscreen'),
  setWindowSize: (w, h) => ipcRenderer.invoke('window:setSize', Number(w) | 0, Number(h) | 0),
  backupSaves: (json) => ipcRenderer.invoke('backup:write', String(json)),
  importGameFolder: () => ipcRenderer.invoke('games:import'),
  removeUserGame: (id) => ipcRenderer.invoke('games:remove', String(id)),
  listUserGames: () => ipcRenderer.invoke('games:list'),
  quit: () => ipcRenderer.invoke('app:quit'),
});

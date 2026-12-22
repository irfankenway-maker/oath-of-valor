const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('deck', { quit: () => ipcRenderer.send('quit'), lock: () => ipcRenderer.send('lock') });

const { contextBridge, ipcRenderer } = require('electron');
let last = null, told = () => {}; ipcRenderer.on('update', (_, u) => { last = u; told(u); });
let hz = 0, seen = () => {}; ipcRenderer.on('screen', (_, x) => { hz = x; seen(x); });
contextBridge.exposeInMainWorld('deck', { quit: () => ipcRenderer.send('quit'), lock: () => ipcRenderer.send('lock'), restart: () => ipcRenderer.send('restart'), onUpdate: (f) => { told = f; f(last); }, onScreen: (f) => { seen = f; if (hz) f(hz); }, version: process.argv.find((a) => a.startsWith('--game-version='))?.slice(15) || '' });

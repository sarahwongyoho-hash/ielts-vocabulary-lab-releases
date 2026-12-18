const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('IELTSDesktop', {
  getDataPath: () => ipcRenderer.invoke('app:get-data-path'),
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  checkForUpdates: () => ipcRenderer.invoke('app:check-for-updates'),
  onUpdateStatus: (callback) => {
    if (typeof callback !== 'function') return;
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('app:update-status', listener);
    return () => ipcRenderer.removeListener('app:update-status', listener);
  },
  exportBackup: (payload) => ipcRenderer.invoke('app:export-backup', payload),
  platform: process.platform
});

const { app, BrowserWindow, shell, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

let mainWindow;
let updateCheckInProgress = false;
let updateDownloaded = false;

function sendUpdateStatus(status, details = {}) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:update-status', { status, ...details });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 940, minWidth: 980, minHeight: 680,
    title: 'IELTS Vocabulary Lab',
    backgroundColor: '#f4f7fb',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'app', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function setupAutoUpdater() {
  // Auto-updates are available only in packaged builds, not while running via npm start.
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => sendUpdateStatus('checking'));
  autoUpdater.on('update-available', async (info) => {
    sendUpdateStatus('available', { version: info.version });
    const choice = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      buttons: ['立即下载', '稍后提醒'],
      defaultId: 0,
      cancelId: 1,
      title: '发现新版本',
      message: `发现 IELTS Vocabulary Lab 新版本 ${info.version}`,
      detail: '可以在后台下载更新。下载完成后可立即重启安装，现有本地学习记录会保留。'
    });
    if (choice.response === 0) {
      try {
        sendUpdateStatus('downloading', { version: info.version, percent: 0 });
        await autoUpdater.downloadUpdate();
      } catch (error) {
        sendUpdateStatus('error', { message: error.message });
        dialog.showMessageBox(mainWindow, { type: 'error', title: '更新下载失败', message: error.message });
      }
    }
  });
  autoUpdater.on('update-not-available', (info) => {
    sendUpdateStatus('not-available', { version: info.version });
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus('downloading', {
      percent: Math.round(progress.percent),
      transferred: progress.transferred,
      total: progress.total
    });
  });
  autoUpdater.on('update-downloaded', async (info) => {
    updateDownloaded = true;
    sendUpdateStatus('downloaded', { version: info.version });
    const choice = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      buttons: ['立即重启并安装', '退出时安装'],
      defaultId: 0,
      title: '更新已准备就绪',
      message: `IELTS Vocabulary Lab ${info.version} 已下载完成`,
      detail: '安装更新时应用将关闭并重新启动。学习记录保存在本机用户数据目录，不会因更新而清除。'
    });
    if (choice.response === 0) autoUpdater.quitAndInstall();
    else sendUpdateStatus('ready-to-install', { version: info.version });
  });
  autoUpdater.on('error', (error) => {
    sendUpdateStatus('error', { message: error.message });
    console.error('Auto update error:', error);
  });

  // Check shortly after the main window opens; also expose a manual menu command.
  setTimeout(() => {
    if (!updateCheckInProgress) {
      updateCheckInProgress = true;
      autoUpdater.checkForUpdates().catch((error) => {
        sendUpdateStatus('error', { message: error.message });
      }).finally(() => { updateCheckInProgress = false; });
    }
  }, 2500);
}

const template = [
  { label: '文件', submenu: [{ role: 'quit', label: '退出' }] },
  { label: '帮助', submenu: [
    { label: '检查更新', click: async () => {
      if (!app.isPackaged) {
        dialog.showMessageBox(mainWindow, { type: 'info', message: '开发模式下不执行自动更新。请使用已安装的正式版本检查更新。' });
        return;
      }
      try {
        await autoUpdater.checkForUpdates();
      } catch (error) {
        dialog.showMessageBox(mainWindow, { type: 'error', title: '检查更新失败', message: error.message });
      }
    } },
    { label: '关于 IELTS Vocabulary Lab', click: () => dialog.showMessageBox(mainWindow, {
      type: 'info', title: '关于', message: `IELTS Vocabulary Lab v${app.getVersion()}`
    }) }
  ] }
];

ipcMain.handle('app:get-data-path', () => app.getPath('userData'));
ipcMain.handle('app:get-version', () => app.getVersion());
ipcMain.handle('app:check-for-updates', async () => {
  if (!app.isPackaged) return { supported: false, reason: 'development' };
  try {
    const result = await autoUpdater.checkForUpdates();
    return { supported: true, version: result && result.updateInfo ? result.updateInfo.version : null };
  } catch (error) {
    return { supported: true, error: error.message };
  }
});
ipcMain.handle('app:export-backup', async (_event, payload) => {
  const result = await dialog.showSaveDialog({
    defaultPath: 'IELTS-Vocabulary-Lab-backup.json',
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf8');
  return { canceled: false, filePath: result.filePath };
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  createWindow();
  setupAutoUpdater();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

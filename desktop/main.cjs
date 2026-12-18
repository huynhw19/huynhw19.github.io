const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');

const CONFIGKIT_URL = 'https://huynhw19.github.io/';
app.setAppUserModelId('com.configkit.desktop');

let updateCheckTimer = null;
let updateDialogOpen = false;

function isSafeWebUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

async function checkForDesktopUpdates(manual = false) {
  if (!app.isPackaged) {
    if (manual) {
      dialog.showMessageBox({ type: 'info', title: 'ConfigKit Updates', message: 'Updates are checked in installed desktop builds, not development mode.' });
    }
    return;
  }
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    console.warn('[ConfigKit updater] Update check failed:', error?.message || error);
    if (manual) {
      dialog.showMessageBox({ type: 'warning', title: 'Could not check for updates', message: 'ConfigKit could not reach the update service. Please try again later.' });
    }
  }
}

function configureAutoUpdates() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', () => console.info('[ConfigKit updater] Checking for updates.'));
  autoUpdater.on('update-not-available', () => console.info('[ConfigKit updater] ConfigKit is up to date.'));

  autoUpdater.on('update-available', async (info) => {
    if (updateDialogOpen) return;
    updateDialogOpen = true;
    try {
      const result = await dialog.showMessageBox({
        type: 'info',
        title: 'ConfigKit update available',
        message: `ConfigKit ${info.version} is available.`,
        detail: 'Download the update now? You can keep using ConfigKit while it downloads.',
        buttons: ['Download update', 'Later'],
        defaultId: 0,
        cancelId: 1
      });
      if (result.response === 0) await autoUpdater.downloadUpdate();
    } catch (error) {
      console.warn('[ConfigKit updater] Could not start update download:', error?.message || error);
    } finally {
      updateDialogOpen = false;
    }
  });

  autoUpdater.on('download-progress', (progress) => {
    console.info(`[ConfigKit updater] Download progress: ${Math.round(progress.percent)}%`);
  });

  autoUpdater.on('update-downloaded', async (info) => {
    const result = await dialog.showMessageBox({
      type: 'info',
      title: 'ConfigKit is ready to update',
      message: `ConfigKit ${info.version} has been downloaded.`,
      detail: 'Save your work, then restart ConfigKit to finish installing the update.',
      buttons: ['Restart and install', 'Later'],
      defaultId: 0,
      cancelId: 1
    });
    if (result.response === 0) {
      setImmediate(() => autoUpdater.quitAndInstall(false, true));
    }
  });

  autoUpdater.on('error', (error) => {
    console.warn('[ConfigKit updater] Update service error:', error?.message || error);
  });

  setTimeout(() => checkForDesktopUpdates(false), 5000);
  updateCheckTimer = setInterval(() => checkForDesktopUpdates(false), 6 * 60 * 60 * 1000);
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 900,
    minHeight: 650,
    show: false,
    title: 'ConfigKit',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#f5f7f6',
    autoHideMenuBar: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
      partition: 'persist:configkit'
    }
  });

  window.once('ready-to-show', () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeWebUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    if (!isSafeWebUrl(url)) event.preventDefault();
  });

  window.webContents.on('page-title-updated', (event) => {
    event.preventDefault();
    window.setTitle('ConfigKit');
  });

  window.loadURL(CONFIGKIT_URL);
  return window;
}

const menu = Menu.buildFromTemplate([
  {
    label: 'ConfigKit',
    submenu: [
      { label: 'Home', click: () => BrowserWindow.getFocusedWindow()?.loadURL(CONFIGKIT_URL) },
      { label: 'Check for Updates…', click: () => checkForDesktopUpdates(true) },
      { type: 'separator' },
      { label: 'Quit', accelerator: 'Alt+F4', click: () => app.quit() }
    ]
  },
  {
    label: 'View',
    submenu: [
      { role: 'reload', label: 'Reload' },
      { role: 'forceReload', label: 'Force Reload' },
      { type: 'separator' },
      { role: 'resetZoom', label: 'Actual Size' },
      { role: 'zoomIn', label: 'Zoom In' },
      { role: 'zoomOut', label: 'Zoom Out' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: 'Full Screen' },
      { role: 'toggleDevTools', label: 'Developer Tools' }
    ]
  },
  {
    label: 'Help',
    submenu: [
      { label: 'Open ConfigKit in Browser', click: () => shell.openExternal(CONFIGKIT_URL) },
      { label: 'About ConfigKit', click: () => shell.openExternal('https://huynhw19.github.io/how-to.html') }
    ]
  }
]);

app.whenReady().then(() => {
  Menu.setApplicationMenu(menu);
  configureAutoUpdates();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  if (updateCheckTimer) clearInterval(updateCheckTimer);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

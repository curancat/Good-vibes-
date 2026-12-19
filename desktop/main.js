const { app, BrowserWindow, shell } = require('electron');
const SITE = 'https://curancat.github.io/Good-vibes-/';
function internal(url) {
  try { const u = new URL(url); return u.origin === 'https://curancat.github.io' && u.pathname.startsWith('/Good-vibes-/'); } catch { return false; }
}
app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 1200, height: 800, minWidth: 360, minHeight: 600, title: 'Good Vibes', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.on('will-navigate', (event, url) => { if (!internal(url)) { event.preventDefault(); if (url.startsWith('https://')) void shell.openExternal(url); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  void win.loadURL(SITE);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) app.relaunch(); });
});
app.on('window-all-closed', () => app.quit());

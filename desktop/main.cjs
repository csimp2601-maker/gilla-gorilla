// The PC app: the same game in its own window, read from files inside the app.
const { app, BrowserWindow, protocol, shell, Menu } = require('electron'), path = require('node:path'), fs = require('node:fs/promises');
const ROOT = path.join(__dirname, 'game'), HOME = 'game://play/', SITE = 'https://csimp2601-maker.github.io/gilla-gorilla/';
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', bin: 'application/octet-stream', webmanifest: 'application/manifest+json' };
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

app.whenReady().then(() => {
  protocol.handle('game', async (req) => {
    const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname).replace(/\/$/, '/index.html')));
    if (!file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
    try { return new Response(await fs.readFile(file), { headers: { 'content-type': TYPE[path.extname(file).slice(1)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); }
  });
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1280, height: 760, minWidth: 640, minHeight: 420, backgroundColor: '#070a1c', title: 'Gilla Gorilla', webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
  const outside = (url) => { if (url.startsWith(HOME)) shell.openExternal(SITE + url.slice(HOME.length)); else if (url.startsWith('https://')) shell.openExternal(url); };
  win.webContents.on('will-navigate', (e, url) => { if (url.split('#')[0] !== HOME) { e.preventDefault(); outside(url); } }); // links open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  win.loadURL(HOME);
});
app.on('window-all-closed', () => app.quit());

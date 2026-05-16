const { app, BrowserWindow, ipcMain, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

let DATA_DIR;
let DATA_FILE;

function initPaths() {
  DATA_DIR = path.join(app.getPath('appData'), 'pomodoro-timer');
  DATA_FILE = path.join(DATA_DIR, 'data.json');
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadData() {
  ensureDataDir();
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('Failed to load data:', e);
  }
  return { tasks: [], settings: { workDuration: 25, shortBreakDuration: 5, longBreakDuration: 15, longBreakInterval: 4 } };
}

function saveData(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to save data:', e);
    return false;
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 800,
    height: 550,
    resizable: true,
    title: '番茄钟 + 日程',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  initPaths();

  ipcMain.handle('load-data', () => loadData());
  ipcMain.handle('save-data', (_event, data) => saveData(data));
  ipcMain.handle('show-notification', (_event, title, body) => {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  });

  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});

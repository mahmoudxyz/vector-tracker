// Electron main process. Owns the data file on disk and brokers file I/O.
// The renderer never touches the filesystem directly; it goes through the
// small, audited IPC surface in preload.cjs.
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require("electron");
const fs = require("fs");
const path = require("path");

// Local, single-user tool that loads only local content and the user's own
// YAML — the Chromium sandbox helper is frequently misconfigured on Linux
// dev boxes (needs a root-owned setuid binary). Disable it rather than force
// a sudo chmod step. See README for the hardened alternative.
app.commandLine.appendSwitch("no-sandbox");

// Single instance: opening a second YAML re-points the running window at it
// instead of spawning a rival window fighting over the same file.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

const CONFIG = () => path.join(app.getPath("userData"), "config.json");

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG(), "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG(), JSON.stringify(cfg, null, 2));
  } catch {
    /* config is best-effort */
  }
}

/** The data file we read/write. Config override wins; otherwise a sensible
 *  default: the repo's own labs.yaml in dev, a per-user file when packaged. */
function dataPath() {
  const cfg = readConfig();
  if (cfg.dataPath) return cfg.dataPath;
  if (!app.isPackaged) {
    return path.join(app.getAppPath(), "src", "data", "labs.yaml");
  }
  return path.join(app.getPath("userData"), "labs.yaml");
}

/** Persist a chosen data file as the active project. */
function setDataFile(p) {
  const cfg = readConfig();
  cfg.dataPath = path.resolve(p);
  writeConfig(cfg);
}

/** First existing *.yaml/*.yml path in an argv, if any (opened from the OS). */
function fileArgFrom(argv) {
  return (
    (argv || [])
      .slice(1)
      .find((a) => a && /\.ya?ml$/i.test(a) && fs.existsSync(a)) || null
  );
}

/** Point the app at `p` and tell the renderer to reload from it. */
function openProject(p) {
  setDataFile(p);
  if (win) {
    win.webContents.send("menu:reload");
    if (win.isMinimized()) win.restore();
    win.focus();
  }
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 720,
    minHeight: 560,
    backgroundColor: "#e6ebe8",
    title: "Vector",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl && !app.isPackaged) {
    win.loadURL(devUrl);
  } else {
    win.loadFile(path.join(app.getAppPath(), "dist", "index.html"));
  }

  // Open external links in the system browser, never in-app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (url !== win.webContents.getURL()) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
}

/* ── IPC: the whole filesystem contract ──────────────────────── */

ipcMain.handle("data:load", () => {
  const p = dataPath();
  let text = null;
  try {
    text = fs.readFileSync(p, "utf8");
  } catch {
    text = null; // file not created yet — renderer seeds it
  }
  return { text, path: p };
});

ipcMain.handle("data:save", (_e, text) => {
  const p = dataPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text, "utf8");
  return { path: p };
});

ipcMain.handle("data:choose", async () => {
  const res = await dialog.showOpenDialog(win, {
    title: "Choose your labs.yaml data file",
    defaultPath: dataPath(),
    properties: ["openFile"],
    filters: [{ name: "YAML", extensions: ["yaml", "yml"] }],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const p = res.filePaths[0];
  const cfg = readConfig();
  cfg.dataPath = p;
  writeConfig(cfg);
  let text = null;
  try {
    text = fs.readFileSync(p, "utf8");
  } catch {
    text = null;
  }
  return { text, path: p };
});

ipcMain.handle("data:reveal", () => {
  shell.showItemInFolder(dataPath());
});

ipcMain.handle("data:path", () => dataPath());

// Create a brand-new empty project file and switch to it.
ipcMain.handle("data:new", async () => {
  const res = await dialog.showSaveDialog(win, {
    title: "New Vector project",
    defaultPath: path.join(app.getPath("documents") || app.getPath("home"), "applications.yaml"),
    filters: [{ name: "YAML", extensions: ["yaml", "yml"] }],
  });
  if (res.canceled || !res.filePath) return null;
  const p = res.filePath;
  const seed =
    "# Vector project — a single YAML file you own and git-sync.\n" +
    "# Add entries in the app (Add tab / ⌘N) or by hand. Schema: see the app.\n\n" +
    "institutions:\n";
  fs.writeFileSync(p, seed, "utf8");
  setDataFile(p);
  return { text: seed, path: p };
});

// A second launch (e.g. opening another .yaml from the file manager) hands its
// argv to us; open that file in the existing window.
app.on("second-instance", (_e, argv) => {
  const f = fileArgFrom(argv);
  if (f) openProject(f);
  else if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});

// macOS: double-clicking a .yaml associated with the app.
app.on("open-file", (e, p) => {
  e.preventDefault();
  if (app.isReady() && win) openProject(p);
  else setDataFile(p); // opened before the window exists — load it on boot
});

app.whenReady().then(() => {
  // Opened with a file path? Make it the active project before the window loads.
  const f = fileArgFrom(process.argv);
  if (f) setDataFile(f);

  // No native menu — the app owns its own File / View / Tools bar in-window.
  // A tiny invisible menu on macOS keeps the standard Cmd+C/V/Q shortcuts alive.
  if (process.platform === "darwin") {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }])
    );
  } else {
    Menu.setApplicationMenu(null);
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

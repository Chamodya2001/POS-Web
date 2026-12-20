const { app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

let backendProc = null;

function startBackend() {
  const exeName = "pos-api.exe"; // dist\pos-api ඇතුළේ run.exe නම් ඒකට මාරු කරන්න
  const exePath = app.isPackaged
    ? path.join(process.resourcesPath, "pos-api", exeName)
    : path.join(__dirname, "..", "..", "POS-Api", "dist", "pos-api", exeName);

  if (!fs.existsSync(exePath)) {
    console.error("Backend executable not found:", exePath);
    return;
  }

  backendProc = spawn(exePath, [], {
    cwd: path.dirname(exePath),
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      FLASK_RUN_HOST: "127.0.0.1",
      FLASK_RUN_PORT: "5005",
    },
  });

  backendProc.on("exit", () => {
    backendProc = null;
  });
}

function stopBackend() {
  if (!backendProc) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(backendProc.pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore",
    });
  } else {
    backendProc.kill();
  }
  backendProc = null;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.on("did-fail-load", (_event, code, description, url) => {
    console.error("Failed to load renderer:", code, description, url);
  });

  if (!app.isPackaged && process.env.VITE_DEV_SERVER) {
    win.loadURL("http://localhost:5173");
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(() => {
  startBackend();
  createWindow();
});

app.on("window-all-closed", () => {
  stopBackend();
  if (process.platform !== "darwin") app.quit();
});
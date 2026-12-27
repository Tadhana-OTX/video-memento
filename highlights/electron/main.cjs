const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const isDev = !app.isPackaged;
let mainWindow;

function safeSegment(value) {
  return String(value || "untitled")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9-_ ]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60) || "untitled";
}

async function ensureProjectStructure(projectPath) {
  const folders = [
    "01-ORIGINALS",
    "02-WORKING",
    "02-WORKING/thumbnails",
    "03-MUSIC",
    "04-BRANDING",
    "05-EDIT",
    "06-RENDERS",
    "07-DELIVERY"
  ];
  for (const folder of folders) {
    await fs.mkdir(path.join(projectPath, folder), { recursive: true });
  }
}

async function readProject(projectPath) {
  const projectFile = path.join(projectPath, "project.json");
  const raw = await fs.readFile(projectFile, "utf8");
  return JSON.parse(raw);
}

async function writeProject(projectPath, project) {
  const projectFile = path.join(projectPath, "project.json");
  const tempFile = projectFile + ".tmp";
  await fs.writeFile(tempFile, JSON.stringify(project, null, 2), "utf8");
  await fs.rename(tempFile, projectFile);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#171918",
    title: "Video Memento Highlights",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (isDev) {
    mainWindow.loadURL("http://127.0.0.1:5173");
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  ipcMain.handle("app:version", () => app.getVersion());

  ipcMain.handle("projects:choose-root", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Choose your Video Memento workspace",
      properties: ["openDirectory", "createDirectory"]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle("projects:list", async (_event, rootPath) => {
    if (!rootPath) return [];
    await fs.mkdir(rootPath, { recursive: true });
    const entries = await fs.readdir(rootPath, { withFileTypes: true });
    const projects = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const project = await readProject(path.join(rootPath, entry.name));
        projects.push({ ...project, projectPath: path.join(rootPath, entry.name) });
      } catch { /* Ignore folders that are not valid Highlights projects. */ }
    }
    return projects.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  });

  ipcMain.handle("projects:create", async (_event, rootPath, details) => {
    if (!rootPath) throw new Error("Choose a workspace folder first.");
    const date = details.date || new Date().toISOString().slice(0, 10);
    const eventId = details.eventId || "OTX-" + date.replaceAll("-", "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    const folderName = safeSegment(eventId + "-" + details.eventName);
    const projectPath = path.join(rootPath, folderName);
    await fs.mkdir(projectPath, { recursive: true });
    await ensureProjectStructure(projectPath);
    const project = {
      schemaVersion: 1,
      id: eventId,
      eventName: details.eventName,
      clientName: details.clientName || "",
      eventDate: date,
      eventType: details.eventType || "celebration",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sourceRoot: path.join(projectPath, "01-ORIGINALS"),
      media: [],
      sequence: [],
      branding: { title: details.eventName, subtitle: "", logoPath: "" },
      music: { path: "", title: "", licenseNotes: "", volume: 0.16 },
      export: { width: 1920, height: 1080, fps: 30, format: "mp4", preset: "1080p" }
    };
    await writeProject(projectPath, project);
    return { ...project, projectPath };
  });

  ipcMain.handle("media:import", async (_event, projectPath) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Import guest recordings",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Video recordings", extensions: ["webm", "mp4", "mov", "m4v", "mkv"] }]
    });
    if (result.canceled || !result.filePaths.length) return null;

    const project = await readProject(projectPath);
    const originalsPath = path.join(projectPath, "01-ORIGINALS");
    const imported = [];
    for (const sourcePath of result.filePaths) {
      const originalName = path.basename(sourcePath);
      const destination = path.join(originalsPath, originalName);
      let finalPath = destination;
      try {
        await fs.access(destination);
        const ext = path.extname(originalName);
        const base = path.basename(originalName, ext);
        finalPath = path.join(originalsPath, base + "-" + Date.now() + ext);
      } catch { /* Destination does not exist. */ }

      await fs.copyFile(sourcePath, finalPath);
      const stat = await fs.stat(finalPath);
      const item = {
        id: "clip-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
        filename: path.basename(finalPath),
        originalFilename: originalName,
        path: finalPath,
        guestName: path.basename(originalName, path.extname(originalName)).replace(/[_-]+/g, " "),
        prompt: "",
        duration: null,
        size: stat.size,
        status: "unreviewed",
        include: true,
        trimStart: 0,
        trimEnd: null,
        notes: ""
      };
      project.media.push(item);
      imported.push(item);
    }
    project.updatedAt = new Date().toISOString();
    await writeProject(projectPath, project);
    return { project, imported };
  });

  ipcMain.handle("project:save", async (_event, projectPath, project) => {
    project.updatedAt = new Date().toISOString();
    await writeProject(projectPath, project);
    return project;
  });

  ipcMain.handle("media:select-csv", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Select guest index CSV",
      properties: ["openFile"],
      filters: [{ name: "CSV files", extensions: ["csv"] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return fs.readFile(result.filePaths[0], "utf8");
  });

  ipcMain.handle("project:open-folder", async (_event, projectPath) => {
    await shell.openPath(projectPath);
    return true;
  });

  ipcMain.handle("media:read-url", (_event, filePath) => pathToFileURL(filePath).href);

  ipcMain.handle("music:choose", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Choose licensed background music",
      properties: ["openFile"],
      filters: [{ name: "Audio files", extensions: ["mp3", "wav", "m4a", "aac", "flac"] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const stat = await fs.stat(result.filePaths[0]);
    return { path: result.filePaths[0], name: path.basename(result.filePaths[0]), size: stat.size };
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

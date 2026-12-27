const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("highlights", {
  version: () => ipcRenderer.invoke("app:version"),
  chooseWorkspace: () => ipcRenderer.invoke("projects:choose-root"),
  listProjects: (rootPath) => ipcRenderer.invoke("projects:list", rootPath),
  createProject: (rootPath, details) => ipcRenderer.invoke("projects:create", rootPath, details),
  importMedia: (projectPath) => ipcRenderer.invoke("media:import", projectPath),
  saveProject: (projectPath, project) => ipcRenderer.invoke("project:save", projectPath, project),
  selectGuestCsv: () => ipcRenderer.invoke("media:select-csv"),
  openProjectFolder: (projectPath) => ipcRenderer.invoke("project:open-folder", projectPath),
  mediaUrl: (filePath) => ipcRenderer.invoke("media:read-url", filePath),
  chooseMusic: () => ipcRenderer.invoke("music:choose")
});

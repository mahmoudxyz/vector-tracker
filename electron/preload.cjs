// The only bridge between the web renderer and the OS. Everything the app
// can do to the filesystem is enumerated here — nothing else is exposed.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("phdAPI", {
  load: () => ipcRenderer.invoke("data:load"),
  save: (text) => ipcRenderer.invoke("data:save", text),
  choose: () => ipcRenderer.invoke("data:choose"),
  newProject: () => ipcRenderer.invoke("data:new"),
  reveal: () => ipcRenderer.invoke("data:reveal"),
  getPath: () => ipcRenderer.invoke("data:path"),
  // Menu-driven actions the renderer needs to react to.
  onMenu: (event, handler) => {
    const channel = `menu:${event}`;
    const listener = () => handler();
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});

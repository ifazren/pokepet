// The only bridge from the page to the window process: drag by hand (macOS drops right-clicks on a
// native drag region, so the window can't use one) and ask for the right-click menu.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pet', {
  dragStart: () => ipcRenderer.send('drag-start'),
  dragMove: () => ipcRenderer.send('drag-move'),
  menu: () => ipcRenderer.send('menu'),
})

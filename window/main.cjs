// The pet's desktop window: a small always-on-top desk-pet window, showing the pet of the chat
// you have open. Every chat's mod writes its scene to DIR when the app draws that chat
// (<session>.scene.json) and stamps when it last drew (<session>.seen); this window shows the chat
// that drew most recently. Left-drag moves it; right-click opens the menu; the menu-bar Poké Ball too.
// A menu pick for the chat on show is written to DIR/request.json, which that chat's mod applies.
const { app, BrowserWindow, Tray, Menu, nativeImage, screen, ipcMain } = require('electron')
const fs = require('fs')
const path = require('path')

const DIR = '/tmp/pokepet'
const W = 240
const SIZES = { Small: 0.75, Normal: 1, Large: 1.4 }

// Electron's own lock lets two windows through when several chats start one in the same instant;
// making a folder is atomic, so only one window gets DIR/window.lock (a dead window's is taken over).
function claim() {
  const lock = path.join(DIR, 'window.lock')
  const pidFile = path.join(lock, 'pid')
  fs.mkdirSync(DIR, { recursive: true })
  for (let i = 0; i < 2; i++) {
    try {
      fs.mkdirSync(lock)
      fs.writeFileSync(pidFile, String(process.pid))
      app.on('will-quit', () => fs.rmSync(lock, { recursive: true, force: true }))
      return true
    } catch {}
    let pid = NaN
    try {
      pid = Number(fs.readFileSync(pidFile, 'utf8'))
    } catch {}
    // no pid yet: another window is starting this instant, unless the lock is old and empty
    if (Number.isNaN(pid) && Date.now() - fs.statSync(lock).mtimeMs < 10_000) return false
    try {
      if (pid) process.kill(pid, 0)
      if (pid) return false // that window is alive
    } catch {}
    fs.rmSync(lock, { recursive: true, force: true })
  }
  return false
}
if (!app.requestSingleInstanceLock() || !claim()) app.exit(0)
app.dock?.hide()

const prefsFile = () => path.join(app.getPath('userData'), 'window.json')
let prefs = {}
try {
  prefs = JSON.parse(fs.readFileSync(prefsFile(), 'utf8'))
} catch {}
const savePrefs = () => fs.writeFileSync(prefsFile(), JSON.stringify(prefs))
const scale = () => prefs.scale ?? 1

const readJson = f => {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
  } catch {
    return null
  }
}

// The chat that drew its pet most recently, and its scene.
function newest() {
  let best = null
  for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) {
    if (!f.endsWith('.seen')) continue
    const at = Number(fs.readFileSync(path.join(DIR, f), 'utf8')) || 0
    if (!best || at > best.at) best = { id: f.slice(0, -5), at }
  }
  if (!best) return null
  const scene = readJson(`${best.id}.scene.json`)
  if (!scene) return null
  return { id: best.id, mtime: fs.statSync(path.join(DIR, `${best.id}.scene.json`)).mtimeMs, scene }
}

app.whenReady().then(() => {
  const area = screen.getPrimaryDisplay().workArea
  const win = new BrowserWindow({
    width: W,
    height: 170,
    x: prefs.x ?? area.x + area.width - W - 24,
    y: prefs.y ?? area.y + area.height - 200,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: prefs.onTop ?? true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  })
  const pinTop = on => {
    win.setAlwaysOnTop(on, 'floating')
    win.setVisibleOnAllWorkspaces(on, { visibleOnFullScreen: on })
  }
  pinTop(prefs.onTop ?? true)
  win.loadFile(path.join(__dirname, 'index.html'))
  win.webContents.on('did-finish-load', () => {
    win.showInactive()
    tick(true)
  })

  // drag by hand: where the cursor and the window were when the button went down
  let grab = null
  ipcMain.on('drag-start', () => {
    const c = screen.getCursorScreenPoint()
    const [x, y] = win.getPosition()
    grab = { cx: c.x, cy: c.y, x, y }
  })
  ipcMain.on('drag-move', () => {
    if (!grab) return
    const c = screen.getCursorScreenPoint()
    const x = grab.x + c.x - grab.cx
    const y = grab.y + c.y - grab.cy
    win.setPosition(x, y)
    prefs.x = x
    prefs.y = y
    savePrefs()
  })

  // a pick in the menu, for the chat on show: its mod applies it as if typed after /pokepet
  let shownId = null
  const request = want => {
    if (!shownId) return
    const req = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, session: shownId, want, at: Date.now() }
    fs.writeFileSync(path.join(DIR, 'request.json'), JSON.stringify(req))
  }

  function buildMenu() {
    const cat = readJson('catalog.json') ?? { starters: [], backdrops: [], rares: [] }
    const meta = newest()?.scene.meta ?? {}
    const radio = (label, checked, click) => ({ label, type: 'radio', checked: !!checked, click })
    return Menu.buildFromTemplate([
      { label: meta.name ? `${meta.name} — this chat` : 'No chat on show yet', enabled: false },
      { type: 'separator' },
      {
        label: 'Pokémon',
        submenu: [
          // one submenu per generation, its Pokémon in the catalog's order
          ...[...new Set(cat.starters.map(s => s.gen))].sort((a, b) => a - b).map(gen => {
            const inGen = cat.starters.filter(s => s.gen === gen)
            const holds = meta.savedStarter !== 'random' && inGen.some(s => s.id === meta.starter)
            return {
              label: `Gen ${gen}${holds ? '  ●' : ''}`,
              submenu: inGen.map(s => radio(s.label, meta.savedStarter !== 'random' && meta.starter === s.id, () => request(s.id))),
            }
          }),
          { type: 'separator' },
          radio('Random each new chat', meta.savedStarter === 'random', () => request('random-pokemon')),
        ],
      },
      {
        label: 'Background',
        submenu: [
          ...cat.backdrops.map(b => radio(b === 'none' ? 'None' : b[0].toUpperCase() + b.slice(1), meta.savedBg !== 'random' && meta.bg === b, () => request(b))),
          { type: 'separator' },
          radio('Random each new chat', meta.savedBg === 'random', () => request('random')),
        ],
      },
      {
        label: 'Rare visitor',
        submenu: [
          ...cat.rares.map(r => radio(r[0].toUpperCase() + r.slice(1), meta.rare === r, () => request(`summon ${r}`))),
          { type: 'separator' },
          { label: 'Send it away', enabled: !!meta.rare, click: () => request('summon off') },
        ],
      },
      { type: 'separator' },
      {
        label: 'Settings',
        submenu: [
          {
            label: 'Always on top',
            type: 'checkbox',
            checked: prefs.onTop ?? true,
            click: m => {
              prefs.onTop = m.checked
              savePrefs()
              pinTop(m.checked)
            },
          },
          {
            label: 'Size',
            submenu: Object.entries(SIZES).map(([label, s]) =>
              radio(label, scale() === s, () => {
                prefs.scale = s
                savePrefs()
                tick(true)
              }),
            ),
          },
          {
            label: 'Open with new chats',
            type: 'checkbox',
            checked: meta.window !== 'off',
            click: m => request(m.checked ? 'window on' : 'window off'),
          },
        ],
      },
      { type: 'separator' },
      { label: 'Stick to Claude side panel', enabled: !!shownId, click: () => request('dock') },
      { label: 'Hide (the menu-bar Poké Ball brings it back)', click: () => win.hide() },
      { label: 'Quit pet window', click: () => app.quit() },
    ])
  }
  ipcMain.on('menu', () => buildMenu().popup({ window: win }))

  // a full-colour Poké Ball (not a "Template" image, so macOS keeps its colours)
  const tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'trayIcon.png')))
  tray.setToolTip('Pokémon pet')
  tray.on('click', () => (win.isVisible() ? win.hide() : win.showInactive()))
  tray.on('right-click', () => tray.popUpContextMenu(buildMenu()))

  let shown = ''
  let hiddenByDock = false
  function tick(force = false) {
    const n = newest()
    if (!n) return
    // while the pet sits in the Claude app's side panel, this window steps aside
    const docked = n.scene.meta?.dock === 'on'
    if (docked && win.isVisible()) {
      win.hide()
      hiddenByDock = true
    } else if (!docked && hiddenByDock) {
      win.showInactive()
      hiddenByDock = false
    }
    const key = `${n.id}:${n.mtime}:${scale()}`
    if (!force && key === shown) return
    shown = key
    shownId = n.id
    const { H, layers } = n.scene
    const [x, y] = win.getPosition()
    win.setBounds({ x, y, width: Math.round(W * scale()), height: Math.round(H * scale()) })
    win.webContents.executeJavaScript(`show(${JSON.stringify({ H, layers, scale: scale() })})`).catch(() => {})
  }
  setInterval(tick, 400)
})

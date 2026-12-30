import {
  bind,
  bindings,
  defaultKeys,
  getDevice,
  adjustDevice,
  type Device,
  scopeDefaults,
  type Binding,
} from './core/bindings'
import { calibrate } from './ui/calibrate'
import { editorMarkup, editLayout } from './ui/touch'
import { Toy, connectToy, message, safeInsets, isPhoneMock } from './platform/toy'
import { leaderboard, rankRows, syncScreen } from './ui/platform'
import { commandCenter, depot, abilityPicker, summary } from './ui/career'
import { applyRating, settle, rollover, claimDaily, upgrade, sell, chapters } from './core/career'
import { buy } from './core/operations'
import { Connection, endpoint, RemoteMatch, savedSeat } from './platform/network'
import { type ClientMessage, type Lobby, type RoomMode, type Selection } from './core/protocol'
import { roomOptions, lobby, linking } from './ui/online'
import './ui/style.css'
import './ui/front.css'
import { View } from './art/view'
import { Arena, defaults, modes, tick, type Mode, type Options } from './core/arena'
import { primary, secondaries } from './core/gear'
import { openProgress, award, unlock, storageKey, type Profile } from './core/profile'
import { Input } from './ui/controls'
import { Hud } from './ui/hud'
import {
  guide,
  home,
  locker,
  pause,
  records,
  result,
  settings,
  setup,
  type ArmTab,
  type SettingTab,
} from './ui/screens'
import { loadFace } from './ui/identity'
import { Sound } from './platform/sound'
import { FlightSchool } from './core/academy'
import { idle, type Controls } from './core/physics'

performance.mark('windport-script')
loadFace()
if (isPhoneMock(location.pathname, location.search)) document.documentElement.classList.add('phone-mock')
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const root = document.querySelector<HTMLElement>('#interface')!
const toast = document.querySelector<HTMLElement>('#toast')!
let editor: ReturnType<typeof editLayout> | undefined
let waiting: Binding | null = null
const progress = openProgress()
const profile = progress.profile
const prefs = profile.prefs
const device = getDevice(prefs.input)
const sound = new Sound(prefs)
const view = new View(canvas)
performance.mark('windport-world')
const choice = defaults()
const pad = new Input(
  canvas,
  prefs,
  device,
  () => hud?.toggleMap(),
  () => togglePause(),
  () => {
    prefs.third = !prefs.third
    savePreference('third')
  },
)
let stage: 'home' | 'menu' | 'match' | 'pause' | 'result' = 'home'
let tab: ArmTab = 'primary',
  sample = 0
let active: Arena | RemoteMatch | null = null
let school: FlightSchool | undefined
let hud: Hud | null = null
let id = 0,
  accumulator = 0,
  last = performance.now()
let toastHandle = 0,
  needsHelp = false
const commands = new Map<number, Controls>()
const look = () => ({ ...prefs, pattern: profile.pattern, optic: profile.optic })
let socket: Connection | null = null
let lobbyState: Lobby | null = null
let reconnecting = false
let selectedRoom: Selection = { map: 0, mode: 'duel' }
function terminate() {
  socket?.leave()
  socket = null
  lobbyState = null
  reconnecting = false
  document.querySelector('.net-state')?.remove()
}
let withFriends = false
function roomForm(friends = false) {
  withFriends = friends
  terminate()
  school = undefined
  active = null
  hud = null
  pad.suspend()
  view.lobby(profile.skin, profile.weapon, profile.pattern, profile.optic)
  const url = endpoint()
  menu(roomOptions(selectedRoom, !!url, friends))
  if (!url)
    root
      .querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>(
        '.connect button, .connect input, .connect select',
      )
      .forEach((el) => (el.disabled = true))
}
function reportNetwork(message: string) {
  let info = document.querySelector<HTMLElement>('.net-state')
  if (!message) {
    info?.remove()
    return
  }
  if (!info) {
    info = document.createElement('div')
    info.className = 'net-state'
    root.parentElement!.append(info)
  }
  info.textContent = message
}
function connect(intent: ClientMessage) {
  const url = endpoint()
  if (!url) {
    roomForm()
    return
  }
  terminate()
  const conn = new Connection(url, {
    waiting(message) {
      if (active instanceof RemoteMatch) {
        reconnecting = true
        reportNetwork(message)
        pad.clear()
      } else menu(linking(message))
    },
    lobby(snapshot, playerId) {
      lobbyState = snapshot
      menu(lobby(snapshot, playerId))
    },
    notice: notify,
    failed(why) {
      roomForm()
      notify(why)
    },
    frame(packet, playerId) {
      if (socket !== conn) return
      id = playerId
      if (!(active instanceof RemoteMatch)) {
        const match = new RemoteMatch(packet, conn)
        active = match
        needsHelp = false
        view.enter(match.state)
        play(true)
      } else {
        const prev = active.state
        active.receive(packet)
        const state = active.state
        if (
          reconnecting ||
          prev.round !== state.round ||
          (prev.phase !== 'active' && state.phase === 'active') ||
          (prev.actors[id].hp <= 0 && state.actors[id].hp > 0)
        )
          pad.sync(state.actors[id])
      }
      if (reconnecting) {
        notify('已恢复到原对局')
        reconnecting = false
      }
      reportNetwork(
        active.blocked ? '对手掉线 · 等待重连' : packet.offline.length ? '队员掉线 · 等待重连' : '',
      )
      if (packet.state.phase === 'over') finish()
    },
  })
  socket = conn
  conn.open(intent)
}
function openRoom(mode: 'find' | 'create' | 'join' | 'rank' | 'full') {
  const field = root.querySelector<HTMLInputElement>('#room-code')
  const kit = {
    weapon: profile.weapon,
    sidearm: profile.sidearm,
    skin: profile.skin,
    skill: profile.career.skill,
    rating: profile.career.elo,
  }
  if (mode === 'join') {
    const code = field?.value.trim() ?? ''
    if (!/^\d{6}$/.test(code)) {
      notify('请输入六位数字房间码')
      field?.focus()
      return
    }
    connect({ kind: 'join', code, kit })
  } else {
    selectedRoom = {
      mode: root.querySelector<HTMLSelectElement>('#room-mode')!.value as RoomMode,
      map: Number(root.querySelector<HTMLSelectElement>('#room-map')!.value),
      difficulty: Number(root.querySelector<HTMLSelectElement>('#room-difficulty')?.value ?? 1),
    }
    connect({
      kind: mode === 'create' ? 'create' : 'find',
      game: { ...selectedRoom, ranked: mode === 'rank', full: mode === 'full' },
      kit,
    })
  }
}

let sourceScreen = 'settings'
const toy = new Toy({
  profile: () => profile,
  base: progress.base,
  current: progress.current,
  generation: progress.generation,
  exclusive: progress.exclusive,
  recordBase: progress.recordBase,
  adopt(remote) {
    if (active || socket || (stage === 'menu' && !document.getElementById('platform-panel'))) return false
    if (!progress.adopt(remote)) return false
    sound.set()
    if (stage === 'home') backHome()
    return true
  },
  viewport(state) {
    document.documentElement.classList.remove('phone-mock')
    const insets = safeInsets(state)
    for (const [side, value] of Object.entries(insets))
      document.documentElement.style.setProperty('--' + side, value + 'px')
    const node = document.getElementById('app')!
    const { width, height } = state.viewport
    if (width > 0 && height > 0) {
      node.style.width = 'min(100%, ' + width + 'px)'
      node.style.height = 'min(100%, ' + height + 'px)'
    }
    resize()
  },
  changed() {
    if (document.getElementById('platform-panel')) openPlatform()
    if (toy.conflict && stage === 'home') notify('云端存档待选择 · 请打开设置')
    if (stage === 'home') void toy.resume()
  },
})
function openPlatform() {
  menu(syncScreen(profile, toy, !active, sourceScreen))
}
async function openBoard(board: number, refresh = false) {
  menu(leaderboard(profile, toy, board))
  if (!toy.leaderboard) return
  const rows = document.getElementById('board-rows')!
  try {
    const result = await toy.query(board, refresh)
    if (rows.isConnected) rows.innerHTML = rankRows(board, result)
  } catch (e) {
    if (rows.isConnected) rows.textContent = message(e)
  }
}
async function postRecord(board: number) {
  const trigger = root.querySelector<HTMLButtonElement>('[data-act^="uploadscore-"]')
  if (!trigger || trigger.disabled) return
  trigger.disabled = true
  try {
    await toy.submit(board)
    if (trigger.isConnected) {
      trigger.textContent = '已上榜'
      notify('成绩已记录 · 榜单稍后刷新')
    }
  } catch (e) {
    notify(message(e))
    trigger.disabled = false
  }
}
async function syncNow() {
  if (!toy.storage) return
  await toy.sync()
  notify(toy.cloud)
}
async function fullscreen() {
  if (toy.modeSwitch) return layout('landscape')
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('这个页面不支持全屏')
  }
}
async function layout(orientation: string) {
  if (orientation !== 'landscape' && orientation !== 'portrait' && orientation !== 'auto') return
  try {
    const confirmed = await toy.request({ orientation, immersive: orientation !== 'auto' })
    notify(confirmed ? '容器已更新' : '已请求切换，等待容器确认')
  } catch (e) {
    notify(message(e))
  }
}

function notify(msg: string) {
  toast.textContent = msg
  toast.classList.add('live')
  clearTimeout(toastHandle)
  toastHandle = window.setTimeout(() => toast.classList.remove('live'), 2000)
}
async function save(change: (p: Profile) => boolean | void) {
  const state = await progress.edit(change)
  if (state === 'skipped') return
  if (state === 'memory') notify('本次进度暂存于当前页面')
  if (progress.current()) toy.changed()
}
function savePreference<K extends keyof Profile['prefs']>(key: K) {
  const value = prefs[key]
  void save((p) => {
    p.prefs[key] = value
  })
}
function menuEdit(change: () => boolean | void) {
  const screen = root.firstElementChild
  void save(() => (screen === root.firstElementChild ? change() : false))
}
function menu(markup: string) {
  stage = 'menu'
  root.innerHTML = markup
}
function backHome() {
  terminate()
  school = undefined
  active = null
  hud = null
  id = 0
  stage = 'home'
  origin = 'home'
  progress.refresh()
  sound.menu(true)
  pad.suspend()
  view.lobby(profile.skin, profile.weapon, profile.pattern, profile.optic)
  root.innerHTML = home(profile, choice)
  view.frameLobby()
  void toy.resume()
  if (toy.conflict) notify('云端存档待选择 · 请打开设置')
}
// The mode card opens this before a match. Every choice repaints it in place.
function setupScreen() {
  const again = !!root.querySelector('.setup')
  const scroll = root.querySelector('.brief-card')?.scrollTop ?? 0
  origin = 'setup'
  menu(setup(choice, profile))
  if (again) root.firstElementChild!.classList.add('settled')
  root.querySelector('.brief-card')!.scrollTop = scroll
}
let origin: 'home' | 'setup' = 'home'
function equipScreen() {
  const prevScroll = root.querySelector('.locker .content')?.scrollTop ?? 0
  const skin = tab === 'skin' ? sample : profile.skin
  const pattern = tab === 'paint' ? sample : profile.pattern
  const gun = tab === 'secondary' ? profile.sidearm : profile.weapon
  view.lobby(skin, gun, pattern, profile.optic, tab === 'skin' ? 'gear' : 'armory')
  const again = !!root.querySelector('.locker')
  menu(locker(profile, tab, sample))
  if (again) root.firstElementChild!.classList.add('settled')
  view.frameLobby()
  root.querySelector('.locker .content')!.scrollTop = prevScroll
}
function start(opts: Options = choice) {
  const o = {
    ...opts,
    weapon: profile.weapon,
    sidearm: profile.sidearm,
    skin: profile.skin,
    skill: profile.career.skill,
    upgrades: [...profile.career.upgrades],
    seed: opts.daily ?? Math.floor(Math.random() * 1e8),
  }
  const g = new Arena(o)
  active = g
  id = 0
  school = o.mode === 'range' && o.guided ? new FlightSchool(g.state.actors[0]) : undefined
  needsHelp = !profile.intro || o.mode === 'range'
  if (!profile.intro)
    void save((p) => {
      p.intro = true
    })
  view.enter(g.state)
  play(true)
}
function play(reset = false) {
  if (!active) return
  const s = active.state
  if (reset) pad.sync(s.actors[id])
  sound.menu(false)
  pad.enabled = true
  hud = new Hud(root, s, prefs, pad.touch, device, school)
  last = performance.now()
  accumulator = 0
  stage = 'match'
}
function togglePause() {
  if (!active) return
  if (stage === 'match') {
    pad.suspend()
    stage = 'pause'
    if (active instanceof RemoteMatch) active.neutral()
    root.innerHTML = pause(active.state, prefs, active instanceof RemoteMatch)
  } else if (stage === 'pause') {
    if (active instanceof RemoteMatch) active.drain()
    play()
  }
}
function finish() {
  if (!active || stage === 'result') return
  const s = active.state
  stage = 'result'
  pad.suspend()
  const online = active instanceof RemoteMatch
  const player = id
  let extra = summary(s)
  if (school)
    extra += school.complete ? '<p>教学完成 · 五项全部过关</p>' : '<p>教学 ' + school.count + ' / 5</p>'
  sound.menu(true)
  if (online) terminate()
  root.replaceChildren()
  void save((p) => {
    const reward =
      s.forfeit && !s.actors.some((a) => a.dealt > 0) ? { points: 0, credits: 0, xp: 0 } : award(p, s, player)
    if (reward.points > 0 || !s.forfeit) {
      const gain = settle(p, s, player, reward.points, online)
      if (s.options.ranked)
        extra += '<p>竞技分 ' + p.career.elo + '（' + (gain.delta >= 0 ? '+' : '') + gain.delta + '）</p>'
    }
    root.innerHTML = result(s, player, reward.points, reward.credits, reward.xp, online, extra)
  })
}
let shownPrefs = { ...prefs }
let settingTab: SettingTab = 'video'
function settingsMenu() {
  shownPrefs = { ...prefs, input: device.input }
  menu(settings(shownPrefs, active ? 'paused' : 'home', active?.state.options.ranked === true, settingTab))
}
function changeSetting(key: string) {
  // Actions refer to the visible setting. A different tab may have changed
  // the stored value since the controls were painted.
  const next: Partial<Profile['prefs']> = {}
  const top = root.querySelector('.content')?.scrollTop ?? 0
  const repaint = () => {
    settingsMenu()
    root.querySelector('.content')!.scrollTop = top
  }
  if (key === 'input') {
    device.input = device.input === 'auto' ? 'touch' : device.input === 'touch' ? 'keys' : 'auto'
    saveDeviceField('input')
    return repaint()
  } else if (key === 'quality') {
    next.quality = shownPrefs.quality === 'auto' ? 'high' : shownPrefs.quality === 'high' ? 'low' : 'auto'
  } else if (key === 'reticle') {
    next.reticle = (shownPrefs.reticle + 1) % 4
  } else if (
    key === 'muted' ||
    key === 'music' ||
    key === 'shake' ||
    key === 'third' ||
    key === 'fps' ||
    key === 'assist' ||
    key === 'autoFire' ||
    key === 'invert'
  ) {
    next[key] = !shownPrefs[key]
  } else return
  menuEdit(() => {
    Object.assign(prefs, next)
    sound.set()
    repaint()
  })
}
function writeDevice(edit: (d: Device) => void) {
  void adjustDevice(edit, device).then((saved) => {
    if (!saved) notify('当前设备无法保存校准参数')
  })
}
function saveDeviceField<K extends 'input' | 'turn' | 'gamepad' | 'deadzone'>(key: K) {
  const value = device[key]
  writeDevice((d) => {
    d[key] = value
  })
}
function inputSettings(tab: number, scroll = 0) {
  menu(calibrate(device, prefs, tab, pad.controllerStatus, waiting))
  root.querySelector('.content')!.scrollTop = scroll
}
function action(raw: string) {
  waiting = null
  if (raw !== 'resetpad') editor = undefined
  const [act, arg] = raw.split('-'),
    n = Number(arg)
  switch (act) {
    case 'config':
      inputSettings(n)
      break
    case 'remap':
      if (!Object.hasOwn(bindings, arg)) break
      waiting = arg as Binding
      inputSettings(1, root.querySelector('.content')?.scrollTop)
      break
    case 'resetkeys':
      device.keys = defaultKeys()
      writeDevice((d) => {
        d.keys = defaultKeys()
      })
      inputSettings(1)
      break
    case 'resetzoom':
      device.zoom = [...scopeDefaults]
      writeDevice((d) => {
        d.zoom = [...scopeDefaults]
      })
      inputSettings(2)
      break
    case 'gamepad':
      device.gamepad = !device.gamepad
      saveDeviceField('gamepad')
      inputSettings(3)
      break
    case 'fingers':
      if (![2, 3, 4].includes(n)) break
      device.hands = n
      if (!pad.touch) {
        device.input = 'touch'
        writeDevice((d) => {
          d.hands = n
          d.input = 'touch'
        })
      } else
        writeDevice((d) => {
          d.hands = n
        })
      inputSettings(0)
      break
    case 'editpad':
      menu(editorMarkup(prefs, device))
      editor = editLayout(root.firstElementChild as HTMLElement, device, (layout, key) => {
        const points = device.layouts[layout]
        writeDevice((d) => {
          if (key) d.layouts[layout][key] = points[key]
          else d.layouts[layout] = points
        })
      })
      break
    case 'resetpad':
      editor?.reset()
      break
    case 'controlpad':
      if (!pad.touch) {
        device.input = 'touch'
        saveDeviceField('input')
      }
      inputSettings(0)
      break
    case 'platform':
      sourceScreen = root.querySelector('.record-buttons') ? 'records' : 'settings'
      openPlatform()
      break
    case 'sync':
      void syncNow()
      break
    case 'keep':
    case 'adopt':
      {
        const screen = root.firstElementChild
        const expected = toy.conflict
        const revision = profile.saved
        void save(() => {
          if (screen !== root.firstElementChild || expected !== toy.conflict) return false
          if (profile.saved !== revision) {
            openPlatform()
            notify('本机进度已更新，请重新选择')
            return false
          }
          if (!toy.choose(act === 'adopt')) {
            notify('请先回到大厅')
            return false
          }
          // Adopting writes the exact cloud revision. Only "keep" creates a new one.
          return act === 'keep'
        })
      }
      break
    case 'layout':
      void layout(arg)
      break
    case 'board':
    case 'refresh':
      void openBoard(n, act === 'refresh')
      break
    case 'uploadscore':
      void postRecord(n)
      break
    case 'command':
      rollover(profile.career)
      menu(commandCenter(profile))
      break
    case 'chapter': {
      const chapter = profile.career.chapter
      const scene = chapters[chapter]
      if (scene) start({ ...choice, mode: scene.mode, map: scene.map, chapter, difficulty: 0 })
      break
    }
    case 'daily': {
      rollover(profile.career)
      const daily = profile.career.day
      start({
        ...choice,
        mode: (['rush', 'pairs', 'zone'] as const)[daily % 3],
        map: Math.floor(daily / 3) % 3,
        daily,
        difficulty: 1,
      })
      break
    }
    case 'warehouse':
      menu(depot(profile))
      break
    case 'upgrade':
      {
        const level = profile.career.upgrades[n]
        menuEdit(() => {
          if (profile.career.upgrades[n] !== level) {
            menu(depot(profile))
            notify('装备等级已变化，请确认新价格')
            return false
          }
          const done = upgrade(profile, n)
          menu(depot(profile))
          notify(done ? '工坊升级完成' : '补给券不足')
          return done
        })
      }
      break
    case 'sell': {
      const count = profile.career.stash[n]
      menuEdit(() => {
        if (profile.career.stash[n] !== count) {
          menu(depot(profile))
          notify('库存已变化，请重新确认')
          return false
        }
        const total = sell(profile, n)
        menu(depot(profile))
        if (total) notify('售出物资 · +' + total + ' 券')
        return !!total
      })
      break
    }
    case 'claim':
      menuEdit(() => {
        const done = claimDaily(profile, n)
        menu(commandCenter(profile))
        notify(done ? '奖励已入账' : '委托状态已更新')
        return done
      })
      break
    case 'abilities':
      menu(abilityPicker(profile, device))
      break
    case 'skill':
      menuEdit(() => {
        profile.career.skill = n
        menu(abilityPicker(profile, device))
      })
      break
    case 'special':
      choice.mode = 'skills'
      choice.map %= 3
      setupScreen()
      break
    case 'salvage':
      choice.mode = 'salvage'
      choice.map = 0
      choice.difficulty = 0
      setupScreen()
      break
    case 'buy':
      if (active instanceof RemoteMatch) socket?.post({ kind: 'buy', sku: n })
      else if (active && !buy(active.state, id, n)) notify('作战点不足或采购时间已过')
      break
    case 'radar':
      hud?.toggleMap()
      break
    case 'online':
    case 'friends':
      roomForm(act === 'friends')
      break
    case 'join':
    case 'rank':
    case 'full':
    case 'find':
    case 'create':
      openRoom(act)
      break
    case 'ready':
      if (socket && lobbyState) socket.post({ kind: 'ready', value: !lobbyState.members[socket.id].ready })
      break
    case 'launch':
      socket?.post({ kind: 'start' })
      break
    case 'leave':
      roomForm()
      break
    case 'copy':
      if (lobbyState) {
        if (navigator.clipboard)
          navigator.clipboard.writeText(lobbyState.code).then(
            () => notify('已复制房间码'),
            () => notify('请长按房间码复制'),
          )
        else notify('请长按房间码复制')
      }
      break
    case 'home':
      if (root.querySelector('.locker') && origin === 'setup') {
        view.lobby(profile.skin, profile.weapon, profile.pattern, profile.optic)
        setupScreen()
        break
      }
      backHome()
      break
    case 'exit':
      if (active instanceof RemoteMatch && active.state.options.ranked && active.state.phase !== 'over') {
        void save((p) => {
          const change = applyRating(p.career, false)
          notify('主动退出排位 · 竞技分 ' + change)
        })
      }
      backHome()
      break
    case 'start':
      start()
      break
    case 'range':
      start({ ...choice, mode: 'range' })
      break
    case 'academy':
      start({ ...choice, mode: 'range', guided: true })
      break
    case 'restart':
      if (active instanceof Arena) start(active.state.options)
      break
    case 'pause':
    case 'resume':
      togglePause()
      break
    case 'paused':
      if (!active) break
      stage = 'pause'
      root.innerHTML = pause(active.state, prefs, active instanceof RemoteMatch)
      break
    case 'mode':
      if (arg in modes) {
        const from = choice.mode
        choice.mode = arg as Mode
        if (choice.mode !== 'salvage') choice.map %= 3
        else if (from !== 'salvage') {
          choice.map = 0
          choice.difficulty = 0
        }
      }
      setupScreen()
      break
    case 'map':
      if (choice.mode !== 'range') choice.map = n
      setupScreen()
      break
    case 'difficulty':
      choice.difficulty = n
      setupScreen()
      break
    case 'pickskill':
      menuEdit(() => {
        profile.career.skill = n
        setupScreen()
      })
      break
    case 'loadout':
      tab = 'primary'
      equipScreen()
      break
    case 'wardrobe':
      tab = 'skin'
      sample = profile.skin
      equipScreen()
      break
    case 'tab':
      tab = arg as ArmTab
      sample = profile.pattern
      equipScreen()
      break
    case 'gun':
      menuEdit(() => {
        if (primary.includes(n)) profile.weapon = n
        else if (secondaries.includes(n)) profile.sidearm = n
        equipScreen()
      })
      break
    case 'optic':
      menuEdit(() => {
        profile.optic = n
        equipScreen()
      })
      break
    case 'sample':
      sample = n
      equipScreen()
      break
    case 'equip':
      menuEdit(() => {
        const done = unlock(profile, tab === 'skin' ? 'skin' : 'pattern', sample)
        if (!done) notify('补给券不足 · 完成行动可以获得')
        equipScreen()
        return done
      })
      break
    case 'settings':
      if (arg) settingTab = arg as SettingTab
      settingsMenu()
      break
    case 'fullscreen':
      void fullscreen()
      break
    case 'set':
      changeSetting(arg)
      break
    case 'sound': {
      const muted = !prefs.muted
      menuEdit(() => {
        prefs.muted = muted
        sound.set()
        backHome()
      })
      break
    }
    case 'records':
      menu(records(profile))
      break
    case 'guide':
      menu(guide(device, profile.career.trained))
      break
  }
}

document.addEventListener('pointerdown', () => sound.unlock(), { once: true })
document.addEventListener('pointerup', () => sound.unlock())
document.addEventListener('keydown', () => sound.unlock(), { once: true })
root.addEventListener('click', (e) => {
  const btn = (e.target as Element)?.closest<HTMLButtonElement>('[data-act]')
  if (!btn?.dataset.act || btn.disabled) return
  sound.ui()
  action(btn.dataset.act)
})
root.addEventListener('input', (e) => {
  const el = e.target
  if (!(el instanceof HTMLInputElement)) return
  const axis = el.dataset.axis
  if (axis) {
    if (axis === 'deadzone' || axis === 'turn') device[axis] = el.valueAsNumber
    else if (/^optic[0-4]$/.test(axis)) device.zoom[Number(axis.slice(-1))] = el.valueAsNumber
    el.nextElementSibling!.textContent = el.value + '%'
    return
  }
  const k = el.dataset.pref
  if (k === 'volume' || k === 'musicVolume' || k === 'fov' || k === 'sensitivity' || k === 'touchSize') {
    prefs[k] = Number(el.value)
    el.nextElementSibling!.textContent = el.value
    sound.set()
  }
})
root.addEventListener('change', (ev) => {
  const select = ev.target
  if (select instanceof HTMLInputElement && select.dataset.axis) {
    const axis = select.dataset.axis
    if (axis === 'deadzone' || axis === 'turn') saveDeviceField(axis)
    else if (/^optic[0-4]$/.test(axis)) {
      const i = Number(axis.slice(-1)),
        value = device.zoom[i]
      writeDevice((d) => {
        d.zoom[i] = value
      })
    }
    return
  }
  if (select instanceof HTMLSelectElement && select.id === 'room-mode') {
    selectedRoom = { mode: select.value as RoomMode, map: 0 }
    menu(roomOptions(selectedRoom, !!endpoint(), withFriends))
  } else if (select instanceof HTMLInputElement) {
    const key = select.dataset.pref
    if (
      key === 'volume' ||
      key === 'musicVolume' ||
      key === 'fov' ||
      key === 'sensitivity' ||
      key === 'touchSize'
    ) {
      prefs[key] = select.valueAsNumber
      savePreference(key)
    }
  }
})
let spin: { id: number; x: number; y: number } | null = null
canvas.addEventListener('pointerdown', (e) => {
  if (active) return
  spin = { id: e.pointerId, x: e.clientX, y: e.clientY }
  if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove', (e) => {
  if (spin?.id !== e.pointerId || active) return
  view.spin(e.clientX - spin.x, e.clientY - spin.y)
  spin.x = e.clientX
  spin.y = e.clientY
})
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(ev, () => {
    spin = null
  })
window.addEventListener(
  'keydown',
  (e) => {
    if (!waiting || !root.querySelector('.edit-keys')) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code !== 'Escape') {
      if (!bind(device.keys, waiting, e.code)) {
        notify('请选择字母、Shift、空格或 Tab，P 用于暂停')
        return
      }
      const action = waiting,
        code = e.code
      writeDevice((d) => {
        bind(d.keys, action, code)
      })
    }
    waiting = null
    inputSettings(1, root.querySelector('.content')?.scrollTop)
  },
  true,
)
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return
  if (stage === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) {
    togglePause()
    return
  }
  if (stage === 'menu' && e.code === 'Escape' && root.querySelector('.input-config,.calibrate')) {
    action(editor ? 'controlpad' : 'settings')
    return
  }
  if (
    stage === 'match' &&
    active?.state.bomb &&
    active.state.phase === 'count' &&
    /^Digit[1-6]$/.test(e.code)
  ) {
    action('buy-' + (Number(e.code.at(-1)) - 1))
    return
  }
  if (e.code === 'Enter' && (e.target as HTMLElement)?.id === 'room-code') {
    action('join')
    return
  }
  if (e.code === 'Escape' && stage === 'menu') action(active ? 'paused' : socket ? 'leave' : 'home')
  else if (
    e.code === 'Enter' &&
    (stage === 'home' || root.querySelector('.setup')) &&
    !(e.target instanceof HTMLButtonElement)
  )
    start()
})
function park() {
  if (stage === 'match') togglePause()
  pad.clear()
}
document.addEventListener('visibilitychange', () => {
  sound.set()
  if (document.hidden) {
    park()
    void toy.flush()
  }
})
window.addEventListener('blur', park)
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey || stage !== 'home' || socket || active) return
  if (progress.refresh()) {
    sound.set()
    backHome()
  }
})
window.addEventListener('pagehide', (ev) => {
  park()
  void toy.flush()
  if (!ev.persisted) toy.dispose()
})
function resize() {
  view.resize()
  if (stage === 'match') hud?.resize()
  if (stage === 'menu') editor?.resize()
}
window.addEventListener('resize', resize)
new ResizeObserver(resize).observe(document.getElementById('app')!)
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  park()
  notify('画面恢复后可继续本局')
})
canvas.addEventListener('webglcontextrestored', resize)
function frame(now: number) {
  // Booked first, so one bad frame is only one bad frame.
  requestAnimationFrame(frame)
  const elapsed = Math.max(0, (now - last) / 1000)
  last = now
  const g = active
  const status = stage === 'menu' ? document.getElementById('controller-status') : null
  if (g || status) {
    pad.poll(
      stage === 'match',
      stage === 'pause',
      g?.state.phase === 'active',
      g?.state.actors[id]?.slot ?? 0,
    )
    if (status && status.textContent !== pad.controllerStatus) status.textContent = pad.controllerStatus
  }
  if (g && stage === 'match') {
    const s = g.state
    accumulator += Math.min(elapsed, 0.16)
    while (accumulator >= tick) {
      const before = s.phase,
        alive = s.actors[id].hp > 0
      commands.set(id, s.phase === 'active' ? pad.read(s, id, tick, profile.optic) : idle())
      g.advance(commands)
      if (school && before === 'active') {
        school.observe(s.actors[id])
        if (school.complete && !profile.career.trained) {
          profile.career.trained = true
          void save((p) => {
            p.career.trained = true
          })
        }
      }
      if ((before !== 'active' && s.phase === 'active') || (!alive && s.actors[id].hp > 0))
        pad.sync(s.actors[id])
      accumulator -= tick
    }
    for (const ev of g.drain()) {
      hud?.onEvent(ev, s, id)
      sound.event(ev, s, id)
      view.event(ev, id)
    }
    if (s.bomb && s.phase === 'count') pad.freeCursor()
    sound.step(s, id)
    hud?.update(s, id, elapsed, prefs, pad.showBoard, view.ratio, needsHelp, profile.optic, socket?.latency)
    if (s.phase === 'over') finish()
  }
  view.draw(g?.state ?? null, id, elapsed, look())
  if (document.getElementById('loading')) {
    document.getElementById('loading')!.remove()
    performance.mark('windport-interactive')
    requestAnimationFrame(() => performance.mark('windport-next-tick'))
  }
}
// Lets the preview page in dev/ jump to the end of a match.
if (import.meta.env?.DEV) Object.assign(window, { match: () => active })
backHome()
connectToy(toy)
const seat = savedSeat()
if (seat && endpoint()) connect(seat)
// Submit the first real frame immediately, including when the host throttles rAF.
frame(performance.now())

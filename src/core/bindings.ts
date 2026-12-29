import { clamp } from './math'
import { withSaveLock } from './storage'

// These preferences describe the physical device. Do not copy them to another
// player's keyboard, controller or aspect ratio through the account profile.
export const bindings = {
  KeyW: '前进',
  KeyA: '向左',
  KeyS: '后退',
  KeyD: '向右',
  ShiftLeft: '静步',
  Space: '跳跃',
  KeyC: '蹲伏 / 滑铲',
  KeyQ: '左探头',
  KeyE: '右探头',
  KeyK: '开火',
  KeyL: '开镜',
  KeyR: '换弹',
  KeyF: '交互 / 技能',
  KeyH: '急救',
  KeyM: '大地图',
  Tab: '战况 / 背包',
  KeyV: '视角',
} as const
export type Binding = keyof typeof bindings
export const actions = Object.keys(bindings) as Binding[]
type KeyMap = Record<Binding, string>
export type Layout = 'compact' | 'wide' | 'tall'
export type Positions = Record<string, [number, number]>
export const groups = ['近距离', '2 倍', '3 倍', '4 倍', '8 倍']
export const scopeDefaults = [54, 44, 36, 29, 17]
export const localControlKey = 'windport_input_1'
export function defaultKeys() {
  return Object.fromEntries(actions.map((k) => [k, k])) as KeyMap
}
export const newDevice = () => ({
  keys: defaultKeys(),
  zoom: [...scopeDefaults],
  hands: 0,
  input: 'auto' as 'keys' | 'touch' | 'auto',
  gamepad: true,
  deadzone: 15,
  turn: 100,
  layouts: { compact: {}, wide: {}, tall: {} } as Record<Layout, Positions>,
})
export type Device = ReturnType<typeof newDevice>
export function displayCode(code: string) {
  if (code === 'Space') return '空格'
  if (code === 'ShiftLeft') return 'Shift'
  return code.replace(/^Key/, '')
}
export function scopeFactor(device: Device, magnification: number) {
  const i =
    magnification >= 6 ? 4 : magnification >= 3.5 ? 3 : magnification >= 2.5 ? 2 : magnification >= 2 ? 1 : 0
  return device.zoom[i] / 100
}
export const validCode = (key: string) => /^(Key[A-OQ-Z]|Space|ShiftLeft|Tab)$/.test(key)
export function bind(keys: KeyMap, action: Binding, physical: string) {
  const code = physical === 'ShiftRight' ? 'ShiftLeft' : physical
  if (!validCode(code) || !Object.hasOwn(bindings, action)) return false
  const conflict = actions.find((k) => keys[k] === code)
  if (conflict) keys[conflict] = keys[action]
  keys[action] = code
  return true
}
export function canonical(keys: KeyMap, code: string) {
  const key = code === 'ShiftRight' ? 'ShiftLeft' : code
  if (!validCode(key)) return key
  return actions.find((k) => keys[k] === key) ?? ''
}
export function loadDevice(raw: string | null, backup?: string): Device {
  const cfg = newDevice()
  const fallback = () => (backup ? loadDevice(backup) : cfg)
  if (!raw) return fallback()
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object' || !Object.keys(cfg).some((k) => Object.hasOwn(data, k)))
      return fallback()
    const keys = actions.map((k) => data.keys?.[k])
    if (keys.every((k) => typeof k === 'string' && validCode(k)) && new Set(keys).size === keys.length)
      actions.forEach((k, i) => (cfg.keys[k] = keys[i]))
    if (Array.isArray(data.zoom))
      for (let i = 0; i < groups.length; i++) {
        const n = data.zoom[i]
        if (Number.isInteger(n)) cfg.zoom[i] = clamp(n, 5, 120)
      }
    if ([2, 3, 4].includes(data.hands)) cfg.hands = data.hands
    if (['auto', 'touch', 'keys'].includes(data.input)) cfg.input = data.input
    cfg.gamepad = data.gamepad !== false
    if (Number.isInteger(data.deadzone)) cfg.deadzone = clamp(data.deadzone, 5, 35)
    if (Number.isInteger(data.turn)) cfg.turn = clamp(data.turn, 30, 220)
    for (const layout of ['compact', 'wide', 'tall'] as const) {
      const source = data.layouts?.[layout]
      if (!source || typeof source !== 'object') continue
      for (const k of [
        'stick',
        'fire',
        'ads',
        'jump',
        'load',
        'crouch',
        'heal',
        'use',
        'alt-fire',
        'alt-ads',
      ]) {
        const xy = source[k]
        if (Array.isArray(xy) && xy.length === 2 && xy.every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
          cfg.layouts[layout][k] = [xy[0], xy[1]]
      }
    }
  } catch {
    return fallback()
  }
  return cfg
}
export function getDevice(legacyInput: Device['input']) {
  try {
    const raw = localStorage.getItem(localControlKey)
    if (!raw) {
      const device = { ...newDevice(), input: legacyInput }
      // One-time migration, before a remote profile can change its legacy preference.
      storeDevice(device)
      return device
    }
    return loadDevice(raw)
  } catch {
    return newDevice()
  }
}
function storeDevice(device: Device) {
  try {
    localStorage.setItem(localControlKey, JSON.stringify(device))
    return true
  } catch {
    return false
  }
}
// Input settings stay live in their own tab. Reapply only the user's last
// adjustment to the shared device record so an older tab cannot undo a bind.
export function adjustDevice(
  change: (d: Device) => void,
  live: Device,
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage,
) {
  const backup = JSON.stringify(live)
  return withSaveLock(() => {
    try {
      const storage = getStorage()
      const raw = storage.getItem(localControlKey)
      const latest = loadDevice(raw, backup)
      change(latest)
      if (storage.getItem(localControlKey) !== raw) return false
      storage.setItem(localControlKey, JSON.stringify(latest))
      return true
    } catch {
      return false
    }
  })
}
export const layoutFor = (w: number, h: number): Layout =>
  w > 600 && w / h > 1.06 ? 'wide' : h > w * 1.36 ? 'tall' : 'compact'

export function stick(x: number, y: number, dead: number, curve = 1) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return [0, 0] as const
  const radius = Math.hypot(x, y)
  if (radius <= dead) return [0, 0] as const
  const strength = Math.pow(Math.min(1, (radius - dead) / (1 - dead)), curve) / radius
  return [x * strength, -y * strength] as const
}
export type StandardPad = Pick<Gamepad, 'axes' | 'buttons' | 'connected' | 'index' | 'mapping'>
export function readPad(pad: StandardPad | null, dead: number) {
  if (!pad?.connected || pad.mapping !== 'standard' || pad.axes.length < 4) return null
  const [x, f] = stick(pad.axes[0], pad.axes[1], dead)
  const [yaw, pitch] = stick(pad.axes[2], pad.axes[3], dead, 1.65)
  const down = (id: number) => Boolean(pad.buttons[id]?.pressed || pad.buttons[id]?.value > 0.45)
  let mask = 0
  for (let i = 0; i < 16; i++) if (down(i)) mask |= 1 << i
  return {
    index: pad.index,
    x,
    f,
    yaw,
    pitch,
    mask,
    ads: down(6),
    fire: down(7),
    lean: Number(down(5)) - Number(down(4)),
    board: down(8),
    walk: down(10),
    use: down(15),
  }
}
export class PadState {
  current: ReturnType<typeof readPad> = null
  private pressed = 0
  // Ignore buttons already held on first contact and after reconnecting.
  update(next: ReturnType<typeof readPad>) {
    this.pressed = next && this.current?.index === next.index ? next.mask & ~this.current.mask : 0
    this.current = next
  }
  edge(button: number) {
    return Boolean(this.pressed & (1 << button))
  }
}

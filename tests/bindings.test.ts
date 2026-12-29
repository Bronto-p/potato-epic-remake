import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bind,
  canonical,
  defaultKeys,
  getDevice,
  layoutFor,
  loadDevice,
  newDevice,
  PadState,
  readPad,
  scopeFactor,
  stick,
  type StandardPad,
} from '../src/core/bindings'

test('remapping swaps occupied keys and leaves reserved shortcuts intact', () => {
  const keys = defaultKeys()
  assert.equal(bind(keys, 'KeyK', 'KeyR'), true)
  assert.equal(canonical(keys, 'KeyR'), 'KeyK')
  assert.equal(canonical(keys, 'KeyK'), 'KeyR')
  assert.ok(bind(keys, 'KeyR', 'KeyG'))
  assert.equal(canonical(keys, 'KeyK'), '')
  assert.equal(canonical(keys, 'KeyG'), 'KeyR')
  assert.equal(canonical(keys, 'ShiftRight'), 'ShiftLeft')
  for (const code of ['KeyP', 'Escape', 'Digit1', 'ArrowDown', 'F5', 'MetaLeft', 'ControlLeft', 'Enter']) {
    assert.equal(bind(keys, 'KeyK', code), false)
    assert.equal(canonical(keys, code), code)
  }
  assert.equal(new Set(Object.values(keys)).size, Object.keys(keys).length)
})
test('load valid device-only layouts, sensitivity and key mappings and reject malformed positions', () => {
  const d = newDevice()
  d.hands = 4
  d.layouts.compact.fire = [0.67, 0.69]
  bind(d.keys, 'KeyF', 'KeyG')
  d.zoom[2] = 61
  assert.deepEqual(loadDevice(JSON.stringify(d)), d)
  assert.equal(scopeFactor(d, 3), 0.61)
  assert.equal(scopeFactor(d, 2), 0.44)
  assert.equal(scopeFactor(d, 8), 0.17)
  const malformed = loadDevice(
    JSON.stringify({
      hands: 10,
      keys: { ...d.keys, KeyR: 'KeyG' },
      zoom: [0, 199, -1],
      layouts: { wide: { ads: [-8, 0], fire: [0.2, 0.4], other: [0.1, 0.1] } },
    }),
  )
  assert.deepEqual(malformed.keys, defaultKeys())
  assert.equal(malformed.hands, 0)
  assert.deepEqual(malformed.layouts.wide, { fire: [0.2, 0.4] })
  assert.deepEqual(malformed.zoom, [5, 120, 5, 29, 17])
  assert.deepEqual(loadDevice('!'), newDevice())
  assert.equal(layoutFor(390, 420), 'compact')
  assert.equal(layoutFor(320, 408), 'compact')
  assert.equal(layoutFor(390, 844), 'tall')
  assert.equal(layoutFor(844, 390), 'wide')
})
test('radial deadzones remove drift, conserve direction and cap diagonal speed', () => {
  assert.deepEqual(stick(0.1, 0.1, 0.15), [0, 0])
  const [x, f] = stick(0.92, -0.92, 0.15)
  assert.ok(Math.abs(Math.hypot(x, f) - 1) < 1e-8)
  assert.equal(x, f)
  assert.deepEqual(stick(0, Number.NaN, 0.1), [0, 0])
  assert.ok(stick(0.6, 0, 0.15, 1.65)[0] < stick(0.6, 0, 0.15)[0])
})
test('standard controller triggers, button edges, disconnect and reconnect do not repeat toggles', () => {
  const buttons = Array.from({ length: 16 }, () => ({ touched: false, pressed: false, value: 0 }))
  const p: StandardPad = {
    axes: [0, -1, 0.01, -0.02],
    buttons,
    mapping: 'standard',
    index: 0,
    connected: true,
  }
  const port = new PadState()
  port.update(readPad(p, 0.15))
  buttons[1].pressed = true
  buttons[7].value = 0.8
  port.update(readPad(p, 0.15))
  assert.equal(port.edge(1), true)
  assert.equal(port.current?.f, 1)
  assert.equal(port.current?.yaw, 0)
  assert.equal(port.current?.fire, true)
  port.update(readPad(p, 0.15))
  assert.equal(port.edge(1), false)
  port.update(readPad({ ...p, connected: false }, 0.15))
  assert.equal(port.current, null)
  port.update(readPad(p, 0.15))
  assert.equal(port.edge(1), false)
  assert.equal(readPad({ ...p, mapping: '' }, 0.15), null)
})

test('legacy input migration runs once before remote account preferences arrive', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value)
      },
    },
  })
  try {
    assert.equal(getDevice('auto').input, 'auto')
    assert.equal(getDevice('keys').input, 'auto')
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

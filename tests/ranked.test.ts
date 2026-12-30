import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena, defaults, tick } from '../src/core/arena'
import { newDevice } from '../src/core/bindings'
import { point } from '../src/core/maps'
import { defaultLook } from '../src/core/settings'
import { Input } from '../src/ui/controls'
import { roomOptions } from '../src/ui/online'
import { settings } from '../src/ui/screens'
import { compactFrame, parsePacket } from '../src/core/wire'

test('rated aim stays manual across transitions even when both practice helpers are on', () => {
  const w = new EventTarget(),
    d = new EventTarget()
  const globals = ['window', 'document'] as const
  const old = globals.map((k) => Object.getOwnPropertyDescriptor(globalThis, k))
  Object.defineProperty(globalThis, 'window', { value: w, configurable: true })
  Object.defineProperty(globalThis, 'document', { value: d, configurable: true })
  try {
    const prefs = { ...defaultLook(), autoFire: true, assist: true }
    const device = newDevice()
    device.input = 'touch'
    const input = new Input(
      {} as HTMLCanvasElement,
      prefs,
      device,
      () => {},
      () => {},
      () => {},
    )
    input.enabled = true
    const key = (code: string, down: boolean) =>
      w.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup'), { code, repeat: false }))
    const a = new Arena({ ...defaults(), mode: 'duel', map: 0 }, 2)
    const [me, other] = a.state.actors
    Object.assign(me, point(-3.9, 5), { yaw: 0, pitch: 0 })
    Object.assign(other, point(-3.75, -2))
    input.sync(me)
    key('KeyL', true)
    key('KeyL', false)
    const helped = input.read(a.state, 0, tick, 1)
    assert.equal(helped.fire, true)
    assert.ok(Math.abs(helped.yaw) > 0.0001)
    a.state.options.ranked = true
    const frame = parsePacket(
      compactFrame({ kind: 'frame', state: a.state, serial: 2, events: [], offline: [] }),
    )
    assert.ok(frame.kind === 'frame' && frame.state.options.ranked)
    for (let i = 0; i < 90; i++) {
      const current = input.read(frame.state, 0, tick, 1)
      assert.equal(current.yaw, helped.yaw)
      assert.equal(current.pitch, helped.pitch)
      assert.equal(current.fire, false)
    }
    key('KeyK', true)
    assert.equal(input.read(frame.state, 0, tick, 1).fire, true)
    key('KeyK', false)
    assert.equal(input.read(frame.state, 0, tick, 1).fire, false)
    a.state.options.ranked = false
    assert.equal(input.read(a.state, 0, tick, 1).fire, true)
    assert.equal(prefs.autoFire, true)
    assert.equal(prefs.assist, true)
  } finally {
    globals.forEach((k, i) => {
      const desc = old[i]
      if (desc) Object.defineProperty(globalThis, k, desc)
      else Reflect.deleteProperty(globalThis, k)
    })
  }
})
test('queue notice and in-match settings describe the rated restriction and preserve regular controls', () => {
  const prefs = { ...defaultLook(), autoFire: true }
  for (const mode of ['duel', 'pairs'] as const)
    assert.match(roomOptions({ mode, map: 0 }, true), /手动瞄准开火/)
  assert.doesNotMatch(roomOptions({ mode: 'zone', map: 0 }, true), /排位匹配/)
  const locked = settings(prefs, 'paused', true, 'controls')
  assert.equal(locked.match(/排位禁用/g)?.length, 2)
  for (const k of ['assist', 'autoFire']) {
    assert.ok(!locked.includes('set-' + k))
    assert.ok(settings(prefs, 'home', false, 'controls').includes('set-' + k))
  }
  assert.match(locked, /set-input/)
})

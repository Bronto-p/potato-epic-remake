import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena, defaults, modes, tick, type Mode } from '../src/core/arena'
import { actor, idle, move, type Controls } from '../src/core/physics'
import { fields, isSolid, point, type Block } from '../src/core/maps'
import { sight } from '../src/core/nav'
import { guns } from '../src/core/gear'
import { initial, unpack, unlock, award } from '../src/core/profile'

const block = (kind: Block['kind'], x: number, z: number, w: number, h: number, l: number) =>
  ({ kind, mat: fields[0].blocks[0].mat, x, y: h / 2, z, w, h, l }) as Block
const frames = (arena: Arena, n: number, controls: Controls = idle()) => {
  const rows = new Map([[0, controls]])
  for (let k = 0; k < n; k++) arena.advance(rows)
}
function line() {
  const g = new Arena(defaults(), 2)
  g.state.phase = 'active'
  g.state.time = 60
  Object.assign(g.state.actors[0], point(0, 4))
  Object.assign(g.state.actors[1], point(0, -4))
  g.field = { ...g.field, blocks: [] }
  return g
}
test('spawns are clear and a duel cannot open with a shot through spawn', () => {
  for (const f of fields) for (const p of f.spawns) assert.ok(!isSolid(f, [], p), f.name)
  for (const map of [0, 1, 2]) {
    const g = new Arena({ ...defaults(), map })
    assert.equal(sight(g.field, [], g.state.actors[0], g.state.actors[1]), false)
  }
})
test('one trigger tap consumes one cartridge, reloading moves only the missing rounds', () => {
  const g = line(),
    me = g.state.actors[0],
    i = idle(0.75)
  i.fire = true
  frames(g, 1, i)
  i.fire = false
  frames(g, 12, i)
  assert.equal(me.gear[0].left, 29)
  i.reload = true
  frames(g, 1, i)
  i.reload = false
  assert.ok(me.reload > 1)
  frames(g, 110, i)
  assert.deepEqual(me.gear[0], { gun: 0, left: 30, stock: 119 })
})
test('walls block damage and a pane breaks without passing the first bullet', () => {
  const g = line(),
    i = idle()
  i.fire = true
  const target = g.state.actors[1]
  g.field.blocks.push(block('wall', 0, 0, 3, 3, 0.2))
  frames(g, 12, i)
  assert.equal(target.hp, 100)
  g.field.blocks[0].kind = 'glass'
  frames(g, 1, i)
  assert.deepEqual(g.state.broken, [0])
  assert.equal(target.hp, 100)
  frames(g, 9, i)
  assert.ok(target.hp < 100)
})
test('a burst can end a round only once, then supplies and positions reset', () => {
  const g = line(),
    i = idle()
  i.fire = true
  frames(g, 38, i)
  assert.equal(g.state.phase, 'break')
  assert.deepEqual(g.state.scores, [1, 0])
  frames(g, 154, i)
  assert.equal(g.state.phase, 'count')
  assert.equal(g.state.actors[1].hp, 100)
  assert.notEqual(g.state.actors[0].gear[0].gun, 0)
})
test('movement cannot tunnel into geometry, re-jump in air or escape bounds', () => {
  const a = actor(0, 'A', 0, false, point(0, 1), 0)
  const field = { ...fields[0], blocks: [block('wall', 0, 0, 3, 2, 0.4)] }
  const i = idle()
  i.f = 1
  i.jump = true
  for (let k = 0; k < 180; k++) move(a, i, field, [], tick)
  assert.ok(a.grounded && a.z > 0.55)
  i.f = -1
  for (let k = 0; k < 380; k++) move(a, i, field, [], tick)
  assert.ok(!isSolid(field, [], a))
})
test('practice supports visible aiming, target hits and complete settlement', () => {
  const game = new Arena({ ...defaults(), mode: 'range' })
  const state = game.state
  for (let i = 0; i < 6000 && state.phase !== 'over'; i++) {
    const me = state.actors[0]
    const target = state.actors.slice(1).sort((a, b) => b.hp - a.hp || b.z - a.z)[0]
    const aim = idle(Math.atan2(target.x - me.x, me.z - target.z), -0.015)
    aim.fire = target.hp > 0
    frames(game, 1, aim)
  }
  assert.equal(state.phase, 'over')
  assert.equal(state.scores[0], 12)
  const p = initial()
  const award1 = award(p, state, 0)
  assert.ok(award1.win && p.credits > 100)
  const balance = p.credits
  assert.ok(unlock(p, 'skin', 1))
  assert.ok(unlock(p, 'skin', 1))
  assert.equal(p.credits, balance - 90)
  assert.ok(!unlock(p, 'skin', 5))
  assert.deepEqual(unpack(JSON.stringify(p)), p)
})
test('a fallen target returns on another free mark, so a fixed aim cannot clear the range', () => {
  const game = new Arena({ ...defaults(), mode: 'range' })
  const state = game.state
  const seen = new Set<string>()
  const aim = idle(0, -0.015)
  aim.fire = true
  for (let i = 0; i < 7600 && state.phase !== 'over'; i++) {
    frames(game, 1, aim)
    const up = state.actors.slice(1).filter((a) => a.hp > 0)
    for (const a of up) {
      seen.add(a.id + ':' + a.z)
      assert.ok(!isSolid(game.field, [], a))
      assert.ok(up.every((b) => a === b || Math.hypot(a.x - b.x, a.z - b.z) > 0.8))
    }
  }
  assert.ok(seen.size > 5)
  assert.ok(state.scores[0] < 12)
})
test('local profile handles broken and stale saves', () => {
  assert.equal(unpack('{'), null)
  assert.equal(unpack('null'), null)
  const p = initial()
  p.skin = 5
  p.weapon = guns.length
  p.prefs.fov = 400
  assert.deepEqual(unpack(JSON.stringify(p)), initial())
})
test('all rules settle on a bounded clock, and scores stop changing afterwards', () => {
  for (const mode of Object.keys(modes) as Mode[]) {
    const g = new Arena({ ...defaults(), mode })
    g.state.phase = 'active'
    g.state.time = 0.005
    g.state.round = 5
    if (mode === 'breach') g.state.scores = [4, 4]
    frames(g, 1)
    assert.equal(g.state.phase, 'over', mode)
    const state = structuredClone(g.state)
    frames(g, 10)
    assert.deepEqual(g.state, state)
  }
})
test('bots can reach one another, shoot and finish on each field', () => {
  for (const map of [0, 1, 2]) {
    const g = new Arena({ ...defaults(), map }, 0)
    frames(g, 9600)
    assert.equal(g.state.phase, 'over')
    assert.ok(g.state.actors.every((a) => a.shots > 0 && a.dealt > 0))
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena, defaults } from '../src/core/arena'
import { fields, isSolid } from '../src/core/maps'
import { idle } from '../src/core/physics'
import { initial, unpack } from '../src/core/profile'
import { sell, upgrade, settle, claimDaily, rollover, secured, dayNumber } from '../src/core/career'
import { activate, buy, makeSalvage, runBomb, runSalvage } from '../src/core/operations'
import { readMessage } from '../server/input'
import { Rooms, type Peer } from '../server/rooms'
import { type ServerMessage } from '../src/core/protocol'

test('all extraction districts have unobstructed equipment, guard positions and exits', () => {
  for (let i = 0; i < 4; i++) {
    const g = new Arena({ ...defaults(), mode: 'salvage', map: i, difficulty: 2 }, 3)
    const m = makeSalvage(g.state, 3, () => 0.5)
    assert.equal(g.state.actors[2].team, 0)
    assert.equal(g.state.actors[3].team, 1)
    assert.equal(g.state.actors.length, 11)
    for (const p of [...m.guards, ...m.exits, ...m.caches, ...g.field.spawns]) {
      assert.equal(isSolid(g.field, [], p, 1.9, 0.68), false, g.field.name)
    }
    assert.equal(g.field, fields[i + 4])
  }
})
test('search interruption cancels progress, two players cannot loot one case twice', () => {
  const game = new Arena({ ...defaults(), mode: 'salvage', difficulty: 0 }, 2)
  const s = game.state,
    m = s.salvage!,
    a = s.actors[0],
    b = s.actors[1]
  Object.assign(a, m.caches[0])
  Object.assign(b, m.caches[0])
  a.using = true
  runSalvage(s, 0.42)
  assert.ok(m.progress[0] > 0)
  a.using = false
  runSalvage(s, 0.01)
  assert.equal(m.progress[0], 0)
  a.using = true
  b.using = true
  runSalvage(s, 0.91)
  assert.equal(m.bag.length, 1)
  Object.assign(a, m.exits[0])
  assert.equal(runSalvage(s, 3), -1)
  Object.assign(a, m.caches[1])
  runSalvage(s, 1)
  Object.assign(a, m.exits[0])
  assert.equal(runSalvage(s, 2.4), -1)
  assert.equal(runSalvage(s, 0.31), 0)
  assert.equal(m.extracted, true)
  const p = initial()
  settle(p, s, 0, 200)
  assert.deepEqual(p.career.stash, [1, 1, 0, 0, 0, 0])
  assert.equal(sell(p, 1), 18)
  assert.equal(sell(p, 1), 0)
  assert.equal(upgrade(p, 0), true)
  assert.equal(p.credits, 63)
  assert.equal(upgrade(p, 0), false)
  assert.deepEqual(unpack(JSON.stringify(p)), p)
})
test('death keeps protected slots while safety retains the whole bag', () => {
  for (const difficulty of [0, 1, 2]) {
    const g = new Arena({ ...defaults(), mode: 'salvage', difficulty })
    g.state.salvage!.bag = [0, 1, 3, 5]
    g.state.actors[0].hp = 0
    g.state.phase = 'active'
    g.advance(new Map())
    assert.equal(g.state.winner, 1)
    assert.deepEqual(secured(g.state), difficulty > 0 ? [0] : [0, 1, 3, 5])
  }
})
test('medical supply is consumed only when wounded', () => {
  const g = new Arena({ ...defaults(), mode: 'salvage' })
  const s = g.state,
    p = s.actors[0]
  s.phase = 'active'
  const inputs = new Map([[0, { ...idle(), heal: true }]])
  g.advance(inputs)
  assert.equal(s.salvage!.kits[0], 2)
  p.hp = 32
  g.advance(inputs)
  assert.equal(p.hp, 76)
  assert.equal(s.salvage!.kits[0], 1)
})
test('buy phase enforces funds, allows only valid replacements and ends at the clock', () => {
  const s = new Arena({ ...defaults(), mode: 'breach' }).state
  assert.equal(buy(s, 0, 4), false)
  assert.equal(buy(s, 0, 1), true)
  assert.equal(buy(s, 0, 2), true)
  assert.equal(s.bomb!.cash[0], 150)
  assert.equal(buy(s, 0, 0), false)
  assert.equal(buy(s, 0, 2), true)
  assert.equal(s.actors[0].gear[0].gun, 1)
  assert.equal(s.bomb!.cash[0], 1050)
  assert.equal(buy(s, 0, 0), true)
  s.phase = 'active'
  assert.equal(buy(s, 0, 0), false)
  assert.equal(s.actors[0].armor, 55)
})
test('carrier drops device, ally can install and defenders can defuse', () => {
  const s = new Arena({ ...defaults(), mode: 'breach' }).state,
    b = s.bomb!
  const a = s.actors[0],
    ally = s.actors[2],
    defender = s.actors[1]
  s.phase = 'active'
  s.time = 20
  Object.assign(a, b.sites[0])
  a.hp = 0
  runBomb(s, 0.01)
  assert.equal(b.carrier, -1)
  Object.assign(ally, b.device)
  ally.using = true
  assert.equal(runBomb(s, 2.3), -1)
  assert.equal(b.planted, true)
  assert.equal(s.time, 26)
  Object.assign(defender, b.device)
  defender.using = true
  assert.equal(runBomb(s, 2), -1)
  assert.equal(runBomb(s, 1.4), 1)
  defender.using = false
  s.time = 0
  assert.equal(runBomb(s, 0.01), 0)
})
test('ability presses obey cooldown and never revive a defeated player', () => {
  const s = new Arena({ ...defaults(), mode: 'skills', skill: 2 }).state
  const a = s.actors[0],
    ally = s.actors[2]
  a.hp = 31
  ally.hp = 0
  activate(s, a, true, 0.016)
  assert.equal(a.hp, 74)
  assert.equal(ally.hp, 0)
  activate(s, a, false, 0.016)
  activate(s, a, true, 0.016)
  assert.equal(a.hp, 74)
})
test('bracket halves per win and settles after three wins', () => {
  const g = new Arena({ ...defaults(), mode: 'cup' })
  for (let i = 0; i < 3; i++) {
    g.state.phase = 'active'
    g.state.time = 30
    g.state.actors[1].hp = 0
    g.advance(new Map())
    assert.equal(g.state.cup!.survivors.length, 4 >> i)
    if (i < 2) {
      g.state.time = 0
      g.advance(new Map())
    }
  }
  assert.equal(g.state.phase, 'over')
  assert.equal(g.state.winner, 0)
})
test('daily payout is single-use and resets at midnight UTC+8', () => {
  const p = initial()
  p.career.daily[0] = 2
  assert.equal(claimDaily(p, 0), true)
  assert.equal(claimDaily(p, 0), false)
  assert.equal(p.credits, 135)
  const midnight = Date.UTC(2026, 11, 30, 16)
  assert.equal(dayNumber(midnight), dayNumber(midnight - 1) + 1)
  rollover(p.career, midnight + 86400000)
  assert.deepEqual(p.career.daily, [0, 0, 0])
  assert.equal(p.career.claims, 0)
})
test('private rooms cannot claim ranked progress and separate queues do not mix', () => {
  const kit = { weapon: 0, sidearm: 1, skin: 0 }
  const game = { mode: 'duel' as const, map: 0, ranked: true }
  const create = readMessage(JSON.stringify({ kind: 'create', kit, game }))
  assert.ok(create?.kind === 'create' && !create.game.ranked)
  const r = new Rooms()
  const data: ServerMessage[] = []
  const peer = (): Peer => ({ send: (p) => data.push(p), end: () => {} })
  r.receive(peer(), { kind: 'find', kit, game }, 0)
  r.receive(peer(), { kind: 'find', kit, game: { ...game, ranked: false } }, 0)
  assert.equal(r.stats.rooms, 2)
  r.receive(peer(), { kind: 'find', kit, game }, 0)
  assert.ok(data.some((p) => p.kind === 'frame' && p.state.options.ranked))
})

test('a bot crosses the last two metres to recover a dropped disruptor', () => {
  const g = new Arena({ ...defaults(), mode: 'breach' }, 1)
  const s = g.state,
    b = s.bomb!
  s.phase = 'active'
  s.time = 60
  s.actors[0].hp = 0
  Object.assign(s.actors[0], { x: -1, z: 19 })
  Object.assign(s.actors[2], { x: -7, z: 19 })
  for (const a of s.actors) if (a.team === 0 && a.id !== 2) a.hp = 0
  for (let i = 0; i < 180 && b.carrier !== 2; i++) g.advance(new Map())
  assert.equal(b.carrier, 2)
})

test('ranked forfeit grants the winner only after combat and a voluntary exit charges the leaver', async () => {
  const { applyRating } = await import('../src/core/career')
  const opponent = initial(),
    leaver = initial()
  const { state } = new Arena({ ...defaults(), ranked: true }, 2)
  state.winner = 0
  state.forfeit = true
  assert.equal(settle(opponent, state, 0, 0, true).delta, 0)
  state.actors[0].dealt = 42
  assert.equal(settle(opponent, state, 0, 42, true).delta, 23)
  assert.equal(applyRating(leaver.career, false), -17)
  assert.equal(leaver.career.ranked, 1)
})

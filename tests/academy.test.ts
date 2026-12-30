import test from 'node:test'
import assert from 'node:assert/strict'
import { FlightSchool } from '../src/core/academy'
import { Arena, defaults } from '../src/core/arena'
import { bind, newDevice } from '../src/core/bindings'
import { settle, type Sortie } from '../src/core/career'
import { initial, unpack } from '../src/core/profile'
import { idle } from '../src/core/physics'
import { encode } from '../src/platform/toy'
import { result } from '../src/ui/screens'

test('guided practice tracks game actions in any order and uses the active key map', () => {
  const state = new Arena({ ...defaults(), mode: 'range' }).state
  const me = state.actors[0],
    course = new FlightSchool(me),
    device = newDevice()
  bind(device.keys, 'KeyW', 'KeyG')
  assert.match(course.prompt(me, device, false), /G /)
  assert.match(course.prompt(me, device, true), /摇杆/)
  me.slot = 1
  me.switchTime = 0.21
  course.observe(me)
  assert.equal(course.count, 0)
  me.switchTime = 0
  course.observe(me)
  me.slot = 0
  me.gear[0].left--
  me.hits++
  course.observe(me)
  assert.equal(course.count, 2)
  me.z -= 1
  me.ads = 0.92
  course.observe(me)
  assert.equal(course.count, 4)
  me.reload = 0.42
  course.observe(me)
  assert.equal(course.complete, false)
  me.gear[0].left++
  me.reload = 0
  course.observe(me)
  assert.equal(course.complete, true)
  assert.match(course.prompt(me, device, false), /教学完成/)
})
test('switching weapons mid-reload never credits the interrupted reload', () => {
  const game = new Arena({ ...defaults(), mode: 'range' })
  const me = game.state.actors[0],
    course = new FlightSchool(me)
  const step = (input = idle()) => {
    game.advance(new Map([[0, input]]))
    course.observe(me)
  }
  for (let i = 0; i < 80; i++) step()
  step({ ...idle(), fire: true })
  const hits = Number(me.hits > 0)
  step({ ...idle(), reload: true })
  assert.ok(me.reload > 0)
  step({ ...idle(), slot: 1 })
  for (let i = 0; i < 140; i++) step()
  assert.equal(me.gear[0].left, 29)
  assert.equal(course.count, 1 + hits)
})
test('new records retain the last three outcomes only, including a real 0% and a no-shot round', () => {
  const p = initial(),
    s = new Arena({ ...defaults(), mode: 'team' }).state
  const a = s.actors[0]
  s.winner = 0
  s.forfeit = true
  settle(p, s, 0, 0, true)
  assert.equal(p.career.recent.length, 0)
  s.forfeit = false
  for (let i = 1; i <= 4; i++) {
    s.elapsed = i * 12.9
    a.shots = i === 3 ? 0 : 2
    a.hits = i === 4 ? 1 : 0
    settle(p, s, 0, i * 100, i === 4)
  }
  assert.deepEqual(
    p.career.recent.map((r) => r[9]),
    [400, 300, 200],
  )
  assert.deepEqual(
    p.career.recent.map((r) => r[7]),
    [50, -1, 0],
  )
  assert.equal(p.career.recent[0][3], 1)
  assert.deepEqual(unpack(encode(p))?.career.recent, p.career.recent)
  const summary = result(s, 0, 400, 12, 40, true)
  assert.ok(summary.indexOf('本场评分') < summary.indexOf('score-sheet'))
  assert.match(summary, /50%/)
})
test('account summaries fit in one KV with late progress, reject invalid rows and migrate old saves', () => {
  const p = initial()
  const row: Sortie = ['salvage', 7, 1, 1, 210, 79, 45, 100, 23000, 45000]
  Object.assign(p, {
    saved: Date.now(),
    credits: 999999,
    xp: 9999999,
    matches: 100000,
    kills: 399999,
    wins: 53000,
    best: 100000,
    accuracy: 100,
    ownedPaint: 63,
    ownedSkins: 63,
    skin: 5,
    pattern: 5,
    weapon: 12,
    sidearm: 10,
  })
  Object.assign(p.career, {
    trained: true,
    chapter: 5,
    exits: 8100,
    cups: 123,
    stash: Array(6).fill(99999),
    upgrades: [3, 3, 3],
    skill: 2,
    claims: 7,
    daily: [121, 167, 25],
    elo: 20000,
    ranked: 58011,
    dailyBest: 24000,
    haulBest: 2400,
    rangeBest: 111900,
    recent: [row, row, row],
  })
  const raw = encode(p)
  assert.ok(Buffer.byteLength(raw, 'utf8') <= 1024)
  assert.deepEqual(unpack(raw)?.career, p.career)
  const prior = JSON.parse(raw)
  delete prior.career.recent
  delete prior.career.trained
  const old = unpack(JSON.stringify(prior))!
  assert.equal(old.matches, p.matches)
  assert.deepEqual(old.career.recent, [])
  assert.equal(old.career.trained, false)
  prior.career.recent = [['__proto__', 7, ...row.slice(2)], ['duel', -1, ...row.slice(2)], row]
  assert.deepEqual(unpack(JSON.stringify(prior))?.career.recent, [row])
})

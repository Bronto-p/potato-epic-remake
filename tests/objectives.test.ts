import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Arena, cameraActor, defaults, trace } from '../src/core/arena'
import { eye } from '../src/core/physics'
import {
  flagColor,
  fields,
  isSolid,
  point,
  standing,
  stride,
  zoneInterval,
  zoneRadius,
} from '../src/core/maps'
import { flat, type Point } from '../src/core/math'
import { Navigator, sight } from '../src/core/nav'
import { newBomb } from '../src/core/operations'
import { Standard, SquadSignals, showFriendly } from '../src/art/signals'
import { clear } from '../src/art/blocks'

function route(nav: Navigator, from: Point, to: Point) {
  let cursor = from,
    meters = 0,
    level = standing(nav.map, from.x, from.z)
  for (let i = 0; i < 80; i++) {
    if (flat(cursor, to) < 0.33) return meters
    const next = nav.next(cursor, to)
    const step = flat(cursor, next)
    assert.ok(step > 0 && step <= 3.26, 'navigation field must have a connected next step')
    for (let j = 1; j <= 10; j++) {
      const sample = point(
        cursor.x + ((next.x - cursor.x) * j) / 10,
        cursor.z + ((next.z - cursor.z) * j) / 10,
      )
      const floor = standing(nav.map, sample.x, sample.z)
      assert.ok(
        floor >= 0 && Math.abs(floor - level) <= stride,
        nav.map.name + JSON.stringify({ from, to, cursor, next }),
      )
      level = floor
    }
    cursor = next
    meters += step
  }
  throw Error('route did not finish')
}
function openArea(map: number, center: Point) {
  let free = 0,
    total = 0
  for (let x = -4; x <= 4; x += 0.25)
    for (let z = -4; z <= 4; z += 0.25) {
      if (Math.hypot(x, z) > zoneRadius) continue
      total++
      if (!isSolid(fields[map], [], point(center.x + x, center.z + z))) free++
    }
  return free / total
}
for (let map = 0; map < 3; map++) {
  const field = fields[map]
  test(
    field.name + ' shields every opposing team spawn in both directions, including after glass breaks',
    () => {
      const { state } = new Arena({ ...defaults(), mode: 'team', map }, 10)
      const broken = field.blocks.flatMap((b, i) => (b.kind === 'glass' ? [i] : []))
      state.broken = broken
      for (const a of state.actors) {
        const origin = eye(a)
        for (const b of state.actors) {
          if (a.team === b.team) continue
          assert.equal(sight(field, broken, a, b), false, 'spawn ' + a.id + ' exposed to ' + b.id)
          // A covered centreline can still leave a hittable shoulder.
          for (const offset of [-0.34, -0.3, -0.22, 0, 0.22, 0.3, 0.34])
            for (const level of [0.05, 0.6, 1, 1.34, 1.57, 1.8])
              for (const depth of [-0.3, 0, 0.3]) {
                const x = b.x + offset - origin.x,
                  y = b.y + level - origin.y,
                  z = b.z + depth - origin.z
                const length = Math.hypot(x, y, z)
                const hit = trace(field, state, a, { x: x / length, y: y / length, z: z / length })
                assert.equal(hit.enemy, undefined, 'hit from ' + a.id + ' towards ' + b.id)
              }
        }
      }
    },
  )
  test(field.name + ' has open flag centres and comparable approach paths from both sides', () => {
    const nav = new Navigator(field)
    for (const flag of field.flags) {
      assert.ok(!isSolid(field, [], flag, 3.6, 1.25))
      assert.ok(openArea(map, flag) > 0.55)
      const dist = field.spawns.map((p) => route(nav, p, flag))
      const mean = (i: number) => dist.slice(i, i + 5).reduce((n, total) => n + total, 0) / 5
      assert.ok(Math.abs(mean(0) - mean(5)) < 3)
      for (const other of field.flags) if (other !== flag) assert.ok(flat(flag, other) > 2 * zoneRadius)
    }
  })
  test(field.name + ' has two usable sites before and after exchanging roles', () => {
    const nav = new Navigator(field)
    const { state } = new Arena({ ...defaults(), mode: 'breach', map })
    const first = newBomb(state)
    state.round = 5
    const reverse = newBomb(state)
    assert.equal(first.offense, 0)
    assert.equal(reverse.offense, 1)
    for (const layout of [first, reverse])
      for (const site of layout.sites) {
        assert.ok(!isSolid(field, [], site, 2.8, 1.4))
        const paths = field.spawns.map((p) => route(nav, p, site))
        const mean = (i: number) => paths.slice(i * 5, i * 5 + 5).reduce((sum, m) => sum + m, 0) / 5
        const delay = mean(layout.offense) - mean(1 - layout.offense)
        assert.ok(delay > 0 && delay < 13)
      }
    assert.deepEqual(first.sites, field.sites)
    for (let j = 0; j < 2; j++)
      assert.equal(flat(reverse.sites[j], point(-first.sites[j].x, -first.sites[j].z)), 0)
  })
}

test('the active point, team colour, contested scoring and marker move together on rotation', () => {
  const game = new Arena({ ...defaults(), mode: 'zone', map: 2 }, 10)
  const s = game.state,
    scene = new T.Scene(),
    flag = new Standard(scene)
  s.phase = 'active'
  s.time = 300
  const [one, two] = s.actors
  for (let i = 0; i < 3; i++) {
    const goal = game.field.flags[i]
    const old = s.scores[0]
    Object.assign(one, goal)
    Object.assign(two, game.field.spawns[5])
    s.elapsed = zoneInterval * i + 0.01
    game.advance(new Map())
    assert.equal(s.flag, i)
    assert.equal(s.occupier, 0)
    assert.ok(s.scores[0] > old)
    assert.notEqual(flagColor(0, 0), flagColor(0, 1))
    assert.equal(flagColor(1, 1), flagColor(0, 0))
    flag.update(s, 0, s.elapsed)
    assert.equal(flat(scene.children[0].position, goal), 0)
    Object.assign(two, { ...goal, x: goal.x + 0.9 })
    const before = [...s.scores]
    game.advance(new Map())
    assert.equal(s.occupier, -2)
    assert.deepEqual(s.scores, before)
    Object.assign(one, game.field.spawns[0])
    game.advance(new Map())
    assert.equal(s.occupier, 1)
  }
  clear(scene)
})

test('only visible living squadmates have a signal, including when spectating', () => {
  const { state: s } = new Arena({ ...defaults(), mode: 'team', map: 0 }, 10)
  const [me, enemy, mate, , another] = s.actors
  Object.assign(me, point(0, 22))
  Object.assign(enemy, point(0.1, 21))
  Object.assign(mate, point(0, 20.5))
  Object.assign(another, point(0, -22))
  assert.equal(showFriendly(s, me, me), false)
  assert.equal(showFriendly(s, me, enemy), false)
  assert.equal(showFriendly(s, me, mate), true)
  assert.equal(showFriendly(s, me, another), false)
  mate.hp = 0
  assert.equal(showFriendly(s, me, mate), false)
  mate.hp = 100
  me.hp = 0
  const observer = cameraActor(s, me.id)
  assert.equal(observer, mate)
  assert.equal(showFriendly(s, observer, mate), false)
  assert.equal(showFriendly(s, observer, me), false)
  const scene = new T.Scene(),
    cues = new SquadSignals(scene)
  for (const a of s.actors) if (a.team === 0 && a.id !== mate.id && a.id > 0) a.hp = 0
  cues.update(s, 0, 844, 390, new T.Vector2())
  assert.equal(scene.children[0].visible, false)
  Object.assign(another, point(0.15, 21.5), { hp: 100 })
  cues.update(s, 0, 844, 390, new T.Vector2())
  assert.equal(scene.children[0].visible, true)
  const mesh = scene.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  assert.equal(mesh.material.depthTest, true)
  assert.equal(mesh.geometry.drawRange.count, 6)
  clear(scene)
})

test('expanded map paths stay on open ground for the battle and extraction objectives', () => {
  let count = 0
  for (const [i, f] of fields.entries()) {
    if (i === 3) continue
    const nav = new Navigator(f)
    const destinations = [...f.flags]
    if (i >= 4)
      destinations.push(...new Arena({ ...defaults(), mode: 'salvage', map: i - 4 }).state.salvage!.caches)
    for (const from of [...f.spawns, ...destinations])
      for (const goal of destinations) {
        if (from === goal) continue
        const line = nav.trail(from, goal)
        assert.equal(line[0], from)
        assert.equal(line.at(-1), goal)
        let level = standing(f, from.x, from.z)
        for (let j = 1; j < line.length; j++) {
          const first = line[j - 1],
            next = line[j]
          const steps = Math.ceil(flat(first, next) * 10)
          for (let n = 1; n <= steps; n++) {
            const p = point(
              first.x + ((next.x - first.x) * n) / steps,
              first.z + ((next.z - first.z) * n) / steps,
            )
            const floor = standing(f, p.x, p.z)
            assert.ok(
              floor >= 0 && Math.abs(floor - level) <= stride,
              f.name + JSON.stringify({ from, goal, p }),
            )
            level = floor
          }
        }
        count++
      }
  }
  assert.equal(count, 1004)
})
test('the expanded map only tracks live, public goals and never routes to a combatant', async () => {
  const { routeTarget } = await import('../src/ui/hud')
  const s = new Arena({ ...defaults(), mode: 'salvage' }).state
  const me = s.actors[0],
    m = s.salvage!
  const seen = routeTarget(s, me)!
  assert.ok(m.caches.some((c) => c === seen))
  assert.ok(!s.actors.some((a) => a === seen))
  m.caches.find((c) => c === seen)!.open = true
  assert.notEqual(routeTarget(s, me), seen)
  m.bag.push(0, 1, 2, 3)
  assert.ok(m.exits.includes(routeTarget(s, me)!))
  me.hp = 0
  assert.equal(routeTarget(s, me), undefined)
  const game = new Arena({ ...defaults(), mode: 'zone' })
  for (let i = 0; i < 3; i++) {
    game.state.flag = i
    assert.equal(routeTarget(game.state, game.state.actors[0]), game.field.flags[i])
  }
  const d = new Arena(defaults()).state
  assert.equal(routeTarget(d, d.actors[0]), undefined)
  const nav = new Navigator(game.field)
  const blocked = game.field.blocks.find((b) => b.kind === 'crate')!
  assert.deepEqual(nav.trail(game.field.spawns[0], point(blocked.x, blocked.z)), [])
})

test('open ground right beside a crate always keeps its trail to every flag', () => {
  let checked = 0
  for (const f of fields) {
    if (f.theme === 'range') continue
    const nav = new Navigator(f)
    for (const b of f.blocks) {
      if (b.kind !== 'crate' || b.y - b.h / 2 > 0.01) continue
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const origin = point(b.x + i * (b.w / 2 + 0.42), b.z + j * (b.l / 2 + 0.42))
        if (isSolid(f, [], origin)) continue
        for (const goal of f.flags)
          assert.ok(nav.trail(origin, goal).length >= 2, f.name + JSON.stringify(origin))
        checked++
      }
    }
  }
  assert.ok(checked > 60, String(checked))
})

test('Cedar Camp has a clear path between the glazed wall and the starting barrier', () => {
  const f = fields[6],
    nav = new Navigator(f)
  for (let x = 1; x < 7; x += 0.1) assert.equal(isSolid(f, [], point(x, 27.5)), false)
  const lane = nav.trail(point(1.5, 27.5), point(6.5, 27.5))
  assert.ok(lane.length > 1)
  for (const p of lane) assert.equal(p.z, 27.5)
})

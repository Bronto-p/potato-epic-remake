import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Arena, defaults } from '../src/core/arena'
import { returnPoint } from '../src/core/reinforcement'
import { flat } from '../src/core/math'
import { isSolid } from '../src/core/maps'
import { sight } from '../src/core/nav'

test('reinforcements avoid the held angle, the last death spot and occupied teammates', () => {
  const g = new Arena({ ...defaults(), mode: 'team' })
  const [defender, camping] = g.state.actors
  defender.hp = 0
  for (const x of g.state.actors.slice(2)) x.hp = 0
  Object.assign(camping, { x: -2, z: 8, yaw: Math.PI })
  const safe = returnPoint(g.field, [], g.state.actors, defender, false)
  assert.ok(safe.z > 0)
  assert.ok(!isSolid(g.field, [], safe))
  assert.ok(flat(defender, safe) > 4)
  assert.ok(!sight(g.field, [], camping, { ...defender, ...safe }))
  const ally = g.state.actors[2]
  Object.assign(ally, safe, { hp: 100 })
  const next = returnPoint(g.field, [], g.state.actors, defender, false)
  assert.ok(flat(next, safe) > 1.5)
})
test('continuous game modes return on-foot to clear cover while keeping personal stats and correct side', () => {
  for (const mode of ['rush', 'team', 'skills', 'zone'] as const)
    for (let map = 0; map < 3; map++) {
      const g = new Arena({ ...defaults(), mode, map })
      g.state.phase = 'active'
      for (const player of g.state.actors) {
        player.hp = 0
        player.dead = 0
        player.deaths = 3
      }
      g.advance(new Map())
      for (const me of g.state.actors) {
        assert.equal(me.hp, 100)
        assert.equal(me.deaths, 3)
        assert.ok(!isSolid(g.field, g.state.broken, me))
        if (mode !== 'rush') assert.ok(me.team === 0 ? me.z > 0 : me.z < 0)
        for (const peer of g.state.actors) if (peer !== me) assert.ok(flat(me, peer) > 1.5, mode + '-' + map)
      }
    }
})

test('free-for-all has a clear side route when both ends are occupied', () => {
  for (let map = 0; map < 3; map++) {
    const g = new Arena({ ...defaults(), mode: 'rush', map })
    const [me, ...others] = g.state.actors
    me.hp = 0
    for (const [index, x] of [-11, 0, 11, -8, 8].entries()) {
      Object.assign(others[index], { x, z: (index < 3 ? -1 : 1) * (g.field.length * 0.5 - 3) })
    }
    const chosen = returnPoint(g.field, [], g.state.actors, me, true)
    assert.ok(!isSolid(g.field, [], chosen))
    assert.ok(others.every((a) => flat(a, chosen) >= 8))
    assert.ok(Math.abs(chosen.z) < g.field.length * 0.26)
  }
})

import * as T from 'three'
import { Impacts } from '../src/art/effects'

import test from 'node:test'
import assert from 'node:assert/strict'
import { guns, hasTube, throughScope, zoomOf } from '../src/core/gear'
import { reloadPose } from '../src/art/motion'
import { Arena, defaults, cameraActor } from '../src/core/arena'

test('every solid scope body switches to a clear lens on ADS including 2×', () => {
  for (const gun of guns)
    for (let optic = 0; optic <= 6; optic++) {
      assert.equal(throughScope(gun, optic, 1, false), hasTube(gun, optic))
      assert.equal(throughScope(gun, optic, 1, true), false)
      assert.equal(throughScope(gun, optic, 0, false), false)
      assert.ok(Number.isFinite(zoomOf(gun, optic)))
      if (optic >= 3 && gun.type !== '近战') assert.equal(throughScope(gun, optic, 1, false), true)
    }
  assert.equal(zoomOf(guns[0], 3), 2)
  assert.equal(throughScope(guns[0], 3, 0.97, false), true)
  assert.equal(throughScope(guns[5], 1, 0.97, false), true)
  assert.equal(throughScope(guns[0], 1, 0.97, false), false)
  assert.equal(throughScope(guns[2], 4, 0.97, false), false)
})
test('spectator reticle follows the surviving teammate whose camera is rendered', () => {
  const s = new Arena({ ...defaults(), mode: 'pairs' }).state
  const own = s.actors[0]
  assert.equal(cameraActor(s, 0), own)
  own.hp = 0
  const other = cameraActor(s, 0)
  assert.notEqual(other, own)
  assert.equal(other.team, own.team)
  other.hp = 0
  assert.equal(cameraActor(s, 0), own)
})
test('magazine remains attached until the support hand arrives, both return before idle', () => {
  for (const pump of [false, true]) {
    for (const t of [0, 1]) {
      for (const v of Object.values(reloadPose(t, pump))) assert.equal(v, 0)
    }
    for (let i = 1; i < 100; i++) {
      const state = reloadPose(i / 100, pump)
      assert.ok(state.travel <= state.reach + 0.001)
      assert.ok(Object.values(state).every((x) => x >= 0 && x <= 1))
    }
  }
  assert.ok(reloadPose(0.5, false).travel > 0.95)
  assert.ok(reloadPose(0.5, true).travel < 0.28)
  assert.equal(reloadPose(0.85, false).travel, 0)
})

test('concurrent fire uses one bounded draw and no expired or previous-map trails', () => {
  const scene = new T.Scene()
  const pool = new Impacts(scene)
  const camera = new T.Quaternion()
  for (let i = 0; i < 95; i++)
    pool.shot(
      {
        type: 'shot',
        gun: 0,
        head: false,
        down: false,
        by: 0,
        hit: 2,
        damage: 26,
        from: { x: 0, y: 1, z: 2 },
        to: { x: 0, y: 1, z: -8 },
      },
      true,
      camera,
    )
  pool.step(1 / 60)
  assert.equal(scene.children.length, 1)
  assert.equal(pool.count, 144)
  const mesh = scene.children[0] as T.InstancedMesh
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
  for (let i = 0; i < 25; i++) pool.step(1 / 60)
  assert.equal(pool.count, 0)
  pool.detach()
  assert.equal(scene.children.length, 0)
  pool.attach(scene)
  pool.step(1 / 60)
  assert.equal(pool.count, 0)
})

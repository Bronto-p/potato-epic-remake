import * as T from 'three'
import type { Shot } from '../core/arena'
import { guns } from '../core/gear'

// Tracers and impact flecks share one instanced draw. Recycle a bounded
// set of transforms instead of constructing and disposing geometry per hit.
const limit = 144
const forward = new T.Vector3(0, 0, 1)
export class Impacts {
  private mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), limit)
  private pool = Array.from({ length: limit }, () => ({
    center: new T.Vector3(),
    velocity: new T.Vector3(),
    turn: new T.Quaternion(),
    scale: new T.Vector3(),
    life: 0,
    trail: false,
    color: new T.Color(),
  }))
  private next = 0
  private start = new T.Vector3()
  private end = new T.Vector3()
  private delta = new T.Vector3()
  private dummy = new T.Object3D()
  get count() {
    return this.mesh.count
  }
  constructor(parent: T.Scene) {
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.setColorAt(0, new T.Color(0xffffff))
    this.mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    parent.add(this.mesh)
  }
  detach() {
    this.mesh.removeFromParent()
    this.mesh.count = 0
    this.next = 0
    for (const p of this.pool) p.life = 0
  }
  attach(scene: T.Scene) {
    scene.add(this.mesh)
  }
  private take() {
    const p = this.pool[this.next]
    this.next = (this.next + 1) % limit
    return p
  }
  shot(event: Shot, mine: boolean, camera: T.Quaternion) {
    const gun = guns[event.gun]
    const { start, end, delta } = this
    start.copy(event.from)
    end.copy(event.to)
    const distance = start.distanceTo(end)
    if (gun.type !== '近战' && distance > 0.62) {
      if (mine) start.add(delta.set(0.22, -0.17, -0.77).applyQuaternion(camera))
      delta.subVectors(end, start)
      const p = this.take(),
        len = delta.length()
      p.trail = true
      p.turn.setFromUnitVectors(forward, delta.normalize())
      p.center.lerpVectors(start, end, 0.54)
      p.scale.set(0.008, 0.008, len * 0.87)
      p.life = 0.049
      p.color.setHex(mine ? 0xffe9a6 : 0xff9159)
    }
    if (distance > 63 || distance >= gun.range - 0.001) return
    const body = event.hit >= 0
    const n = gun.pellets > 1 ? 3 : body ? 8 : 5
    for (let j = 0; j < n; j++) {
      const p = this.take()
      p.trail = false
      p.life = 0.13 + Math.random() * 0.22
      p.center.copy(end)
      p.velocity.set((Math.random() - 0.5) * 3, Math.random() * 2.55, (Math.random() - 0.5) * 3)
      p.scale.set(0.027, 0.033, 0.046 + Math.random() * 0.034)
      p.color.setHex(body ? (j % 2 ? 0xfe703c : 0xffce85) : j % 3 ? 0xffe299 : 0xe69950)
    }
  }
  step(dt: number) {
    const { mesh, dummy } = this
    let used = 0
    for (const p of this.pool) {
      if (p.life <= 0) continue
      dummy.position.copy(p.center)
      dummy.scale.copy(p.scale)
      if (p.trail) dummy.quaternion.copy(p.turn)
      else {
        dummy.rotation.set(p.life * 12, p.life * 16, p.life * 6)
        dummy.scale.multiplyScalar(Math.min(1, p.life * 8))
        p.velocity.y -= 9.81 * dt
        p.center.addScaledVector(p.velocity, dt)
      }
      dummy.updateMatrix()
      mesh.setColorAt(used, p.color)
      mesh.setMatrixAt(used++, dummy.matrix)
      p.life -= dt
    }
    if (used) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
    mesh.count = used
  }
}

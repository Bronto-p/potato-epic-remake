import * as T from 'three'
import { makeCasing } from './details'

export class Ejection {
  private mesh = makeCasing()
  private instance = new T.Object3D()
  private next = 0
  private slots = Array.from({ length: this.mesh.count }, () => ({
    life: 0,
    position: new T.Vector3(),
    velocity: new T.Vector3(),
    spin: 0,
    scale: 1,
  }))
  constructor(parent: T.Scene) {
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    parent.add(this.mesh)
  }
  clear() {
    for (const p of this.slots) p.life = 0
    this.mesh.count = 0
  }
  eject(root: T.Group, pistol: boolean) {
    const p = this.slots[this.next]
    this.next = (this.next + 1) % this.slots.length
    p.position.set(0.052, 0.057, -0.052)
    root.localToWorld(p.position)
    const scale = root.scale.x
    p.velocity
      .set(0.85 + Math.random() * 0.28, 1.32 + Math.random() * 0.35, -0.3 + Math.random() * 0.28)
      .multiplyScalar(scale)
    p.scale = scale * (pistol ? 0.69 : 1)
    p.spin = Math.random() * Math.PI
    p.life = 0.42
  }
  step(dt: number) {
    const object = this.instance
    let count = 0
    for (const p of this.slots) {
      if (p.life <= 0) continue
      p.life -= dt
      p.position.addScaledVector(p.velocity, dt)
      p.velocity.y -= 9.81 * dt
      p.spin += dt * 31
      object.position.copy(p.position)
      object.rotation.set(p.spin, p.spin * 0.64, 0.5 * p.spin)
      object.scale.setScalar(p.scale)
      object.updateMatrix()
      this.mesh.setMatrixAt(count++, object.matrix)
    }
    if (count) this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.count = count
  }
}

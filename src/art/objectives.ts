import * as T from 'three'
import { Blocks, group, label, unlit, clear, modelMat } from './blocks'
import { type State } from '../core/arena'
import { salvageGoods, siteRadius, exitRadius } from '../core/operations'
import { type Point, TAU } from '../core/math'

const teal = 0x51f7cf,
  orange = 0xff9936
function beacon(parent: T.Group, p: Point, rad: number, color: number) {
  const g = group(parent, p.x, 0.028, p.z)
  const groupA = new Blocks(),
    frame = new Blocks()
  for (let k = 0; k < 42; k++) {
    const a = (k * TAU) / 42
    groupA.box(Math.cos(a) * rad, 0, Math.sin(a) * rad, 0.128, 0.05, rad * 0.123, color, 0, -a)
    if (k % 7 === 0) {
      frame.box(Math.cos(a) * rad, 0.26, Math.sin(a) * rad, 0.14, 0.49, 0.14, 0x263a43)
      groupA.box(Math.cos(a) * rad, 0.48, Math.sin(a) * rad, 0.129, 0.23, 0.129, color)
    }
  }
  frame.mesh(g)
  groupA.mesh(g, unlit, false)
  const marker = group(g, 0, 2.9, 0)
  const b = new Blocks()
  for (const side of [-1, 1]) {
    b.box(side * 0.126, -0.29, 0, 0.079, 0.4, 0.055, color, 0, 0, -side * 0.77)
    b.box(side * 0.126, -0.132, 0, 0.079, 0.4, 0.055, color, 0, 0, -side * 0.77)
  }
  b.mesh(marker, unlit, false)
  return { g, marker }
}
export class Objectives {
  root: T.Group
  private items: T.Group[] = []
  private flags: ReturnType<typeof beacon>[] = []
  private rings: T.Mesh[] = []
  private device?: T.Group
  constructor(parent: T.Group) {
    this.root = group(parent)
  }
  build(s: State) {
    clear(this.root)
    this.flags = []
    this.items = []
    this.rings = []
    this.device = undefined
    if (s.salvage) {
      for (const item of s.salvage.caches) {
        const crate = group(this.root, item.x, 0, item.z)
        const b = new Blocks(),
          u = new Blocks()
        const c = salvageGoods[item.item].color
        b.box(0, 0.34, 0, 1.09, 0.56, 0.8, 0x263b4f)
        b.box(0, 0.321, 0, 1.11, 0.37, 0.832, 0x455260)
        b.box(0, 0.673, 0, 1.14, 0.148, 0.846, c)
        b.box(0, 0.774, 0, 0.79, 0.075, 0.591, 0x1e343f)
        for (const side of [-1, 1]) {
          for (const k of [-1, 1]) {
            b.box(k * 0.48, 0.36, side * 0.39, 0.133, 0.645, 0.121, 0x142733)
            b.box(k * 0.421, 0.432, side * 0.45, 0.146, 0.218, 0.045, 0x849495)
          }
          u.box(0, 0.364, side * 0.43, 0.354, 0.108, 0.055, c)
          u.box(side * 0.395, 1.08, 0, 0.063, 0.068, 0.063, c)
        }
        b.mesh(crate, modelMat)
        u.mesh(crate, unlit, false)
        const indicator = group(crate, 0, 1.38, 0)
        new Blocks().box(0, 0, 0, 0.252, 0.252, 0.252, c, 0, 0, Math.PI / 4).mesh(indicator, unlit, false)
        this.items.push(crate)
      }
      for (const p of s.salvage.exits) {
        const mark = beacon(this.root, p, exitRadius, teal)
        label(mark.marker, 'EXIT', 0, 0.36, 0, 1.6, 0.63, '#9affdf', '#103e41')
        this.flags.push(mark)
      }
    }
    if (s.bomb) {
      for (let j = 0; j < 2; j++) {
        const marker = beacon(this.root, s.bomb.sites[j], siteRadius, j === 0 ? orange : teal)
        label(
          marker.marker,
          j === 0 ? 'A' : 'B',
          0,
          0.37,
          0,
          0.87,
          0.88,
          '#f9f1d9',
          j === 0 ? '#ab4e1c' : '#15656f',
        )
        this.flags.push(marker)
      }
      this.device = group(this.root)
      new Blocks()
        .box(0, 0.193, 0, 0.49, 0.369, 0.366, 0x202c3e)
        .box(0, 0.27, 0, 0.52, 0.125, 0.395, 0xf18d30)
        .box(0.16, 0.496, -0.077, 0.04, 0.443, 0.04, 0x48575f)
        .mesh(this.device)
      new Blocks().box(0, 0.39, 0, 0.251, 0.062, 0.222, 0xff5336).mesh(this.device, unlit, false)
    }
    if (s.tactics) {
      for (const a of s.actors) {
        const ring = new T.Mesh(
          new T.RingGeometry(0.94, 1, 48),
          new T.MeshBasicMaterial({
            color: a.team === 0 ? 0x53edd5 : 0xfd9a4c,
            transparent: true,
            depthWrite: false,
            side: T.DoubleSide,
          }),
        )
        ring.rotation.x = -Math.PI / 2
        this.root.add(ring)
        this.rings.push(ring)
      }
    }
  }
  update(s: State, t: number, cam: T.Camera, id: number) {
    for (let i = 0; i < this.flags.length; i++) {
      const { g, marker } = this.flags[i]
      if (s.bomb) {
        g.position.x = s.bomb.sites[i].x
        g.position.z = s.bomb.sites[i].z
      }
      marker.quaternion.copy(cam.quaternion)
      marker.position.y = 2.48 + Math.sin(t * 3 + i) * 0.11
    }
    if (s.salvage)
      for (const [i, m] of this.items.entries()) {
        m.visible = !s.salvage.caches[i].open
        const marker = m.children[2]
        marker.rotation.y = t * 1.4
        marker.position.y = 1.29 + 0.084 * Math.sin(t * 3 + i)
      }
    if (s.bomb && this.device) {
      this.device.visible = s.bomb.carrier !== id || s.bomb.planted
      this.device.position.copy(s.bomb.device)
      if (s.bomb.carrier >= 0) this.device.position.y += 2.07
      this.device.rotation.y = t
    }
    if (s.tactics)
      for (const a of s.actors) {
        const m = this.rings[a.id],
          u = s.tactics.pulse[a.id] / 0.56
        m.visible = u > 0
        m.position.set(a.x, a.y + 0.041, a.z)
        m.scale.setScalar(0.3 + (1 - u) * 6.2)
        ;(m.material as T.MeshBasicMaterial).opacity = u
      }
  }
}

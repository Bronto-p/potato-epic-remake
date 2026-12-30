import * as T from 'three'
import { Blocks, group, label, unlit, clear, furMat, modelMat } from './blocks'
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
// A plank chest with iron corners. The lid seam glows in the colour of what is inside.
function chest(parent: T.Group, color: number) {
  const wood = new Blocks(),
    iron = new Blocks(),
    glow = new Blocks()
  const planks = [0x8d6236, 0x7c5530, 0x966b3d]
  for (let k = 0; k < 3; k++) {
    wood.box(0, 0.125 + k * 0.15, 0, 1.04, 0.146, 0.7, planks[k])
    wood.box(0, 0.62, (k - 1) * 0.234, 1.04, 0.13, 0.23, planks[2 - k])
  }
  wood.box(0, 0.7, 0, 1.04, 0.05, 0.47, planks[1])
  glow.box(0, 0.527, 0, 1.0, 0.045, 0.67, color)
  for (const x of [-0.47, 0.47]) {
    iron.box(x, 0.3, 0, 0.14, 0.46, 0.76, 0x3d444c)
    iron.box(x, 0.635, 0, 0.14, 0.15, 0.76, 0x464e57)
    iron.box(x, 0.715, 0, 0.14, 0.055, 0.51, 0x525b65)
    for (const z of [-0.385, 0.385])
      for (const y of [0.16, 0.42]) iron.box(x, y, z, 0.05, 0.05, 0.03, 0xaab3ba)
  }
  for (const z of [-0.375, 0.375]) {
    iron.box(0, 0.525, z, 0.2, 0.25, 0.06, 0xc9a24a)
    glow.box(0, 0.5, z * 1.08, 0.07, 0.09, 0.03, color)
  }
  wood.mesh(parent, furMat)
  iron.mesh(parent, modelMat)
  glow.mesh(parent, unlit, false)
}
const beamShape = new T.CylinderGeometry(0.16, 0.24, 2.6, 16, 1, true).translate(0, 1.3, 0)
const beamMat = (color: number) =>
  new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    // Bright in the middle, gone at the rim, thinning out with height.
    vertexShader: `varying float h;
      varying float rim;
      void main(){
        h=uv.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*vec3(position.x,0.,position.z));
        rim=abs(dot(n,normalize(vec3(p.x,0.,p.z))));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `varying float h;
      varying float rim;
      uniform vec3 tint;
      void main(){gl_FragColor=vec4(tint*.2*pow(rim,2.2)*pow(1.-h,2.2),1.);}`,
  })
// 土豆包: a burlap sack of potatoes with a fuse box strapped on.
function sack(parent: T.Group) {
  const cloth = new Blocks(),
    kit = new Blocks(),
    lamp = new Blocks()
  cloth.box(0, 0.05, 0, 0.6, 0.1, 0.5, 0xa98350)
  cloth.box(0, 0.21, 0, 0.68, 0.24, 0.57, 0xb99160)
  cloth.box(0, 0.4, 0, 0.58, 0.16, 0.48, 0xc39c69)
  cloth.box(0, 0.52, 0, 0.5, 0.08, 0.4, 0xa98350)
  for (const [x, z, h, r, c] of [
    [-0.13, -0.08, 0.6, 0.2, 0xc99a4e],
    [0.1, -0.05, 0.63, 0.22, 0xb98540],
    [-0.02, 0.1, 0.59, 0.19, 0xd3a75c],
  ])
    cloth.box(x, h, z, r, 0.15, r * 0.8, c, x * 3)
  kit.box(0, 0.24, 0, 0.71, 0.07, 0.6, 0x2a2d33)
  kit.box(0, 0.26, 0.31, 0.3, 0.21, 0.09, 0x33373f)
  kit.box(0.19, 0.55, 0.26, 0.035, 0.5, 0.035, 0x8a9298)
  lamp.box(0, 0.285, 0.36, 0.2, 0.08, 0.02, 0xff4b2e)
  lamp.box(0.19, 0.82, 0.26, 0.07, 0.07, 0.07, 0xff4b2e)
  cloth.mesh(parent, furMat)
  kit.mesh(parent, modelMat)
  lamp.mesh(parent, unlit, false)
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
        const c = salvageGoods[item.item].color
        chest(crate, c)
        const indicator = group(crate, 0, 1.38, 0)
        new Blocks().box(0, 0, 0, 0.2, 0.2, 0.2, c, 0, 0, Math.PI / 4).mesh(indicator, unlit, false)
        const beam = new T.Mesh(beamShape, beamMat(c))
        beam.position.y = 0.7
        crate.add(beam)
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
      sack(this.device)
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
        const marker = m.children[3]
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

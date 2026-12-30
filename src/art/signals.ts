import * as T from 'three'
import { cameraActor, type State } from '../core/arena'
import { fields, zoneRadius, flagColor } from '../core/maps'
import { type Actor } from '../core/physics'
import { TAU } from '../core/math'
import { sight } from '../core/nav'
import { Blocks, group, modelMat, unlit } from './blocks'

// The coloured panels share the same ownership as the capture radius.
// The luff is pinned to the pole. Folds build up downwind towards the fly.
export class Standard {
  private root: T.Group
  private paint = new T.Color()
  private wave = { value: 0 }
  private band: T.MeshBasicMaterial
  constructor(parent: T.Object3D) {
    const pole = group(parent)
    this.root = pole
    const frame = new Blocks(),
      lights = new Blocks(),
      bands = new Blocks()
    frame.box(0, 0.076, 0, 0.44, 0.152, 0.44, 0x212935)
    frame.box(0, 1.75, 0, 0.072, 3.5, 0.072, 0x28394a)
    frame.box(0, 0.325, 0, 0.137, 0.56, 0.137, 0x38424b)
    for (const y of [0.57, 2.53, 3.39]) frame.box(0, y, 0, 0.116, 0.115, 0.116, 0xfff5e4)
    lights.box(0, 3.52, 0, 0.116, 0.095, 0.116, 0xfff3c7)
    for (let i = 0; i < 56; i++) {
      const theta = (i * TAU) / 56,
        x = zoneRadius * Math.cos(theta),
        z = zoneRadius * Math.sin(theta)
      const tick = i % 7 === 0
      bands.box(x, 0.028, z, tick ? 0.19 : 0.095, 0.048, 0.412, 0xffffff, 0, -theta)
      if (tick) {
        frame.box(x, 0.096, z, 0.19, 0.18, 0.26, 0x263346, 0, -theta)
        bands.box(x, 0.208, z, 0.153, 0.065, 0.202, 0xffffff, 0, -theta)
      }
    }
    this.band = new T.MeshBasicMaterial({ vertexColors: true })
    frame.mesh(pole, modelMat)
    lights.mesh(pole, unlit, false)
    bands.mesh(pole, this.band, false)
    const cloth = new T.Mesh(
      new T.PlaneGeometry(1, 1, 24, 12),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { paint: { value: this.paint }, time: this.wave },
        vertexShader: `varying vec2 coords;
      varying float light;
      uniform float time;
      void main(){
        coords=uv;
        float u=uv.x;
        float fold=6.2*u-time*4.0+(uv.y-.5)*.53;
        float ripple=12.0*u-time*5.1+1.3*uv.y;
        float z=u*(.142*sin(fold)+.062*sin(ripple));
        float y=2.57+uv.y*.79-u*u*.107 + .034*u*sin(1.7*ripple);
        float cut=.153*max(0.,(u-.52)/.48)*(1.-abs(uv.y*2.-1.));
        light=.86+.14*cos(fold)+.09*cos(ripple);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(.04+1.36*u-cut,y,z,1.);
      }`,
        fragmentShader: `varying vec2 coords;
      varying float light;
      uniform vec3 paint;
      void main(){
        float d=coords.x + abs(coords.y-.5)*.47;
        vec3 c=paint;
        if(coords.x<.05||coords.y<.045||coords.y>.955)c=vec3(.027,.024,.018);
        if(abs(coords.y-.5)<.272 && (abs(d-.478)<.044 || abs(d-.65)<.044))c=vec3(1.,.95,.78);
        gl_FragColor=vec4(c*light,1.);
        #include <colorspace_fragment>
      }`,
      }),
    )
    // The vertex program moves the panel well away from the source plane.
    cloth.frustumCulled = false
    pole.add(cloth)
  }
  update(s: State, id: number, time: number) {
    this.root.position.copy(fields[s.options.map].flags[s.flag])
    this.paint.setHex(flagColor(s.occupier, s.actors[id].team))
    this.band.color.copy(this.paint)
    this.wave.value = time
  }
}

export function showFriendly(s: State, observer: Actor, other: Actor) {
  return (
    observer.hp > 0 &&
    observer.id !== other.id &&
    other.team === observer.team &&
    other.hp > 0 &&
    sight(fields[s.options.map], s.broken, observer, other)
  )
}

// At most four squadmates. Batch all of their depth-tested pennants into a
// single draw. The emitter is above the ears and moves down when crouching.
export class SquadSignals {
  private centers = new T.BufferAttribute(new Float32Array(4 * 4 * 3), 3).setUsage(T.DynamicDrawUsage)
  private screen = new T.Vector2()
  private aim = new T.Vector2()
  private mesh: T.Mesh
  constructor(parent: T.Object3D) {
    const geometry = new T.BufferGeometry(),
      indices: number[] = [],
      offsets: number[] = []
    for (let i = 0; i < this.centers.count; i += 4) {
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
      offsets.push(-10, 0, 10, 0, 10, 13, -10, 13)
    }
    geometry.setIndex(indices)
    geometry.setAttribute('position', this.centers)
    geometry.setAttribute('offset', new T.Float32BufferAttribute(offsets, 2))
    const badge = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { screen: { value: this.screen }, aim: { value: this.aim } },
      vertexShader: `attribute vec2 offset;
      varying vec2 pixel;
      uniform vec2 screen,aim;
      void main(){
        vec4 c=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec2 center=c.xy*screen*.5/max(.01,c.w);
        if(c.w<.05||length(center+vec2(0.,7.)-aim)<26.)c=vec4(-2.,-2.,2.,1.);
        c.xy+=2.*offset*c.w/screen;
        pixel=offset;
        gl_Position=c;
      }`,
      fragmentShader: `varying vec2 pixel;
      void main(){
        float x=abs(pixel.x),h=pixel.y-.55*x;
        float edge=min(9.4-x,min(h-.65,7.7-h));
        if(edge<0.)discard;
        vec3 col=edge<1.3?vec3(.018,.017,.026):edge<2.35?vec3(1.,.976,.89):vec3(.034,.39,1.);
        gl_FragColor=vec4(col,smoothstep(0.,.75,edge));
        #include <colorspace_fragment>
      }`,
    })
    this.mesh = new T.Mesh(geometry, badge)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 12
    parent.add(this.mesh)
  }
  update(s: State, id: number, w: number, h: number, aim: T.Vector2) {
    this.screen.set(w, h)
    this.aim.copy(aim)
    const observer = cameraActor(s, id)
    let n = 0
    for (const a of s.actors) {
      if (!showFriendly(s, observer, a)) continue
      const y = a.y + 2.1 - 0.48 * a.low
      for (let k = 0; k < 4; k++) this.centers.setXYZ(n++, a.x, y, a.z)
      if (n >= this.centers.count) break
    }
    this.mesh.visible = n > 0
    this.mesh.geometry.setDrawRange(0, (n / 4) * 6)
    if (n) this.centers.needsUpdate = true
  }
}

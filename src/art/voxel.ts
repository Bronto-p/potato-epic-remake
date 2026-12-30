import * as T from 'three'
import { averages, layers, tileAtlas } from './tiles'

// Blocks sit on a half-metre lattice, so slabs, stairs and thin walls share
// one mesher with full cubes. Light is baked into a volume on that lattice.
export const CELL = 0.5
interface Material {
  top: number
  side: number
  bottom: number
  cut: boolean
}
const mats: Record<string, Partial<Record<'top' | 'side' | 'bottom', string>>> = {
  turf: { top: 'grass', side: 'turf', bottom: 'dirt' },
  snowturf: { top: 'snow', side: 'snowside', bottom: 'stone' },
  log: { top: 'rings', side: 'bark', bottom: 'rings' },
  post: { top: 'rings', side: 'lacquer', bottom: 'rings' },
}
const cutouts = new Set(['leaves', 'blossom', 'needles', 'autumn'])
const names: string[] = ['air']
const table: Material[] = [{ top: 0, side: 0, bottom: 0, cut: false }]
const index = new Map<string, number>()
export function material(name: string) {
  let id = index.get(name)
  if (id !== undefined) return id
  const m = mats[name] ?? {},
    base = layers[name] ?? layers.stone
  id = table.length
  table.push({
    top: m.top ? layers[m.top] : base,
    side: m.side ? layers[m.side] : base,
    bottom: m.bottom ? layers[m.bottom] : base,
    cut: cutouts.has(name),
  })
  names.push(name)
  index.set(name, id)
  return id
}

export interface Lamp {
  x: number
  y: number
  z: number
  color: [number, number, number]
  power: number
  reach: number
}
export interface Climate {
  sun: T.Vector3
  sunColor: T.Color
  sky: T.Color
  ground: T.Color
}
// Uniforms are shared by blocks, characters and weapons in the active scene.
export const light = {
  volume: { value: null as T.Data3DTexture | null },
  origin: { value: new T.Vector3() },
  extent: { value: new T.Vector3(1, 1, 1) },
  sky: { value: new T.Color(0.5, 0.6, 0.8) },
  floor: { value: new T.Color(0.3, 0.28, 0.25) },
  sunDir: { value: new T.Vector3(0, 1, 0) },
  haze: { value: new T.Color(0.6, 0.7, 0.8) },
  glow: { value: new T.Color(1, 0.8, 0.5) },
  density: { value: 0.01 },
  time: { value: 0 },
  // Where the scene being drawn sits in the world. The first person weapon
  // has its own camera, but stands in the same light as everything else.
  place: { value: new T.Matrix4() },
  studio: { value: 0 },
}
const RANGE = 5

export const lightGLSL = `
  uniform mediump sampler3D volume; uniform vec3 volOrigin, volExtent, skyLight, floorLight;
  vec4 volumeAt(vec3 p){
    vec3 q=(p-volOrigin)/volExtent;
    // The hills beyond the lattice stand in the open.
    if(q.x<0.||q.z<0.||q.x>1.||q.z>1.||q.y>1.)return vec4(0.,0.,0.,1.);
    vec4 v=texture(volume,clamp(q,vec3(.001),vec3(.999)).xzy);
    return vec4(v.rgb*v.rgb*${RANGE.toFixed(1)},v.a*v.a);
  }
  vec3 ambientAt(vec3 p,vec3 n){
    vec4 v=volumeAt(p+n*.27);
    vec3 dome=mix(floorLight,skyLight,.5+.5*n.y);
    return v.rgb+dome*(v.a*.92+.08);
  }`
export const hazeGLSL = `
  uniform vec3 hazeColor,glowColor,sunDir; uniform float hazeDensity;
  vec3 airlight(vec3 color,vec3 p,vec3 eye){
    vec3 d=p-eye; float len=length(d); d/=max(len,.001);
    float lift=exp(-max(0.,(p.y+eye.y)*.5)*.055);
    float f=1.-exp(-pow(len*hazeDensity,1.35)*lift);
    float s=max(0.,dot(d,sunDir));
    return mix(color,hazeColor+glowColor*(pow(s,7.)*.55+pow(s,48.)*.6),f);
  }`
export function bindLight(u: Record<string, T.IUniform>) {
  u.volume = light.volume
  u.volOrigin = light.origin
  u.volExtent = light.extent
  u.skyLight = light.sky
  u.floorLight = light.floor
  u.hazeColor = light.haze
  u.glowColor = light.glow
  u.sunDir = light.sunDir
  u.hazeDensity = light.density
  u.now = light.time
  u.place = light.place
  u.studio = light.studio
}
// Characters, guns and props read the same baked light as the walls.
export function litModel(s: {
  uniforms: Record<string, T.IUniform>
  vertexShader: string
  fragmentShader: string
}) {
  bindLight(s.uniforms)
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nuniform mat4 place;varying vec3 vWorld,vFace;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 litAt=vec4(transformed,1.);vec3 litN=objectNormal;
      #ifdef USE_INSTANCING
        litAt=instanceMatrix*litAt;litN=mat3(instanceMatrix)*litN;
      #endif
      vWorld=(place*modelMatrix*litAt).xyz;vFace=normalize(mat3(place)*mat3(modelMatrix)*litN);`,
    )
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      precision highp sampler3D;
      uniform float studio;uniform mat4 place;varying vec3 vWorld,vFace;${lightGLSL}${hazeGLSL}`,
    )
    .replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      if(studio<.5){
        vec3 fn=normalize(vFace);
        vec3 ambient=ambientAt(vWorld,fn);
        float skyOpen=volumeAt(vWorld+fn*.27).a;
        reflectedLight.indirectDiffuse=ambient*diffuseColor.rgb;
        vec3 toEye=normalize(cameraPosition-vWorld);
        vec3 mirrored=reflect(-toEye,fn);
        float fres=.04+.96*pow(1.-max(0.,dot(normalize(vViewPosition),normal)),5.);
        vec3 seen=mix(floorLight,skyLight*1.2,smoothstep(-.2,.6,mirrored.y));
        reflectedLight.indirectSpecular=(seen*skyOpen+ambient*.5)*fres*(1.-roughnessFactor)*.9;
      }`,
    )
    .replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\nif(studio<.5)gl_FragColor.rgb=airlight(gl_FragColor.rgb,vWorld,(place*vec4(cameraPosition,1.)).xyz);',
    )
}

let solidMat: T.MeshStandardMaterial | undefined, leafMat: T.MeshStandardMaterial | undefined
export function voxelMaterial(cut = false) {
  const existing = cut ? leafMat : solidMat
  if (existing) return existing
  const atlas = tileAtlas()
  const m = new T.MeshStandardMaterial({ side: cut ? T.DoubleSide : T.FrontSide, fog: false })
  m.defines = { ...m.defines, ...(cut ? { LEAF: 1 } : {}) }
  m.customProgramCacheKey = () => 'voxel' + cut
  m.onBeforeCompile = (s) => {
    bindLight(s.uniforms)
    s.uniforms.albedo = { value: atlas.albedo }
    s.uniforms.surface = { value: atlas.surface }
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float layer; attribute vec2 st; varying vec3 vWorld; varying vec3 vFace; flat varying float vLayer; varying vec2 vSt; uniform float now;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef LEAF
          vec3 swayAt=(modelMatrix*vec4(position,1.)).xyz;
          float gust=sin(now*1.3+swayAt.x*.6+swayAt.z*.4)+.5*sin(now*2.7+swayAt.z*1.7+swayAt.y);
          transformed+=vec3(gust*.028,sin(now*1.9+swayAt.x*2.)*.012,gust*.021)*(st.x<-50.?1.:clamp(st.y*1.6,0.,1.6));
        #endif`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vWorld=(modelMatrix*vec4(transformed,1.)).xyz; vFace=normalize(mat3(modelMatrix)*objectNormal); vLayer=layer; vSt=st;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray albedo,surface; uniform float now;
        varying vec3 vWorld,vFace; flat varying float vLayer; varying vec2 vSt;
        ${lightGLSL} ${hazeGLSL}
        vec4 texel; vec3 faceU,faceV;
        float cellHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 an=abs(vFace); vec2 tuv;
        if(vSt.x>-50.){tuv=vSt;faceU=vec3(1.,0.,0.);faceV=vec3(0.,1.,0.);}
        else if(an.y>.5){tuv=vWorld.xz;faceU=vec3(1.,0.,0.);faceV=vec3(0.,0.,1.);}
        else if(an.x>.5){tuv=vWorld.zy;faceU=vec3(0.,0.,1.);faceV=vec3(0.,1.,0.);}
        else{tuv=vWorld.xy;faceU=vec3(1.,0.,0.);faceV=vec3(0.,1.,0.);}
        vec4 paint=texture(albedo,vec3(tuv,vLayer)); texel=texture(surface,vec3(tuv,vLayer));
        #ifdef LEAF
          if(paint.a<.42)discard;
        #endif
        diffuseColor.rgb=paint.rgb;
        #ifndef LEAF
          vec3 cell=floor(vWorld-vFace*.02);
          float broad=sin(vWorld.x*.31+sin(vWorld.z*.23)*2.)*sin(vWorld.z*.27+vWorld.y*.4);
          diffuseColor.rgb*=.965+.07*cellHash(cell)+.035*broad;
        #endif`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.16,texel.b);')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 bump=texel.xyz*2.-1.; bump.z=0.;
        float bumpFade=1.-smoothstep(9.,34.,length(vViewPosition));
        vec3 worldNormal=normalize(vFace*(gl_FrontFacing?1.:-1.)+(faceU*bump.x+faceV*bump.y)*bumpFade);
        #ifdef LEAF
          worldNormal=normalize(vec3(0.,.8,0.)+vFace*.45+(faceU*bump.x+faceV*bump.y)*.4);
        #endif
        normal=normalize((viewMatrix*vec4(worldNormal,0.)).xyz);`,
      )
      .replace(
        '#include <aomap_fragment>',
        `vec3 openLight=ambientAt(vWorld,vFace);
        float skyOpen=volumeAt(vWorld+vFace*.27).a;
        vec3 lit=mix(openLight,ambientAt(vWorld,worldNormal),.5);
        reflectedLight.indirectDiffuse=lit*diffuseColor.rgb;
        vec3 toEye=normalize(cameraPosition-vWorld);
        vec3 mirrored=reflect(-toEye,worldNormal);
        float fres=.03+.97*pow(1.-max(0.,dot(toEye,worldNormal)),5.);
        vec3 seen=mix(floorLight*.6,mix(hazeColor,skyLight*1.25,smoothstep(0.,.5,mirrored.y)),smoothstep(-.12,.08,mirrored.y));
        reflectedLight.indirectSpecular=(seen*skyOpen+openLight*.35)*fres*texel.b*.85;
        #ifdef LEAF
          float through=pow(max(0.,dot(-toEye,sunDir)),3.);
          reflectedLight.directDiffuse+=reflectedLight.directDiffuse*through*1.6+diffuseColor.rgb*glowColor*through*.12*skyOpen;
        #endif
        totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*texel.a*3.4;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        gl_FragColor.rgb=airlight(gl_FragColor.rgb,vWorld,cameraPosition);`,
      )
  }
  if (cut) leafMat = m
  else solidMat = m
  return m
}
// Shadows from leaves keep their holes.
let leafDepth: T.MeshDepthMaterial | undefined
function leafShadow() {
  if (leafDepth) return leafDepth
  leafDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  leafDepth.onBeforeCompile = (s) => {
    s.uniforms.albedo = { value: tileAtlas().albedo }
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float layer;attribute vec2 st;varying vec3 vW;varying vec3 vN;varying vec2 vSt;flat varying float vL;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vN=normal;vL=layer;vSt=st;',
      )
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray albedo;varying vec3 vW;varying vec3 vN;varying vec2 vSt;flat varying float vL;',
      )
      .replace(
        '#include <map_fragment>',
        'vec2 q=vSt.x>-50.?vSt:abs(vN.y)>.5?vW.xz:abs(vN.x)>.5?vW.zy:vW.xy;if(texture(albedo,vec3(q,vL)).a<.42)discard;',
      )
  }
  return leafDepth
}

class Sheet {
  p: number[] = []
  n: number[] = []
  l: number[] = []
  st: number[] = []
  i: number[] = []
  quad(a: number[], u: number[], v: number[], n: number[], layer: number, st?: number[]) {
    const k = this.p.length / 3
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ])
      this.p.push(a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t, a[2] + u[2] * s + v[2] * t)
    for (let q = 0; q < 4; q++) {
      this.n.push(n[0], n[1], n[2])
      this.l.push(layer)
      if (st) this.st.push(st[q * 2], st[q * 2 + 1])
      else this.st.push(-99, 0)
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  mesh(cut: boolean) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute(
      'normal',
      new T.Int8BufferAttribute(
        this.n.map((v) => Math.round(v * 127)),
        3,
        true,
      ),
    )
    g.setAttribute('layer', new T.Uint8BufferAttribute(this.l, 1))
    g.setAttribute('st', new T.Float32BufferAttribute(this.st, 2))
    g.setIndex(this.i)
    g.computeBoundingSphere()
    const m = new T.Mesh(g, voxelMaterial(cut))
    m.castShadow = m.receiveShadow = true
    if (cut) m.customDepthMaterial = leafShadow()
    return m
  }
}
const axes = [
  [0, 1, 2],
  [1, 2, 0],
  [2, 0, 1],
]

export class Voxels {
  readonly nx: number
  readonly ny: number
  readonly nz: number
  private ids: Uint8Array
  private free = new Sheet()
  private plants = new Sheet()
  lamps: Lamp[] = []
  constructor(
    readonly ox: number,
    readonly oy: number,
    readonly oz: number,
    w: number,
    h: number,
    d: number,
  ) {
    this.nx = Math.round(w / CELL)
    this.ny = Math.round(h / CELL)
    this.nz = Math.round(d / CELL)
    this.ids = new Uint8Array(this.nx * this.ny * this.nz)
  }
  private at(x: number, y: number, z: number) {
    return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz
      ? 0
      : this.ids[x + this.nx * (z + this.nz * y)]
  }
  has(x: number, y: number, z: number) {
    return (
      this.at(
        Math.floor((x - this.ox) / CELL),
        Math.floor((y - this.oy) / CELL),
        Math.floor((z - this.oz) / CELL),
      ) > 0
    )
  }
  // Corner to corner in metres. `keep` leaves whatever is already placed.
  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, name: string, keep = false) {
    const id = name === 'air' ? 0 : material(name)
    const r = (v: number, o: number, n: number) => Math.min(n, Math.max(0, Math.round((v - o) / CELL)))
    const ax = r(Math.min(x0, x1), this.ox, this.nx),
      bx = r(Math.max(x0, x1), this.ox, this.nx)
    const ay = r(Math.min(y0, y1), this.oy, this.ny),
      by = r(Math.max(y0, y1), this.oy, this.ny)
    const az = r(Math.min(z0, z1), this.oz, this.nz),
      bz = r(Math.max(z0, z1), this.oz, this.nz)
    for (let y = ay; y < by; y++)
      for (let z = az; z < bz; z++)
        for (let x = ax; x < bx; x++) {
          const i = x + this.nx * (z + this.nz * y)
          if (!keep || !this.ids[i]) this.ids[i] = id
        }
    return this
  }
  // Centre and size, matching the gameplay blocks.
  put(x: number, y: number, z: number, w: number, h: number, d: number, name: string, keep = false) {
    return this.fill(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, name, keep)
  }
  // Off-lattice trim such as rails, posts and signs. Textures still use world space.
  trim(x: number, y: number, z: number, w: number, h: number, d: number, name: string, decal = false) {
    const m = table[material(name)],
      s = m.cut ? this.plants : this.free
    const a = [x - w / 2, y - h / 2, z - d / 2],
      b = [x + w / 2, y + h / 2, z + d / 2]
    const st = decal ? [0, 0, 1, 0, 1, 1, 0, 1] : undefined
    s.quad([b[0], a[1], b[2]], [0, 0, -d], [0, h, 0], [1, 0, 0], m.side, st)
    s.quad([a[0], a[1], a[2]], [0, 0, d], [0, h, 0], [-1, 0, 0], m.side, st)
    s.quad([a[0], b[1], b[2]], [w, 0, 0], [0, 0, -d], [0, 1, 0], m.top, st)
    s.quad([a[0], a[1], a[2]], [w, 0, 0], [0, 0, d], [0, -1, 0], m.bottom, st)
    s.quad([a[0], a[1], b[2]], [w, 0, 0], [0, h, 0], [0, 0, 1], m.side, st)
    s.quad([b[0], a[1], a[2]], [-w, 0, 0], [0, h, 0], [0, 0, -1], m.side, st)
    return this
  }
  plant(x: number, y: number, z: number, size: number, name: string, turn = 0.6) {
    const layer = layers[name]
    for (const a of [turn, turn + Math.PI / 2]) {
      const c = (Math.cos(a) * size) / 2,
        s = (Math.sin(a) * size) / 2
      this.plants.quad(
        [x - c, y, z - s],
        [2 * c, 0, 2 * s],
        [0, size, 0],
        [Math.sin(a), 0, -Math.cos(a)],
        layer,
        [0, 0.02, 1, 0.02, 1, 0.98, 0, 0.98],
      )
    }
    return this
  }
  // Rolling country outside the playable lattice, as wide stepped blocks.
  hills(
    height: (x: number, z: number) => number,
    cell: number,
    reach: number,
    hole: [number, number],
    name: string,
  ) {
    const m = table[material(name)],
      n = Math.ceil(reach / cell)
    const at = (i: number, j: number) => {
      const x = (i + 0.5) * cell,
        z = (j + 0.5) * cell
      if (Math.abs(x) < hole[0] && Math.abs(z) < hole[1]) return NaN
      return Math.hypot(x, z) > reach ? NaN : height(x, z)
    }
    for (let j = -n; j < n; j++)
      for (let i = -n; i < n;) {
        const y = at(i, j)
        if (Number.isNaN(y)) {
          i++
          continue
        }
        let run = 1
        while (i + run < n && at(i + run, j) === y) run++
        const x0 = i * cell,
          z0 = j * cell,
          w = run * cell
        this.free.quad([x0, y, z0 + cell], [w, 0, 0], [0, 0, -cell], [0, 1, 0], m.top)
        i += run
      }
    const wall = (y: number, low: number, a: number[], u: number[], normal: number[]) => {
      if (y <= low) return
      // The grass fringe belongs on the first metre only.
      const lip = Math.max(low, y - 1)
      this.free.quad([a[0], lip, a[1]], u, [0, y - lip, 0], normal, m.side)
      if (lip > low) this.free.quad([a[0], low, a[1]], u, [0, lip - low, 0], normal, m.bottom)
    }
    for (let j = -n; j < n; j++)
      for (let i = -n; i < n; i++) {
        const y = at(i, j)
        if (Number.isNaN(y)) continue
        const x0 = i * cell,
          z0 = j * cell,
          x1 = x0 + cell,
          z1 = z0 + cell
        const low = (q: number) => (Number.isNaN(q) ? y : q)
        // Only faces that can be seen from the middle.
        if (x0 > 0) wall(y, low(at(i - 1, j)), [x0, z0], [0, 0, cell], [-1, 0, 0])
        else wall(y, low(at(i + 1, j)), [x1, z1], [0, 0, -cell], [1, 0, 0])
        if (z0 > 0) wall(y, low(at(i, j - 1)), [x1, z0], [-cell, 0, 0], [0, 0, -1])
        else wall(y, low(at(i, j + 1)), [x0, z1], [cell, 0, 0], [0, 0, 1])
      }
    return this
  }
  lamp(x: number, y: number, z: number, color: number, power = 3, reach = 8) {
    const c = new T.Color(color)
    this.lamps.push({ x, y, z, color: [c.r, c.g, c.b], power, reach })
    return this
  }

  private build() {
    const solid = this.free,
      leaves = this.plants,
      dims = [this.nx, this.ny, this.nz],
      org = [this.ox, this.oy, this.oz]
    const pos = [0, 0, 0]
    const look = (d: number, a: number, u: number, b: number, v: number, c: number) => {
      pos[d] = a
      pos[u] = b
      pos[v] = c
      return this.at(pos[0], pos[1], pos[2])
    }
    for (const [d, u, v] of axes) {
      const U = dims[u],
        V = dims[v],
        mask = new Int16Array(U * V)
      for (const sign of [1, -1]) {
        const normal = [0, 0, 0]
        normal[d] = sign
        for (let a = 0; a < dims[d]; a++) {
          let any = false
          for (let c = 0; c < V; c++)
            for (let b = 0; b < U; b++) {
              const id = look(d, a, u, b, v, c)
              let face = -1
              if (id) {
                const next = look(d, a + sign, u, b, v, c)
                const cut = table[id].cut
                if (!next || (table[next].cut && !cut)) {
                  face = d === 1 ? (sign > 0 ? table[id].top : table[id].bottom) : table[id].side
                  // The buried underside of the lattice is never seen.
                  if (d === 1 && sign < 0 && a === 0) face = -1
                  if (face >= 0 && cut) face += 512
                }
              }
              mask[b + c * U] = face
              if (face >= 0) any = true
            }
          if (!any) continue
          for (let c = 0; c < V; c++)
            for (let b = 0; b < U;) {
              const face = mask[b + c * U]
              if (face < 0) {
                b++
                continue
              }
              let w = 1
              while (b + w < U && mask[b + w + c * U] === face) w++
              let h = 1
              grow: for (; c + h < V; h++)
                for (let k = 0; k < w; k++) if (mask[b + k + (c + h) * U] !== face) break grow
              for (let q = 0; q < h; q++) mask.fill(-1, b + (c + q) * U, b + w + (c + q) * U)
              const o = [0, 0, 0],
                du = [0, 0, 0],
                dv = [0, 0, 0]
              o[d] = org[d] + (a + (sign > 0 ? 1 : 0)) * CELL
              o[u] = org[u] + b * CELL
              o[v] = org[v] + c * CELL
              du[u] = w * CELL
              dv[v] = h * CELL
              const sheet = face >= 512 ? leaves : solid
              if (sign > 0) sheet.quad(o, du, dv, normal, face & 511)
              else sheet.quad(o, dv, du, normal, face & 511)
              b += w
            }
        }
      }
    }
  }

  // Lamps cast real shadows into the volume, sunlit surfaces bounce their own
  // colour back, and the alpha channel is how much open sky a point can see.
  private bake(c: Climate) {
    const { nx, ny, nz, ids } = this,
      total = ids.length
    const rgb = new Float32Array(total * 3),
      sky = new Float32Array(total)
    const stride = nx * nz
    const opaque = new Uint8Array(total)
    for (let i = 0; i < total; i++) opaque[i] = ids[i] ? (table[ids[i]].cut ? 1 : 2) : 0
    const march = (x: number, y: number, z: number, dx: number, dy: number, dz: number, n: number) => {
      let pass = 1
      for (let k = 0; k < n; k++) {
        x += dx
        y += dy
        z += dz
        const i = Math.floor(x),
          j = Math.floor(y),
          q = Math.floor(z)
        if (j >= ny || i < 0 || q < 0 || i >= nx || q >= nz) return pass
        if (j < 0) return 0
        const o = opaque[i + nx * (q + nz * j)]
        if (o === 2) return 0
        if (o === 1) {
          pass *= 0.62
          if (pass < 0.12) return 0
        }
      }
      return pass
    }
    const dirs: number[][] = [[0, 1, 0, 1.5]]
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + 0.3
      dirs.push([Math.cos(a) * 0.62, 0.78, Math.sin(a) * 0.62, 1.15])
      dirs.push([Math.cos(a + 0.5) * 0.92, 0.38, Math.sin(a + 0.5) * 0.92, 0.7])
    }
    const weight = dirs.reduce((n, d) => n + d[3], 0)
    const sun = c.sun,
      sunMax = [c.sunColor.r, c.sunColor.g, c.sunColor.b]
    const near = [1, -1, nx, -nx, stride, -stride]
    for (let y = 0; y < ny; y++)
      for (let z = 0; z < nz; z++)
        for (let x = 0; x < nx; x++) {
          const i = x + nx * (z + nz * y)
          if (opaque[i] === 2) continue
          let touch = -1
          if (y > 0 && opaque[i - stride] === 2) touch = i - stride
          else if (x > 0 && opaque[i - 1] === 2) touch = i - 1
          else if (x < nx - 1 && opaque[i + 1] === 2) touch = i + 1
          else if (z > 0 && opaque[i - nx] === 2) touch = i - nx
          else if (z < nz - 1 && opaque[i + nx] === 2) touch = i + nx
          else if (y < ny - 1 && opaque[i + stride] === 2) touch = i + stride
          if (touch < 0 && (x ^ y ^ z) & 1) {
            // Open air is only sampled by characters. Half the cells are filled in below.
            sky[i] = -1
            continue
          }
          let open = 0
          for (const d of dirs) open += d[3] * march(x + 0.5, y + 0.5, z + 0.5, d[0], d[1], d[2], 26)
          sky[i] = open / weight
          if (touch >= 0) {
            const reach = march(x + 0.5, y + 0.5, z + 0.5, sun.x, sun.y, sun.z, 44)
            if (reach > 0) {
              const t = averages[table[ids[touch]].top]
              for (let k = 0; k < 3; k++) rgb[i * 3 + k] += t[k] * sunMax[k] * reach * 0.21
            }
          }
        }
    for (let i = 0; i < total; i++)
      if (sky[i] < 0) {
        let n = 0,
          s = 0
        for (const o of near) {
          const v = sky[i + o]
          if (v >= 0 && !(opaque[i + o] === 2)) {
            s += v
            n++
          }
        }
        sky[i] = n ? s / n : 0.5
      }
    for (const l of this.lamps) {
      const lx = (l.x - this.ox) / CELL,
        ly = (l.y - this.oy) / CELL,
        lz = (l.z - this.oz) / CELL,
        r = l.reach / CELL
      for (let y = Math.max(0, Math.floor(ly - r)); y < Math.min(ny, ly + r); y++)
        for (let z = Math.max(0, Math.floor(lz - r)); z < Math.min(nz, lz + r); z++)
          for (let x = Math.max(0, Math.floor(lx - r)); x < Math.min(nx, lx + r); x++) {
            const i = x + nx * (z + nz * y)
            if (opaque[i] === 2) continue
            const dx = lx - x - 0.5,
              dy = ly - y - 0.5,
              dz = lz - z - 0.5,
              dist = Math.hypot(dx, dy, dz)
            if (dist >= r) continue
            const m = dist * CELL,
              fade = 1 - dist / r
            const power = (l.power * fade * fade) / (0.7 + m * 0.75)
            const n = Math.floor(dist - 1.3)
            const v = n > 0 ? march(x + 0.5, y + 0.5, z + 0.5, dx / dist, dy / dist, dz / dist, n) : 1
            for (let k = 0; k < 3; k++) rgb[i * 3 + k] += l.color[k] * power * v
          }
    }
    // Two gathering passes carry colour around corners.
    for (let pass = 0; pass < 2; pass++) {
      const prev = rgb.slice()
      for (let i = stride; i < total - stride; i++) {
        if (opaque[i] === 2) continue
        for (let k = 0; k < 3; k++) {
          let sum = 0
          for (const o of near) sum += prev[(i + o) * 3 + k]
          rgb[i * 3 + k] = Math.max(prev[i * 3 + k] * 0.82, prev[i * 3 + k] * 0.45 + sum * 0.105)
        }
      }
    }
    const out = new Uint8Array(total * 4)
    const enc = (v: number) => Math.min(255, Math.sqrt(Math.max(0, v)) * 255 + 0.5)
    for (let i = 0; i < total; i++) {
      if (opaque[i] === 2) continue
      out[i * 4] = enc(rgb[i * 3] / RANGE)
      out[i * 4 + 1] = enc(rgb[i * 3 + 1] / RANGE)
      out[i * 4 + 2] = enc(rgb[i * 3 + 2] / RANGE)
      out[i * 4 + 3] = enc(sky[i])
    }
    // Contact shade comes from filtering towards solid cells. Keep a little
    // light in them so an inside corner is dark, never black.
    for (let i = stride; i < total - stride; i++) {
      if (opaque[i] !== 2) continue
      let n = 0
      const sum = [0, 0, 0, 0]
      for (const o of near)
        if (opaque[i + o] !== 2) {
          n++
          for (let k = 0; k < 4; k++) sum[k] += out[(i + o) * 4 + k]
        }
      if (n) for (let k = 0; k < 4; k++) out[i * 4 + k] = (sum[k] / n) * 0.42
    }
    const tex = new T.Data3DTexture(out, nx, nz, ny)
    tex.format = T.RGBAFormat
    tex.type = T.UnsignedByteType
    tex.minFilter = tex.magFilter = T.LinearFilter
    tex.wrapS = tex.wrapT = tex.wrapR = T.ClampToEdgeWrapping
    tex.unpackAlignment = 4
    tex.needsUpdate = true
    return { tex, out }
  }

  finish(parent: T.Object3D, climate: Climate) {
    tileAtlas()
    const { tex, out } = this.bake(climate)
    this.build()
    const meshes = [this.free.mesh(false)]
    if (this.plants.i.length) meshes.push(this.plants.mesh(true))
    parent.add(...meshes)
    const { nx, ny, nz, ox, oy, oz } = this
    return {
      meshes,
      triangles: (this.free.i.length + this.plants.i.length) / 3,
      activate() {
        light.volume.value = tex
        light.origin.value.set(ox, oy, oz)
        light.extent.value.set(nx * CELL, ny * CELL, nz * CELL)
      },
      // The same baked light, for weapons drawn in their own scene.
      sample(x: number, y: number, z: number): [number, number, number, number] {
        const i = Math.floor((x - ox) / CELL),
          j = Math.floor((y - oy) / CELL),
          k = Math.floor((z - oz) / CELL)
        if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return [0, 0, 0, 1]
        const n = (i + nx * (k + nz * j)) * 4
        const d = (v: number) => (v / 255) ** 2
        return [d(out[n]) * RANGE, d(out[n + 1]) * RANGE, d(out[n + 2]) * RANGE, d(out[n + 3])]
      },
      dispose() {
        tex.dispose()
      },
    }
  }
}

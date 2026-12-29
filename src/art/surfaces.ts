import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { type Field } from '../core/maps'
import { random } from '../core/math'
import { Blocks } from './blocks'

// The atlas covers real world metres. Seams, edge wear, traffic and contact darkening stay in place as the view turns.
export function ground(parent: T.Group, field: Field) {
  const { width: w, length: l, theme } = field
  const density = 20
  const canvas = document.createElement('canvas')
  canvas.width = w * density
  canvas.height = l * density
  const g = canvas.getContext('2d')!,
    rng = random(948)
  const snow = theme === 'ice',
    desert = theme === 'mesa'
  const tile = snow ? '#c7dae1' : desert ? '#d2a777' : '#82929c'
  const base = snow ? '#8ea8b5' : desert ? '#a77452' : '#465967'
  const W = canvas.width,
    H = canvas.height,
    sz = density * 2
  g.fillStyle = base
  g.fillRect(0, 0, W, H)
  for (let x = 0; x < W; x += sz)
    for (let y = 0; y < H; y += sz) {
      g.fillStyle = tile
      g.fillRect(x + 1, y + 1, sz - 1, sz - 1)
      g.fillStyle = 'rgba(24,27,40,' + rng() * 0.15 + ')'
      g.fillRect(x + 1, y + 1, sz - 1, sz - 1)
      g.fillStyle = '#ffffff32'
      g.fillRect(x + 1, y + 1, sz - 2, 1)
      g.fillRect(x + 1, y + 1, 1, sz - 2)
      g.fillStyle = '#26344839'
      g.fillRect(x + 2, y + sz - 1, sz - 2, 1)
      g.fillRect(x + sz - 1, y + 2, 1, sz - 2)
      for (let k = 0; k < 64; k++) {
        const n = 1 + Math.floor(rng() * 4)
        g.fillStyle = rng() < 0.5 ? '#29374613' : '#f5edda16'
        g.fillRect(x + Math.floor(rng() * (sz - n)), y + Math.floor(rng() * (sz - n)), n, Math.ceil(n * 0.75))
      }
      if (!snow && !desert) {
        g.fillStyle = '#253746a8'
        for (const dx of [3, sz - 5]) for (const dy of [3, sz - 5]) g.fillRect(x + dx, y + dy, 1.5, 1.5)
      }
    }
  for (let i = 0; i < 39; i++) {
    const x = rng() * W,
      y = rng() * H
    const grad = g.createRadialGradient(x, y, 0, x, y, 13 + rng() * 50)
    grad.addColorStop(0, '#1521312b')
    grad.addColorStop(1, '#15213100')
    g.fillStyle = grad
    g.fillRect(x - 66, y - 66, 132, 132)
  }
  for (const side of [-1, 1]) {
    const x = W / 2 + side * 6.5 * density
    g.fillStyle = '#213040aa'
    g.fillRect(x - 2, 0, 6, H)
    for (let y = 0; y < H; y += 5) {
      g.fillStyle = '#152838'
      g.fillRect(x - 1, y, 4, 2)
      g.fillStyle = '#b7bbb8'
      g.fillRect(x - 1, y + 2, 4, 1)
    }
    for (let k = 0; k < 9; k++) {
      const a = W / 2 + side * (0.55 * density + k * 3.2)
      for (let y = 0; y < H; y += 7)
        if (rng() > 0.22) {
          g.fillStyle = 'rgba(27,36,47,' + rng() * 0.126 + ')'
          g.fillRect(a, y, 3, 4 + Math.trunc(rng() * 5))
        }
    }
  }
  // Soft contact layer is independent of the optional dynamic shadow pass.
  for (const q of field.blocks) {
    if (q.kind === 'glass') continue
    const x = W / 2 + q.x * density,
      z = H / 2 + q.z * density
    g.fillStyle = '#1027383b'
    for (let k = 10; k > 0; k--) {
      const pad = k * 1.82
      g.fillStyle = 'rgba(5,22,45,' + (0.012 + (0.12 - k * 0.011)) + ')'
      g.fillRect(x - q.w * 10 - pad, z - q.l * 10 - pad, q.w * 20 + 2 * pad, q.l * 20 + 2 * pad)
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.NearestFilter
  map.anisotropy = 4
  const plane = new T.Mesh(new T.PlaneGeometry(w, l), new T.MeshStandardMaterial({ map, roughness: 0.76 }))
  plane.receiveShadow = true
  plane.rotation.x = -Math.PI / 2
  parent.add(plane)
}

export function deck(parent: T.Group) {
  const surface = new Reflector(new T.PlaneGeometry(19.8, 10.6), {
    textureWidth: 384,
    textureHeight: 256,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 reflected; varying vec2 coord;
      void main(){reflected=textureMatrix*vec4(position,1.);coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse; varying vec4 reflected; varying vec2 coord;
      float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 p=reflected.xy/reflected.w;
        float g=grain(floor(coord*vec2(24.,56.)));
        float s=grain(floor(coord*vec2(7.,66.)));
        float tile=grain(floor(coord*vec2(.5,.55555)));
        vec2 delta=vec2(.002*(s-.5),.009*(g-.5));
        vec3 light=texture2D(tDiffuse,p+delta).rgb*.45+texture2D(tDiffuse,p-delta).rgb*.3+texture2D(tDiffuse,p+delta*2.).rgb*.25;
        float fade=smoothstep(-2.8,0.,coord.y);
        float wetness=.09+.09*tile+.07*s+.05*g;
        gl_FragColor=vec4(light,wetness*fade);
        #include <colorspace_fragment>
      }`,
    },
  })
  surface.rotation.x = -Math.PI / 2
  surface.position.y = 0.004
  surface.renderOrder = 2
  const mat = surface.material as T.ShaderMaterial
  mat.transparent = true
  mat.depthWrite = false
  parent.add(surface)
  return surface
}

export function portDetails(b: Blocks, field: Field) {
  const rng = random(37)
  for (const q of field.blocks) {
    const { kind, x, y, z, w, h, l } = q
    if (kind === 'cargo') {
      const c = 0xe6e4c8
      for (const s of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const px = x + (i ? 1 : -1) * (w / 2 - 0.21),
            pz = z + s * (l / 2 + 0.08)
          for (const k of [-1, 1]) {
            b.box(px, y + k * h * 0.37, pz, 0.21, 0.11, 0.051, 0x536066)
            b.box(px, y + k * h * 0.37, pz + s * 0.027, 0.09, 0.068, 0.012, 0xb7c3bb)
          }
        }
        const long = w > l
        const ex = x + (long ? 0 : s * (w / 2 + 0.036)),
          ez = z + (long ? s * (l / 2 + 0.036) : 0)
        const mark = (dx: number, dy: number, wide: number, tall: number, col: number) =>
          b.box(
            ex + (long ? dx : 0),
            y + dy,
            ez + (long ? 0 : dx),
            long ? wide : 0.018,
            tall,
            long ? 0.018 : wide,
            col,
          )
        mark(-1.86, 0.69, 0.24, 0.66, c)
        mark(-1.44, 0.69, 0.24, 0.66, c)
        mark(-1.65, 0.69, 0.44, 0.12, c)
        mark(-1.04, 0.69, 0.04, 0.66, c)
        for (let i = 0; i < 4; i++) mark(-0.8 + i * 0.26, 0.7, 0.14, 0.52 - i * 0.07, c)
        for (let i = 0; i < 12; i++) mark(1.65 + i * 0.056, 0.72, 0.025 + rng() * 0.022, 0.26, 0x1c313d)
        for (let i = 0; i < 18; i++) {
          const stride = rng() * (Math.max(l, w) - 0.3)
          mark(
            stride - (Math.max(w, l) - 0.3) * 0.5,
            -h * 0.47 + rng() * 0.49,
            0.03 + rng() * 0.073,
            0.025 + rng() * 0.17,
            i % 2 ? 0x8c583b : 0x704537,
          )
        }
      }
    }
    if (kind === 'crate' || kind === 'barrier') {
      for (let j = 0; j < 16; j++) {
        const a = rng() * Math.PI * 2
        b.box(
          x + Math.cos(a) * (w * 0.5 + rng() * 0.83),
          0.013,
          z + Math.sin(a) * (l * 0.5 + rng() * 0.83),
          0.046 + rng() * 0.087,
          0.016,
          0.04 + rng() * 0.069,
          j % 3 ? 0x525d5f : 0xcc9264,
          0,
          a,
        )
      }
    }
  }
}

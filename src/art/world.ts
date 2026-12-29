import { waterfront } from './harbor'
import { landmarks } from './landmarks'
import * as T from 'three'
import { Blocks, group, label, unlit, paneMat } from './blocks'
import { random, TAU } from '../core/math'
import { type Block, type Field, type Theme } from '../core/maps'
import { deck, ground, portDetails } from './surfaces'

const paint = [0xc45237, 0x2a8189, 0xd89b3c, 0x465e82]
const iron = 0x253441,
  orange = 0xea6432,
  cream = 0xece5cf,
  yellow = 0xe8ad47
function sky(root: T.Group, theme: Theme, lobby: boolean) {
  const night = theme === 'ice',
    dusk = theme === 'mesa' || lobby
  const horizon = new T.Color(night ? 0x6f9ac7 : lobby ? 0xffc391 : dusk ? 0xffb87c : 0xc7e4f3)
  const zenith = new T.Color(night ? 0x101f52 : lobby ? 0x395e9c : dusk ? 0x2e7cae : 0x1e78bb)
  const dir = new T.Vector3(
    lobby ? 0.154 : -0.85,
    night ? 0.42 : lobby ? 0.177 : dusk ? 0.255 : 0.65,
    -1,
  ).normalize()
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      low: { value: horizon },
      high: { value: zenith },
      sun: { value: dir },
      dark: { value: night ? 1 : 0 },
      harbor: { value: lobby ? 1 : 0 },
    },
    vertexShader: `varying vec3 world;
    void main(){ world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 world; uniform vec3 low,high,sun; uniform float dark,harbor;
      void main(){
        vec3 d=normalize(world);
        vec3 color=mix(low,high,smoothstep(-.07,.43,d.y));
        float h=distance(sun,d);
        float grad=smoothstep(.02,.36,d.y);
        vec3 rose=mix(vec3(1.,.53,.26),vec3(.95,.23,.094),smoothstep(.02,.129,d.y));
        vec3 sunset=mix(rose,high,grad);
        sunset+=vec3(.6,.22,.05)*exp(-h*4.);
        color=mix(color,sunset,harbor);
        vec3 warm=mix(vec3(1.,.61,.28),vec3(.45,.88,1.),dark);
        color+=warm*(.28*exp(-h*4.7)+.82*exp(-h*16.)+2.*(1.-smoothstep(.033,.036,h)));
        float wave=sin(6.8*d.x+3.6*d.z+.4*sin(13.*d.y))*.11;
        color+=dark*vec3(.03,.32,.22)*exp(-11.*abs(d.y-.39-wave))*(.7+.3*cos(d.x*82.));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  const shell = new T.Mesh(new T.SphereGeometry(132, 32, 18), mat)
  shell.renderOrder = -50
  root.add(shell)
  return { horizon, dir }
}

function pine(b: Blocks, x: number, y: number, z: number, h: number, snow: boolean) {
  b.box(x, y + h * 0.3, z, h * 0.1, h * 0.62, h * 0.1, 0x5e4135)
  for (let k = 0; k < 4; k++) {
    const w = h * (0.51 - k * 0.106)
    b.box(x, y + h * (0.45 + 0.157 * k), z, w, 0.208 * h, w, 0x25594f + k * 0x050909)
    if (snow) b.box(x, y + h * (0.52 + 0.157 * k), z, w + 0.08, h * 0.085, w + 0.08, 0xddeffa)
  }
}
function crane(b: Blocks, x: number, y: number, z: number, scale: number, sign = 1) {
  const p = (dx: number, dy: number, dz: number) => [x + sign * dx * scale, y + dy * scale, z + dz * scale]
  const box = (dx: number, dy: number, dz: number, w: number, h: number, d: number, color: number) =>
    b.box(x + sign * dx * scale, y + dy * scale, z + dz * scale, w * scale, h * scale, d * scale, color)
  const body = 0xe47638
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      b.beam(p(i * 1.65, 0, j * 1.65), p(i * 0.65, 5.6, j * 0.65), 0.37 * scale, body)
      b.beam(p(i * 0.52, 5.5, j * 0.52), p(i * 0.52, 12.8, j * 0.52), 0.18 * scale, yellow)
      for (let k = 0; k < 6; k++)
        b.beam(
          p((k % 2 ? 0.51 : -0.51) * i, 5.6 + k * 1.2, j * 0.53),
          p((k % 2 ? -0.51 : 0.51) * i, 6.8 + k * 1.2, j * 0.53),
          0.09 * scale,
          body,
        )
    }
  box(0, 5.45, 0, 3.17, 0.45, 3.17, iron)
  box(0, 12.18, 0, 3.4, 0.5, 2.85, body)
  box(0.98, 12.82, 0.58, 1.7, 1.61, 1.4, cream)
  box(1.12, 13, 0.6, 1.58, 0.75, 1.47, 0x224159)
  box(-3.15, 13.4, 0, 2.1, 1, 1.63, iron)
  box(0, 15, 0, 0.35, 4.8, 0.35, orange)
  for (const side of [-1, 1]) {
    box(4, 13.71, side * 0.54, 16, 0.19, 0.19, yellow)
    box(4, 14.47, side * 0.54, 16, 0.16, 0.16, body)
    for (let i = -4; i < 12; i++)
      b.beam(
        p(i, i % 2 ? 13.69 : 14.46, side * 0.54),
        p(i + 1, i % 2 ? 14.46 : 13.69, side * 0.54),
        0.094 * scale,
        body,
      )
    b.beam(p(-3.8, 14.45, side * 0.54), p(0, 17.28, 0), 0.055 * scale, iron)
    b.beam(p(11.8, 14.45, side * 0.54), p(0, 17.28, 0), 0.055 * scale, iron)
    box(9.3, 10.65, side * 0.24, 0.058, 6, 0.058, iron)
  }
  box(9.3, 7.54, 0, 1, 0.51, 0.94, yellow)
  box(9.3, 7.19, 0, 0.22, 0.44, 0.23, iron)
}
function ship(b: Blocks, x: number, z: number, scale: number) {
  const box = (dx: number, y: number, dz: number, w: number, h: number, d: number, color: number) =>
    b.box(x + dx * scale, y * scale - 2.37, z + dz * scale, w * scale, h * scale, d * scale, color)
  box(0, 1, 0, 26, 2.85, 6.9, 0x304f65)
  box(0, 0.25, 0, 26.3, 1, 7, 0xb9432f)
  box(0, 2.32, 0, 26.2, 0.25, 7, cream)
  for (let i = 0; i < 3; i++)
    box(13.5 + i, 1.58 + 0.28 * i, 0, 1.05, 1.78 - 0.46 * i, 6.3 - i * 1.6, 0x354f66)
  for (let i = 0; i < 4; i++) {
    box(-9, 2.95 + i * 1.15, 0, 5.4 - i * 0.39, 1, 6.22, cream)
    box(-8.91, 3.17 + i * 1.15, 0, 5.39 - i * 0.39, 0.36, 6.26, 0x305261)
  }
  box(-10, 8.32, 0, 1.49, 3.35, 1.64, 0xd95a3f)
  box(-10, 9.8, 0, 1.51, 0.64, 1.68, iron)
  box(-7.8, 9, 0, 0.14, 4.5, 0.2, iron)
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < (i % 3 === 0 ? 2 : 1); j++) {
      box(-4.3 + 3.53 * i, 3.3 + 1.77 * j, 1.24, 3.45, 1.68, 3.8, paint[(i + j) % 4])
      for (let k = 0; k < 7; k++)
        box(-5.73 + 3.53 * i + k * 0.458, 3.28 + 1.77 * j, 3.15, 0.13, 1.53, 0.11, paint[(i + j) % 4])
    }
  }
}

function vista(parent: T.Group, theme: Theme, lobby: boolean, large: boolean) {
  const b = new Blocks(),
    c = new Blocks(),
    snow = theme === 'ice',
    desert = theme === 'mesa'
  const rng = random(24890),
    panes = random(581)
  const islands = desert
    ? [0x9c6653, 0xb58065, 0xd8a378]
    : snow
      ? [0x5c809f, 0x779cb4, 0xb8d5e6]
      : [0x597c88, 0x739890, 0x83ad91]
  for (let i = 0; i < 58; i++) {
    const angle = (TAU * i) / 58,
      rad = 69 + rng() * 23
    const x = rad * Math.sin(angle),
      z = rad * Math.cos(angle)
    const ht = 2 + Math.pow(rng(), 2) * (lobby ? 11 : 22),
      wide = 9 + rng() * 14
    for (let j = 0; j < 3; j++) {
      const w = wide * (1 - j * 0.25)
      b.box(x, ht * (j / 3 + 0.12) - 3, z, w, ht * 0.4, w * 0.85, islands[j])
      b.box(
        x,
        ht * (j / 3 + 0.33) - 3,
        z,
        w + 0.1,
        0.55,
        w * 0.86,
        snow ? 0xd9ebf5 : desert ? 0xe6b481 : 0x7b9871,
      )
    }
    if (i % 3 === 0 && !desert) pine(b, x, ht - 3, z, 3 + rng() * 4, snow)
    if (i % 2 === 0) {
      const cx = x * 0.86,
        cy = (lobby ? 19 : 14) + rng() * 19,
        cz = z * 0.86
      for (let k = 0; k < 5; k++)
        c.box(
          cx + (k - 2) * 4,
          cy + rng() * 1.5,
          cz + rng() * 3,
          7 + rng() * 9,
          0.5 + rng() * 2.37,
          4 + rng() * 2,
          snow ? 0x627da4 : lobby ? 0xffedde : 0xfff9ec,
        )
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = -62 + i * 5.2,
      h = 3 + rng() * (lobby && Math.abs(x - 9) < 8 ? 5.5 : 13),
      z = -54 - rng() * 7
    b.box(
      x,
      h / 2 - 2,
      z,
      4 + rng() * 5,
      h,
      4,
      snow ? 0x58798e : desert ? 0xbb805d : lobby ? 0x394c68 : 0x618494,
    )
    b.box(x, h - 1.8, z, 3.45, 0.48, 3, cream)
    for (let j = 0; j < h - 2; j += 1.74) {
      b.box(x, h - 3.02 - j, z + 2.06, 3.68, 0.64, 0.082, snow ? 0xd2965d : lobby ? 0x13253c : 0x426a78)
      if (lobby || snow)
        for (let k = 0; k < 4; k++) {
          b.box(
            x - 1.37 + k * 0.91,
            h - 3.04 - j,
            z + 2.11,
            0.72,
            0.47,
            0.052,
            panes() < 0.37 ? 0xffc774 : 0x153654,
          )
        }
    }
    if (i % 2 === 0) {
      b.box(x + 0.56, h - 1.32, z, 1.34, 0.78, 1.69, iron)
      b.box(x + 0.55, h - 0.59, z, 0.12, 1.73, 0.12, iron)
      b.box(x + 0.55, h + 0.34, z, 0.185, 0.195, 0.18, 0xfa4f36)
    }
  }
  if (theme === 'port' || theme === 'range') {
    crane(b, -29, -2, large ? -47 : -38, 1.35, 1)
    crane(b, 25, -2, large ? -50 : -40, 1.75, -1)
    if (!lobby) crane(b, -30, -1, large ? 48 : 31, 1.34, 1)
    ship(b, lobby ? -0.8 : 3, lobby ? -29 : large ? -52 : -39, 0.86)
    for (let i = 0; i < 6; i++) pine(b, -24 + i * 9, 0, large ? 52 : 32, 7 + (i % 3), false)
  }
  if (snow) {
    for (let k = 0; k < 31; k++) {
      const x = Math.cos(k * 1.71) * (large ? 56 : 39),
        z = Math.sin(k * 1.71) * (large ? 58 : 40)
      pine(b, x, -1, z, 5 + rng() * 9, true)
    }
  }
  b.mesh(parent, undefined, false)
  c.mesh(parent, unlit, false)
}

function water(parent: T.Group, night: boolean) {
  const surface = new T.Mesh(
    new T.PlaneGeometry(195, 195),
    new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        deep: { value: new T.Color(night ? 0x11344b : 0x207c98) },
        shallow: { value: new T.Color(night ? 0x32547d : 0x47b5bb) },
      },
      vertexShader: `varying vec2 p;void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xz;gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader: `varying vec2 p;uniform float time;uniform vec3 deep,shallow;
    void main(){
      vec2 q=floor(p*vec2(4.,9.))*.125;
      float rip=sin(q.y*4.+time*1.35+sin(q.x*.92+time))+sin(7.*q.y+q.x*.62-time);
      float gloss=smoothstep(1.6,2.,rip)*(.22+.78*exp(-.045*abs(p.x-p.y*.41)));
      vec3 rgb=mix(deep,shallow,.55+.2*rip)+gloss*vec3(.92,.8,.49);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  surface.rotation.x = -Math.PI / 2
  surface.position.y = -2.04
  parent.add(surface)
  return surface
}

function container(b: Blocks, p: Block) {
  const { x, y, z, h, w, l } = p,
    c = paint[p.color],
    darker = new T.Color(c).multiplyScalar(0.72).getHex(),
    long = w > l
  b.box(x, y, z, w - 0.08, h - 0.08, l - 0.08, c)
  for (const s of [-1, 1]) {
    const n = Math.floor((long ? w : l) * 3)
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * (long ? w : l)
      if (long) b.box(x + t, y, z + s * (l / 2 - 0.04), 0.135, h - 0.21, 0.106, darker)
      else b.box(x + s * (w / 2 - 0.04), y, z + t, 0.106, h - 0.21, 0.135, darker)
    }
    if (long) {
      b.box(x + (s * w) / 2, y, z, 0.03, h - 0.1, 0.056, iron)
      for (const k of [-0.28, -0.13, 0.13, 0.28])
        b.box(x + s * (w / 2 + 0.019), y, z + l * k, 0.058, h - 0.25, 0.058, 0xabb7ad)
      b.box(x + s * (w / 2 + 0.03), y + 0.62, z + 0.5, 0.031, 0.34, 0.64, cream)
      b.box(x + s * (w / 2 + 0.045), y + 0.56, z + 0.5, 0.01, 0.06, 0.54, iron)
    } else {
      b.box(x, y, z + (s * l) / 2, 0.049, h - 0.1, 0.058, iron)
      for (const k of [-0.28, -0.13, 0.13, 0.28])
        b.box(x + w * k, y, z + s * (l / 2 + 0.019), 0.058, h - 0.25, 0.058, 0xc5c7b7)
      b.box(x - 0.62, y + 0.42, z + s * (l / 2 + 0.024), 0.67, 0.31, 0.035, cream)
      b.box(x - 0.66, y + 0.37, z + s * (l / 2 + 0.043), 0.51, 0.052, 0.01, iron)
    }
    for (const top of [-1, 1]) {
      b.box(x, y + top * (h / 2 - 0.066), z + s * (l / 2 - 0.048), w, 0.124, 0.128, darker)
      b.box(x + s * (w / 2 - 0.048), y + top * (h / 2 - 0.066), z, 0.128, 0.124, l, darker)
      b.box(x + s * (w / 2 - 0.066), y, z + top * (l / 2 - 0.066), 0.14, h, 0.14, darker)
      b.box(x + s * (w / 2 - 0.066), y + h / 2 - 0.082, z + top * (l / 2 - 0.066), 0.16, 0.16, 0.16, yellow)
    }
  }
}
function planks(b: Blocks, p: Block) {
  const { x, y, z, w, h, l } = p
  b.box(x, y, z, w - 0.059, h - 0.044, l - 0.059, 0x765337)
  const n = Math.max(3, Math.round(h * 4))
  for (let k = 0; k < n; k++) {
    const shade = [0xc7945b, 0xbb844d, 0xc99055, 0xd29a5c][k % 4]
    b.box(x, y - h / 2 + (h * (k + 0.5)) / n, z, w - 0.027, h / n - 0.015, l - 0.027, shade)
  }
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      b.box(x + s * (w / 2 - 0.09), y, z + d * (l / 2 - 0.09), 0.202, h, 0.202, 0x966438)
      b.box(x, y + s * (h / 2 - 0.093), z + d * (l / 2 - 0.048), w, 0.163, 0.106, 0x9a623c)
      b.box(x + d * (w / 2 - 0.048), y + s * (h / 2 - 0.093), z, 0.106, 0.163, l, 0xa16a3d)
      b.box(x + s * (w / 2 - 0.23), y, z + (d * l) / 2, 0.08, h, 0.048, webColor)
      b.box(x + (d * w) / 2, y, z + s * (l / 2 - 0.23), 0.048, h, 0.08, webColor)
    }
    b.beam(
      [x - w * 0.33, y - h * 0.37, z + s * (l / 2 - 0.02)],
      [x + w * 0.33, y + h * 0.37, z + s * (l / 2 - 0.02)],
      0.078,
      0xe0ae6d,
    )
    b.box(x - 0.21, y + h * 0.17, z + s * (l / 2 + 0.017), 0.34, 0.2, 0.011, 0xf7d891)
    b.box(x - 0.22, y + h * 0.17, z + s * (l / 2 + 0.025), 0.19, 0.058, 0.009, 0x674e40)
  }
}
const webColor = 0x56554c
function feature(b: Blocks, q: Block, theme: Theme) {
  const { x, y, z, h, w, l, kind } = q
  const panel = theme === 'mesa' ? 0xc18d67 : theme === 'ice' ? 0xa2b5bf : 0x71828b
  if (kind === 'cargo') container(b, q)
  else if (kind === 'crate') planks(b, q)
  else if (kind === 'drum' || kind === 'silo') {
    const barrel = kind === 'drum',
      c = barrel ? paint[q.color] : 0xc0cec8
    b.box(x, y, z, w * 0.76, h, l, c).box(x, y, z, w, h, l * 0.77, c)
    for (const t of [-0.42, 0, 0.42]) {
      b.box(x, y + h * t, z, w * 0.79, h * 0.07, l + 0.015, t === 0 ? (barrel ? cream : orange) : iron)
      b.box(x, y + h * t, z, w + 0.015, h * 0.07, l * 0.79, t === 0 ? (barrel ? cream : orange) : iron)
    }
    if (!barrel) for (let k = 0; k < 14; k++) b.box(x + w * 0.49, 0.18 + 0.31 * k, z, 0.14, 0.084, 0.57, iron)
    b.box(x, y + h * 0.5, z, w * 0.56, 0.04, l * 0.56, iron)
  } else if (kind === 'bunker') {
    b.box(x, y, z, w, h, l, panel)
    b.box(x, y + 0.31 * h, z, w + 0.015, 0.45, l + 0.015, 0x243b4d)
    b.box(x, y + h / 2 - 0.14, z, w + 0.19, 0.18, l + 0.19, cream)
    b.box(x, y + h / 2 - 0.32, z, w + 0.07, 0.115, l + 0.07, orange)
    b.box(x, y - h / 2 + 0.32, z, w + 0.08, 0.64, l + 0.08, 0x40505b)
    for (const side of [-1, 1]) {
      b.box(x, y - 0.31, z + (side * l) / 2, w * 0.63, h * 0.52, 0.04, iron)
      for (let i = 0; i < 9; i++)
        b.box(
          x,
          y - 0.31 - h * 0.205 + i * h * 0.051,
          z + side * (l / 2 + 0.02),
          w * 0.6,
          h * 0.042,
          0.055,
          0x506376,
        )
      for (let k = 1; k <= 4; k++)
        b.box(x + side * w * 0.5, y + 0.06, z - l / 2 + (l / 5) * k, 0.092, h - 0.42, 0.071, 0x394957)
      b.box(x, y + 0.2 * h, z + side * (l / 2 + 0.02), 0.95, 0.112, 0.12, 0xffe0ac)
    }
  } else if (kind === 'barrier') {
    b.box(x, y, z, w, h - 0.08, l - 0.09, 0xa9a79d).box(x, y - h * 0.37, z, w + 0.03, 0.22, l, 0x6a7880)
    b.box(x, y + h * 0.35, z, w, 0.21, l - 0.04, yellow)
    for (let j = -w / 2 + 0.24; j < w / 2 - 0.1; j += 0.41)
      b.box(x + j, y + h * 0.35, z, 0.175, 0.24, l - 0.027, iron, 0, 0, -0.48)
  } else {
    b.box(x, y, z, w, h, l, panel)
    b.box(x, y + h * 0.44, z, w + 0.04, 0.118, l + 0.04, kind === 'step' ? yellow : cream)
    if (kind === 'wall') b.box(x, y - h * 0.29, z, w + 0.035, 0.1, l + 0.035, orange)
  }
}
function surroundings(b: Blocks, f: Field) {
  const w = f.width,
    l = f.length,
    night = f.theme === 'ice'
  b.box(0, -0.38, 0, w + 0.38, 0.72, l + 0.38, 0x384855)
  portDetails(b, f)
  for (const s of [-1, 1]) {
    b.box(0, 0.21, s * (l / 2 + 0.21), w + 0.85, 1.12, 0.42, iron)
    b.box(s * (w / 2 + 0.21), 0.21, 0, 0.42, 1.12, l + 0.8, iron)
    b.box(s * (w / 2 + 0.2), 0.81, 0, 0.46, 0.064, l + 0.8, yellow)
    b.box(0, 0.81, s * (l / 2 + 0.2), w + 0.85, 0.064, 0.46, yellow)
    for (let i = -w / 2; i < w / 2; i += 4) b.box(i, 0.99, s * (l / 2 + 0.16), 0.11, 1.52, 0.11, iron)
    for (let i = -l / 2; i < l / 2; i += 4) b.box(s * (w / 2 + 0.16), 0.99, i, 0.11, 1.52, 0.11, iron)
    b.box(0, 1.66, s * (l / 2 + 0.16), w, 0.08, 0.07, iron)
    b.box(s * (w / 2 + 0.16), 1.66, 0, 0.08, 0.08, l, iron)
    for (let z = -l / 2 + 1; z < l / 2; z += 2.2) b.box(s * 3.1, 0.006, z, 0.1, 0.01, 1.15, cream)
    for (let x = -w / 2 + 1; x < w / 2; x += 2) {
      b.box(x, 0.011, s * (l / 2 - 5.5), 1.46, 0.015, 0.115, s > 0 ? 0x65ded3 : 0xf2714e)
    }
    for (let i = -1; i < 2; i++) {
      const x = s * (w / 2 + 2.65),
        z = i * 11
      b.box(x, 1.2, z, 4, 2.7, 7.2, paint[(i + 2) % 4])
      b.box(x, 2.75, z, 4.3, 0.33, 7.6, iron)
      b.box(x, 2.98, z, 3.2, 0.24, 6.6, night ? 0xd8eff9 : 0xb2babb)
      if (i === 1 && f.theme === 'port') crane(b, x, 1, z + 3, 0.67, -s)
    }
    for (const k of [-1, 1]) {
      const x = k * (w / 2 - 1.4),
        z = s * (l / 2 + 1)
      b.box(x, 4.8, z, 0.29, 9.8, 0.29, iron)
      b.box(x, 9.5, z, 3.6, 1.2, 0.32, iron)
      for (let i = 0; i < 5; i++) b.box(x - 1.36 + i * 0.677, 9.5, z - 0.19 * s, 0.57, 0.87, 0.22, 0xffffd7)
    }
  }
}

function hangar(parent: T.Group) {
  const b = new Blocks()
  // The lobby is a service platform over the bay, with a clear view down the cargo lane.
  b.box(0, -0.39, 0, 20, 0.75, 11, 0x192e42)
  for (let i = -5; i < 5; i++)
    for (let j = -3; j < 3; j++) {
      b.box(i * 2 + 1, -0.06, j * 1.8 + 0.9, 1.977, 0.12, 1.78, (i + j) % 2 ? 0x445867 : 0x465c68)
      for (const a of [-0.872, 0.872])
        for (const d of [-0.8, 0.8])
          b.box(i * 2 + 1 + a, 0.002, j * 1.8 + 0.9 + d, 0.047, 0.009, 0.047, 0x7d8b8a)
    }
  for (const s of [-1, 1]) {
    b.box(s * 2.36, 0.009, 0, 0.115, 0.013, 10.6, yellow)
    b.box(s * 2.52, 0.01, 0, 0.031, 0.015, 10.6, cream)
    b.box(s * 3.9, 2.55, -2.38, 0.35, 5.1, 0.44, iron)
    b.box(s * 3.9, 0.56, -2.38, 0.51, 1.12, 0.54, orange)
    b.box(s * 3.9, 1.23, -2.38, 0.4, 0.13, 0.49, cream)
    b.beam([s * 3.9, 2.66, -2.39], [s * 2.46, 4.18, -2.39], 0.23, iron)
    b.box(s * 3.9, 2.8, -2.123, 0.13, 1.79, 0.061, 0xffe8c3)
    for (let j = 0; j < 7; j++) {
      b.box(s * (3 + j * 0.34), 0.011, -1.62, 0.15, 0.013, 0.52, yellow, 0, 0.65)
    }
  }
  b.box(0, 0.012, -1.25, 13, 0.016, 0.077, cream)
  b.box(0, 0.008, -3.58, 18, 0.013, 0.17, yellow)
  b.box(0, 0.62, -5.14, 19, 0.045, 0.053, iron)
  b.box(0, 0.94, -5.14, 19, 0.061, 0.064, yellow)
  for (let x = -8; x <= 8; x += 2) b.box(x, 0.48, -5.14, 0.081, 0.96, 0.081, iron)
  for (let j = 0; j < 3; j++) {
    planks(b, {
      kind: 'crate',
      x: -4 + j * 0.41,
      y: 0.537 + j * 0.007,
      z: -3.79 + j * 1.77,
      h: 1.068,
      w: 1.196,
      l: 1.136,
      color: 0,
    })
  }
  for (let j = 0; j < 3; j++)
    feature(
      b,
      { kind: 'drum', x: 3.7 + j * 0.85, y: 0.61, z: -3.25 + j * 0.16, w: 0.81, h: 1.22, l: 0.81, color: j },
      'port',
    )
  crane(b, 8.1, -1.96, -13, 0.48, -1)
  crane(b, -11.28, -1.9, -19, 0.51, 1)
  b.mesh(parent)
  return deck(parent)
}
export function scenery(parent: T.Scene, f: Field, lobby = false) {
  const root = group(parent)
  const theme = lobby ? 'port' : f.theme
  const { horizon } = sky(root, theme, lobby)
  const night = theme === 'ice'
  const sea = water(root, night)
  const harbor = lobby ? waterfront(root) : null
  parent.background = horizon
  parent.fog = new T.FogExp2(lobby ? 0xffb270 : horizon, lobby ? 0.0126 : 0.0141)
  const hemi = new T.HemisphereLight(
    night ? 0xa6dcff : lobby ? 0xd7ecff : 0xd8eeff,
    night ? 0x827db0 : lobby ? 0xb9a1a4 : 0xf5d5bc,
    night ? 1.28 : lobby ? 1.38 : 1.56,
  )
  const sun = new T.DirectionalLight(
    night ? 0xa8d9ff : lobby ? 0xffecd9 : 0xffedcc,
    night ? 1.9 : lobby ? 3.36 : 2.65,
  )
  sun.position.set(-19, lobby ? 16 : 27, lobby ? 24 : 14)
  sun.castShadow = true
  const extent = lobby ? 6 : f.length > 60 ? 49 : 31
  Object.assign(sun.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: 0.5,
    far: 88,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(lobby ? 1024 : 1536, lobby ? 1024 : 1536)
  sun.shadow.normalBias = lobby ? 0.009 : 0.025
  sun.shadow.bias = -0.00018
  sun.shadow.radius = 2
  const rim = new T.DirectionalLight(night ? 0x44bbff : lobby ? 0xffaf61 : 0xffc185, lobby ? 3.19 : 0.69)
  rim.position.set(4, 5, -8)
  root.add(hemi, sun, rim)
  vista(root, theme, lobby, f.length > 60)
  const animateLandmarks = lobby ? null : landmarks(root, f)
  const glass = new Map<number, T.Mesh>()
  const reflection = lobby ? hangar(root) : null
  if (!lobby) {
    ground(root, f)
    const b = new Blocks()
    surroundings(b, f)
    f.blocks.forEach((a, i) => {
      if (a.kind === 'glass') {
        const pane = new Blocks()
        pane.box(a.x, a.y, a.z, a.w, a.h, a.l, 0x67c3df)
        glass.set(i, pane.mesh(root, paneMat, false))
        for (const s of [-1, 1]) b.box(a.x + s * (a.w / 2 - 0.07), a.y, a.z, 0.115, a.h, 0.17, iron)
      } else feature(b, a, theme)
    })
    b.mesh(root)
    for (const side of [-1, 1])
      label(
        root,
        side > 0 ? 'A    /    17' : 'B    /    09',
        0,
        1.28,
        side * (f.length / 2 + 0.07),
        3.5,
        0.8,
        '#ffffff',
        side > 0 ? '#087978' : '#b04b32',
        side > 0 ? Math.PI : 0,
      )
    if (theme === 'range')
      for (let i = 0; i < 5; i++)
        label(root, '0' + (i + 1), (i - 2) * 5, 0.54, 13.35, 1, 0.46, '#ffffff', '#23323e')
  }
  const gulls = Array.from({ length: 7 }, (_, i) => {
    const g = group(root)
    const wings = new Blocks()
    wings.beam([-0.48, 0.18, 0], [0, 0, 0], 0.07, 0x34414b).beam([0, 0, 0], [0.48, 0.18, 0], 0.07, 0x34414b)
    wings.mesh(g, undefined, false)
    g.position.set(i * 1.55 - 8, 5.2 + (i % 3), -18 - i * 0.65)
    return g
  })
  const count = night ? 420 : 74
  const attrs = new Float32Array(count * 3)
  const rng = random(832)
  for (let n = 0; n < attrs.length; n += 3) {
    attrs[n] = (rng() - 0.5) * (lobby ? 10 : 44)
    attrs[n + 1] = rng() * (lobby ? 6 : 18)
    attrs[n + 2] = (rng() - 0.5) * (lobby ? 10 : 46)
  }
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(attrs, 3)),
    new T.PointsMaterial({
      color: night ? 0xe8faff : 0xffe1b4,
      size: night ? 0.067 : lobby ? 0.014 : 0.04,
      transparent: true,
      opacity: night ? 0.84 : 0.58,
      depthWrite: false,
    }),
  )
  root.add(dust)
  return {
    root,
    sun,
    glass,
    reflection,
    update(t: number) {
      animateLandmarks?.(t)
      harbor?.(t)
      sea.material.uniforms.time.value = t
      gulls.forEach((g, i) => {
        g.position.x = ((i * 1.81 + t * 0.72 + 17) % 50) - 25
        g.position.y = 5.01 + Math.sin(t * 0.66 + i * 1.52) * 0.48 + i * 0.22
        g.rotation.z = Math.sin(i + t * 1.21) * 0.2
      })
      dust.rotation.y = t * 0.037
      if (night) {
        for (let k = 1; k < attrs.length; k += 3) attrs[k] = (attrs[k] + 17.979) % 18
        dust.geometry.getAttribute('position').needsUpdate = true
      } else dust.position.y = Math.sin(t * 0.81) * 0.36
    },
  }
}

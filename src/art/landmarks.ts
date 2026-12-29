import { rangeDetail } from './details'
import * as T from 'three'
import { Blocks, group, label, unlit } from './blocks'
import { type Field } from '../core/maps'
import { random, TAU } from '../core/math'

const navy = 0x26374b,
  gray = 0x8f9ca1,
  white = 0xf0eee2,
  red = 0xc83d29,
  amber = 0xffb138
function tower(b: Blocks, u: Blocks, x: number, z: number, scale: number) {
  for (let i = 0; i < 8; i++) {
    let w = (5 - 0.29 * i) * scale
    b.box(x, (1.5 * i - 0.3) * scale, z, w, 1.54 * scale, w, i % 2 ? white : red)
  }
  b.box(x, 11 * scale, z, 4.4 * scale, 0.45 * scale, 4.4 * scale, navy)
  b.box(x, 12 * scale, z, 2.33 * scale, 1.9 * scale, 2.33 * scale, 0xffc84a)
  u.box(x, 12 * scale, z, 2.42 * scale, 1.33 * scale, 2.42 * scale, 0xfff6c9)
  for (let i = 0; i < 3; i++)
    b.box(x, (13.25 + 0.4 * i) * scale, z, (3.71 - i) * scale, 0.43 * scale, (3.71 - i) * scale, red)
  b.box(x, 15.25 * scale, z, 0.14 * scale, 2.9 * scale, 0.14 * scale, navy)
  b.box(x + 1.14 * scale, 16.2 * scale, z, 2.22 * scale, 0.99 * scale, 0.16 * scale, red)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      b.box(
        x + 1.22 * scale * i,
        12 * scale,
        z + 1.22 * scale * j,
        0.16 * scale,
        1.9 * scale,
        0.16 * scale,
        navy,
      )
      b.box(
        x + scale * i * 1.99,
        11.63 * scale,
        z + scale * j * 1.99,
        0.14 * scale,
        1.02 * scale,
        0.14 * scale,
        navy,
      )
      b.box(x + scale * i * 1.99, 12.04 * scale, z, 0.09 * scale, 0.098 * scale, 4.1 * scale, navy)
    }
}
function rotor(parent: T.Group, b: Blocks, x: number, z: number, scale: number) {
  b.box(x, 6 * scale, z, 1.19 * scale, 15 * scale, 1.29 * scale, white)
  b.box(x, 4 * scale, z, 1.22 * scale, 2 * scale, 1.32 * scale, red)
  b.box(x, 13.5 * scale, z, 2 * scale, 2 * scale, 3 * scale, white)
  const r = group(parent, x, 13.5 * scale, z + 1.9 * scale)
  const blades = new Blocks()
  for (let k = 0; k < 3; k++) {
    const a = (k * TAU) / 3,
      dx = Math.sin(a),
      dy = Math.cos(a)
    blades.box(dx * 4, dy * 4, 0, 0.71, 7.8, 0.31, white, 0, 0, -a)
    blades.box(dx * 7.08, dy * 7.08, 0, 0.79, 0.95, 0.34, red, 0, 0, -a)
  }
  blades.box(0, 0, 0, 1.51, 1.51, 0.92, navy).box(0, 0, 0.59, 0.66, 0.66, 0.44, amber)
  blades.mesh(r, undefined, false)
  r.scale.setScalar(scale)
  return r
}
function telescope(parent: T.Group, b: Blocks, x: number, z: number) {
  b.box(x, 4.9, z, 2.33, 12, 2.6, navy)
  b.box(x, 9.6, z, 6.65, 1.2, 6.65, white)
  for (const side of [-1, 1]) b.box(x + side * 1.92, 11, z, 0.65, 3.4, 0.77, red)
  const head = group(parent, x, 12, z)
  const dish = new Blocks()
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16,
      u = Math.cos(a),
      v = Math.sin(a)
    for (let j = 0; j < 5; j++) {
      const r = 1.25 * j
      dish.box(r * u, r * v, r * r * 0.07, 0.65 + (2.05 * j) / 4, 1.44, 0.26, white, 0, 0, a + Math.PI / 2)
    }
    dish.beam([u * 5, v * 5, 1.67], [0, 0, 5.6], 0.09, gray)
  }
  dish.box(0, 0, 5.8, 0.76, 0.85, 1.2, red)
  dish.mesh(head, undefined, false)
  head.rotation.x = -0.61
  return head
}
export function landmarks(parent: T.Group, f: Field) {
  const b = new Blocks(),
    lit = new Blocks(),
    rotors: T.Group[] = [],
    dishes: T.Group[] = []
  const w = f.width / 2,
    l = f.length / 2
  const rng = random(517)
  if (f.theme === 'port' || f.theme === 'range') {
    tower(b, lit, 9.54, -l - 9, 0.98)
    tower(b, lit, -12, l + 7, 0.88)
    for (const s of [-1, 1]) {
      for (let k = 0; k < 9; k++) {
        const x = 5 * k - 20
        const y = 1 + rng() * 1.9,
          z = s * (l + 4.7 + rng())
        b.box(x, y * 0.5 - 1.3, z, 6.5, y + 2.1, 6.7, 0x485962)
        for (let j = 0; j < 3; j++) {
          b.box(x + rng() * 2.6 - 1, y - 0.12 + rng() * 0.7, z, 2.24, 1.32, 4, 0x548066 + j * 0x071516)
        }
      }
    }
  }
  if (f.theme === 'range') {
    // Open firing gallery, non-colliding sun shade and luminous lane indicators.
    b.box(0, 3.78, 17.65, w * 2 + 0.6, 0.52, 10, navy)
    for (let x = -10; x <= 10; x += 5) {
      rangeDetail(b, lit, x, 13)
      for (let i = -3; i <= 3; i++) {
        b.box(x + 0.61 * i, 2.939, 13.131, 0.553, 0.248, 0.038, 0x273b4d)
        b.box(x + 0.61 * i, 2.932, 13.156, 0.441, 0.09, 0.019, 0x132f3d)
        if (Math.abs(i) > 1) lit.box(x + 0.61 * i, 2.93, 13.171, 0.26, 0.034, 0.022, 0xffce77)
      }
      b.box(x, 2.78, 13.148, 4.89, 0.061, 0.058, 0x192d40)
      for (const side of [-1, 1]) {
        b.box(x + side * 2.26, 3.345, 14.7, 0.105, 0.22, 3.2, navy)
        b.box(x + side * 2.26, 3.222, 14.7, 0.08, 0.045, 3.02, amber)
      }
      b.box(x, 3.45, 15.6, 3.9, 0.26, 0.64, gray)
      lit.box(x, 3.275, 15.6, 3.65, 0.092, 0.55, 0xfff3c5)
      b.box(x, 2.93, 12.95, 4.89, 0.41, 0.35, 0x344752)
      b.box(x, 2.71, 12.95, 4.9, 0.08, 0.36, amber)
    }
    for (const x of [-7.5, -2.5, 2.5, 7.5]) {
      for (let n = 0; n < 3; n++) {
        const z = 13.945 + 1.09 * n
        b.box(x, 1.204, z, 0.263, 2.221, 1.026, 0x455e71)
        for (const side of [-1, 1]) {
          const m = x + 0.137 * side
          b.box(m, 0.756, z, 0.022, 0.049, 0.821, 0xff904e)
          b.box(m, 1.427, z, 0.012, 1.18, 0.92, 0x3a515e)
          for (let k = 0; k < 5; k++)
            b.box(m + side * 0.014, 1.92 - k * 0.073, z, 0.013, 0.023, 0.662, 0x213644)
          b.box(m + side * 0.013, 1.069, z, 0.028, 0.103, 0.44, 0x223945)
          for (let j = 0; j < 3; j++)
            b.box(m + side * 0.031, 1.069, z - 0.16 + j * 0.085, 0.011, 0.072, 0.049, amber)
          for (const end of [-1, 1]) b.box(m, 1.267, z + 0.483 * end, 0.027, 2.16, 0.032, navy)
        }
      }
      b.box(x, 2.78, 13.66, 0.18, 1.3, 0.17, gray)
      b.box(x, 3.45, 17.2, 0.25, 0.32, 9.3, gray)
      lit.box(x, 2.07, 13.2, 0.29, 0.23, 0.49, 0x6af7dc)
    }
    for (const z of [7, -3, -13]) {
      b.box(0, 0.015, z, 29, 0.022, 0.054, white)
      for (const x of [-13.3, 13.3]) label(parent, 17 - z + ' M', x, 1.1, z, 1.74, 0.63, '#fff1ca', '#284556')
    }
  }
  if (f.theme === 'mesa') {
    for (const s of [-1, 1]) {
      rotors.push(rotor(parent, b, -14, s * (l + 10), 1.2), rotor(parent, b, 13, s * (l + 16), 0.91))
      for (let j = 0; j < 13; j++) {
        const z = s * (l + 11 + rng() * 13),
          x = -35 + j * 6
        const h = 2 + rng() * 10
        for (let k = 0; k < 4; k++) {
          const t = (k * h) / 4
          b.box(
            x,
            t - 1.5,
            z,
            11 - 1.4 * k,
            h * 0.31,
            11 - 1.6 * k,
            [0x894932, 0xa8603e, 0xc18557, 0xd79e69][k],
          )
          b.box(x, t - 1.5 + h * 0.16, z, 11.2 - 1.4 * k, 0.29, 11.1 - 1.6 * k, 0xffc580)
        }
      }
      for (let k = 0; k < 18; k++) {
        const x = s * (w + 1.65 + rng() * 4),
          z = rng() * l * 2 - l,
          h = 2 + rng() * 3
        b.box(x, h / 2, z, 0.63, h, 0.68, 0x3e715a)
        b.box(x + 0.48, h * 0.55, z, 1.44, 0.55, 0.48, 0x56815d)
        b.box(x + 0.89, h * 0.69, z, 0.49, h * 0.44, 0.49, 0x578562)
        b.box(x, h, z, 0.4, 0.31, 0.45, 0xe56242)
      }
    }
  }
  if (f.theme === 'ice') {
    dishes.push(telescope(parent, b, 9.3, -l - 7), telescope(parent, b, -8, l + 9))
    for (const s of [-1, 1])
      for (let j = 0; j < 14; j++) {
        const x = (j - 6.5) * 4.8,
          h = rng() * 4 + 3,
          z = s * (l + 3 + rng() * 4)
        b.box(x, 0.58, z, 4.86, 3.95, 4.41, 0x8da5bf)
        for (let k = 0; k < 4; k++) {
          b.box(
            x,
            h * 0.45 + k * h * 0.2,
            z,
            h * (0.67 - k * 0.125),
            h * 0.21,
            h * (0.67 - k * 0.125),
            0x234459,
          )
          b.box(
            x,
            h * 0.53 + k * h * 0.2,
            z,
            h * (0.71 - k * 0.125),
            h * 0.084,
            h * (0.7 - k * 0.125),
            0xd8efff,
          )
        }
      }
  }
  for (const q of f.blocks) {
    if (q.kind === 'bunker') {
      for (const s of [-1, 1]) {
        lit.box(q.x, q.y + q.h * 0.2, q.z + (q.l / 2 + 0.092) * s, 0.83, 0.082, 0.066, 0xffe89e)
        b.box(q.x + q.w * 0.36, q.h + 0.27, q.z + s * q.l * 0.27, 0.42, 0.48, 0.44, navy)
        lit.box(q.x + q.w * 0.36, q.h + 0.59, q.z + s * q.l * 0.27, 0.25, 0.25, 0.25, 0xff5935)
      }
      b.box(q.x, q.h + 0.37, q.z, q.w * 0.63, 0.79, q.l * 0.48, gray)
      b.box(q.x, q.h + 0.83, q.z, q.w * 0.68, 0.12, q.l * 0.51, white)
    }
    if (f.theme === 'ice' && (q.kind === 'cargo' || q.kind === 'bunker' || q.kind === 'crate')) {
      b.box(q.x, q.h + 0.04, q.z, q.w + 0.05, 0.08, q.l + 0.05, 0xc3e1ed)
    }
  }
  b.mesh(parent, undefined, false)
  lit.mesh(parent, unlit, false)
  return (time: number) => {
    for (const [k, r] of rotors.entries()) r.rotation.z = time * (0.35 + k * 0.01) + k * 2.1
    for (const [k, d] of dishes.entries()) d.rotation.y = k * Math.PI + 0.9 * Math.sin(time * 0.37)
  }
}

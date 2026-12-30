import * as T from 'three'
import { Blocks, group, modelMat, furMat, softShadow, unlit } from './blocks'
import { makeWeapon } from './weapons'
import { skins } from '../core/gear'

const ink = 0x15181d,
  strap = 0x2b2f33,
  steel = 0x8d9698
export interface Species {
  main: number
  dark: number
  belly: number
  foot: number
  scarf: number
  tail: 'stub' | 'brush' | 'none' | 'long'
  head: (b: Blocks, lit: Blocks) => void
}
const eyes = (
  b: Blocks,
  lit: Blocks,
  x: number,
  y: number,
  z: number,
  color = 0x0b0d12,
  w = 0.066,
  h = 0.1,
) => {
  for (const s of [-1, 1]) {
    b.box(s * x, y, z, w, h, 0.022, color)
    lit.box(s * x - 0.014, y + h * 0.24, z + 0.012, 0.022, 0.026, 0.004, 0xffffff)
    lit.box(s * x + 0.016, y - h * 0.26, z + 0.012, 0.012, 0.014, 0.004, 0x9fc3df)
  }
}
const brows = (b: Blocks, x: number, y: number, z: number, color: number, tilt = 0.2) => {
  for (const s of [-1, 1]) b.box(s * x, y, z, 0.12, 0.034, 0.03, color, 0, 0, s * tilt)
}
// Six recruits share one skeleton and hitbox. Only the silhouette above the
// collar and the coat change, so nobody gains an advantage from a costume.
export const species: Species[] = [
  {
    main: 0x2c3850,
    dark: 0x1f2839,
    belly: 0xf1eee4,
    foot: 0xf0992a,
    scarf: 0xc9292c,
    tail: 'stub',
    head(b, lit) {
      const m = this.main
      b.box(0, 0.01, -0.01, 0.55, 0.49, 0.48, m).box(0, 0.272, -0.02, 0.43, 0.05, 0.36, m)
      b.box(0, -0.13, 0.02, 0.5, 0.19, 0.45, this.belly)
      for (const s of [-1, 1]) {
        b.box(s * 0.128, 0.03, 0.236, 0.21, 0.26, 0.03, this.belly).box(
          s * 0.225,
          -0.02,
          0.23,
          0.06,
          0.2,
          0.026,
          this.belly,
        )
        // King penguin gold behind the cheek.
        b.box(s * 0.272, -0.055, 0.06, 0.03, 0.17, 0.2, 0xf6ab2c).box(
          s * 0.274,
          0.045,
          0.02,
          0.028,
          0.07,
          0.12,
          0xffc95a,
        )
        b.box(s * 0.2, -0.075, 0.253, 0.062, 0.034, 0.008, 0xf2a79a)
      }
      b.box(0, 0.115, 0.245, 0.07, 0.17, 0.034, m).box(0, 0.19, 0.24, 0.42, 0.05, 0.036, m)
      eyes(b, lit, 0.127, 0.045, 0.25)
      brows(b, 0.128, 0.125, 0.258, m, 0.22)
      b.box(0, -0.028, 0.31, 0.19, 0.056, 0.14, 0xf39a22).box(0, 0.007, 0.29, 0.13, 0.034, 0.1, 0xffb63f)
      b.box(0, -0.03, 0.395, 0.12, 0.044, 0.05, 0xe9861a).box(0, -0.073, 0.296, 0.15, 0.036, 0.11, 0xd46f17)
    },
  },
  {
    main: 0xd86a2b,
    dark: 0x8f3d1c,
    belly: 0xfbe9cf,
    foot: 0x3a2420,
    scarf: 0x2f6f77,
    tail: 'brush',
    head(b, lit) {
      const m = this.main
      b.box(0, 0.02, -0.01, 0.55, 0.44, 0.46, m).box(0, 0.25, -0.03, 0.42, 0.05, 0.34, m)
      b.box(0, -0.13, 0.02, 0.51, 0.17, 0.46, this.belly)
      for (const s of [-1, 1]) {
        b.box(s * 0.2, 0.31, -0.03, 0.17, 0.12, 0.12, m)
          .box(s * 0.215, 0.4, -0.03, 0.12, 0.1, 0.1, m)
          .box(s * 0.228, 0.47, -0.03, 0.07, 0.07, 0.08, this.dark)
        b.box(s * 0.2, 0.33, 0.034, 0.09, 0.12, 0.014, 0xf0b08a)
        b.box(s * 0.285, -0.08, 0.05, 0.05, 0.14, 0.22, this.belly).box(
          s * 0.31,
          -0.11,
          0.02,
          0.03,
          0.08,
          0.14,
          this.belly,
        )
        b.box(s * 0.215, -0.02, 0.232, 0.12, 0.06, 0.02, this.belly)
      }
      b.box(0, -0.105, 0.3, 0.19, 0.12, 0.16, this.belly)
        .box(0, -0.045, 0.29, 0.13, 0.05, 0.15, m)
        .box(0, -0.05, 0.385, 0.08, 0.055, 0.04, 0x1c1518)
      eyes(b, lit, 0.13, 0.04, 0.232, 0x1a120e, 0.066, 0.09)
      brows(b, 0.135, 0.115, 0.24, this.dark, 0.18)
    },
  },
  {
    main: 0xf2c02e,
    dark: 0xc98d1a,
    belly: 0xffe28a,
    foot: 0xe8741d,
    scarf: 0x2b6fb5,
    tail: 'stub',
    head(b, lit) {
      const m = this.main
      b.box(0, 0.02, -0.01, 0.53, 0.47, 0.47, m).box(0, 0.27, -0.02, 0.41, 0.05, 0.35, m)
      b.box(0.02, 0.33, -0.05, 0.07, 0.1, 0.07, m, 0.3).box(-0.03, 0.34, -0.1, 0.05, 0.08, 0.06, m, -0.35)
      b.box(0, -0.13, 0.02, 0.49, 0.16, 0.46, this.belly)
      for (const s of [-1, 1]) b.box(s * 0.2, -0.045, 0.236, 0.07, 0.04, 0.01, 0xf49a56)
      eyes(b, lit, 0.14, 0.06, 0.232, 0x17130c, 0.07, 0.105)
      brows(b, 0.14, 0.14, 0.238, this.dark, -0.12)
      b.box(0, -0.03, 0.33, 0.3, 0.05, 0.2, 0xf0831f)
        .box(0, 0.004, 0.29, 0.2, 0.04, 0.12, 0xff9e3b)
        .box(0, -0.03, 0.44, 0.24, 0.04, 0.04, 0xf0831f)
      b.box(0, -0.078, 0.31, 0.25, 0.034, 0.15, 0xc75f12)
    },
  },
  {
    main: 0xeeebe2,
    dark: 0x1b1d22,
    belly: 0xf4f1e8,
    foot: 0x1b1d22,
    scarf: 0x3f7a46,
    tail: 'stub',
    head(b, lit) {
      const m = this.main
      b.box(0, 0.01, -0.01, 0.58, 0.48, 0.48, m).box(0, 0.268, -0.02, 0.44, 0.05, 0.36, m)
      for (const s of [-1, 1]) {
        b.box(s * 0.23, 0.29, -0.04, 0.17, 0.14, 0.12, this.dark).box(
          s * 0.235,
          0.35,
          -0.04,
          0.11,
          0.05,
          0.1,
          this.dark,
        )
        b.box(s * 0.14, 0.025, 0.236, 0.15, 0.16, 0.022, this.dark, 0, 0, s * 0.32).box(
          s * 0.172,
          -0.045,
          0.236,
          0.1,
          0.07,
          0.022,
          this.dark,
        )
      }
      for (const s of [-1, 1]) {
        lit.box(s * 0.132, 0.035, 0.251, 0.056, 0.066, 0.008, 0xf4f4f0)
        b.box(s * 0.13, 0.033, 0.257, 0.038, 0.048, 0.008, 0x0c0d10)
      }
      b.box(0, -0.09, 0.28, 0.24, 0.13, 0.1, 0xf7f4ec)
        .box(0, -0.05, 0.338, 0.09, 0.05, 0.03, 0x17181b)
        .box(0, -0.11, 0.334, 0.016, 0.05, 0.008, 0x3a3436)
        .box(0, -0.132, 0.334, 0.09, 0.014, 0.008, 0x3a3436)
    },
  },
  {
    main: 0x85806f,
    dark: 0x3f3c35,
    belly: 0xe9e2d1,
    foot: 0xe9e2d1,
    scarf: 0xd9902c,
    tail: 'long',
    head(b, lit) {
      const m = this.main
      b.box(0, 0.01, -0.01, 0.55, 0.46, 0.46, m).box(0, 0.26, -0.03, 0.42, 0.05, 0.34, m)
      for (const k of [-0.1, 0, 0.1]) b.box(k, 0.2, 0.0, 0.035, 0.17, 0.47, this.dark)
      for (const s of [-1, 1]) {
        b.box(s * 0.2, 0.3, -0.02, 0.16, 0.1, 0.1, m)
          .box(s * 0.215, 0.375, -0.02, 0.1, 0.08, 0.08, m)
          .box(s * 0.2, 0.31, 0.034, 0.08, 0.09, 0.012, 0xe5a393)
        for (const y of [-0.03, 0.05]) b.box(s * 0.277, y, 0.04, 0.02, 0.028, 0.24, this.dark)
        b.box(s * 0.31, -0.08, 0.2, 0.17, 0.01, 0.01, 0xf3eee0, 0, s * 0.3, s * 0.1).box(
          s * 0.31,
          -0.115,
          0.2,
          0.17,
          0.01,
          0.01,
          0xf3eee0,
          0,
          s * 0.3,
          -s * 0.08,
        )
        b.box(s * 0.135, 0.04, 0.228, 0.1, 0.1, 0.014, 0xb7c944)
        lit.box(s * 0.135, 0.04, 0.236, 0.084, 0.084, 0.004, 0xb9d250)
        b.box(s * 0.135, 0.04, 0.242, 0.032, 0.086, 0.008, 0x0d0f0c)
        lit.box(s * 0.135 - 0.018, 0.064, 0.248, 0.018, 0.02, 0.003, 0xffffff)
      }
      b.box(0, -0.105, 0.24, 0.24, 0.12, 0.08, this.belly).box(0, -0.058, 0.288, 0.066, 0.036, 0.02, 0xd9877e)
      b.box(0, -0.15, 0.02, 0.46, 0.12, 0.46, this.belly)
      brows(b, 0.135, 0.115, 0.236, this.dark, 0.16)
    },
  },
  {
    main: 0xb98650,
    dark: 0x81562f,
    belly: 0xc99a63,
    foot: 0x4b3524,
    scarf: 0x7c3fa0,
    tail: 'none',
    head(b, lit) {
      const m = this.main
      b.box(0, 0.02, -0.01, 0.56, 0.42, 0.46, m)
        .box(0, 0.05, -0.01, 0.5, 0.54, 0.4, m)
        .box(0.02, 0.06, -0.01, 0.38, 0.62, 0.32, m)
        .box(0, 0.0, 0, 0.6, 0.28, 0.4, m)
      for (const [x, y, z, w, h] of [
        [-0.17, 0.16, 0.222, 0.05, 0.034],
        [0.19, -0.1, 0.222, 0.045, 0.03],
        [0.06, 0.25, 0.195, 0.06, 0.028],
        [-0.2, -0.11, 0.222, 0.03, 0.03],
        [0.285, 0.06, 0.05, 0.03, 0.05],
        [-0.29, 0.03, -0.03, 0.03, 0.06],
      ])
        b.box(x, y, z, w, h, 0.024, this.dark)
      b.box(0.07, 0.4, 0, 0.04, 0.1, 0.04, 0x7aa53a)
        .box(0.12, 0.45, 0, 0.12, 0.03, 0.07, 0x8fc044, 0, 0, 0.35)
        .box(0.02, 0.45, 0.01, 0.1, 0.03, 0.06, 0x9acb4e, 0, 0, -0.45)
      eyes(b, lit, 0.115, 0.05, 0.226, 0x1a120b, 0.07, 0.11)
      brows(b, 0.118, 0.14, 0.232, this.dark, 0.24)
      b.box(0, -0.075, 0.226, 0.15, 0.022, 0.016, 0x4a2d18).box(
        0.07,
        -0.062,
        0.226,
        0.024,
        0.02,
        0.016,
        0x4a2d18,
      )
      for (const s of [-1, 1]) b.box(s * 0.2, -0.03, 0.224, 0.06, 0.034, 0.012, 0xd98a5f)
    },
  },
]

function headgear(g: T.Object3D, skin: number) {
  const s = skins[skin],
    b = new Blocks()
  // Headset over the crown, goggles parked on the brow.
  b.box(0, 0.305, -0.08, 0.5, 0.036, 0.075, ink)
  for (const d of [-1, 1]) {
    b.box(d * 0.268, 0.2, -0.08, 0.04, 0.2, 0.07, ink).box(d * 0.3, 0.055, -0.08, 0.08, 0.19, 0.17, strap)
    b.box(d * 0.345, 0.055, -0.08, 0.022, 0.12, 0.11, s.body).box(
      d * 0.357,
      0.055,
      -0.08,
      0.008,
      0.05,
      0.05,
      ink,
    )
    b.box(d * 0.278, 0.21, 0.09, 0.03, 0.06, 0.34, ink)
    b.box(d * 0.12, 0.222, 0.25, 0.2, 0.115, 0.066, ink)
    b.box(d * 0.12, 0.222, 0.286, 0.162, 0.08, 0.014, s.accent)
    b.box(d * 0.12 - 0.03, 0.236, 0.294, 0.044, 0.03, 0.006, 0xfff3d4)
  }
  b.box(0, 0.222, 0.262, 0.05, 0.05, 0.05, strap).box(0, 0.21, -0.255, 0.52, 0.055, 0.03, ink)
  b.beam([-0.31, 0, -0.03], [-0.19, -0.15, 0.27], 0.02, ink).box(
    -0.17,
    -0.155,
    0.285,
    0.06,
    0.036,
    0.036,
    ink,
  )
  b.mesh(g, modelMat)
}
function leg(parent: T.Object3D, side: number, skin: number) {
  const g = group(parent, side * 0.132, 0.772, 0),
    p = species[skin],
    s = skins[skin]
  const b = new Blocks(),
    kit = new Blocks()
  b.box(0, -0.2, 0, 0.225, 0.42, 0.245, p.dark).box(0, -0.5, 0.0, 0.2, 0.24, 0.22, p.main)
  // Broad webbed foot with three toes, readable from across the yard.
  b.box(0, -0.735, 0.06, 0.25, 0.074, 0.36, p.foot).box(0, -0.65, -0.01, 0.18, 0.1, 0.2, p.foot)
  for (const k of [-1, 0, 1]) b.box(k * 0.083, -0.728, 0.255 + (k ? 0 : 0.02), 0.07, 0.086, 0.09, p.foot)
  for (const k of [-1, 0, 1]) b.box(k * 0.083, -0.745, 0.305 + (k ? 0 : 0.02), 0.03, 0.034, 0.02, ink)
  kit.box(0, -0.6, 0.0, 0.225, 0.04, 0.24, strap)
  kit.box(0, -0.36, 0.118, 0.18, 0.16, 0.05, strap).box(0, -0.36, 0.148, 0.13, 0.1, 0.022, s.body)
  kit.box(0, -0.3, 0, 0.236, 0.028, 0.256, ink).box(0, -0.42, 0, 0.226, 0.028, 0.246, ink)
  if (side > 0) {
    kit
      .box(0.135, -0.15, -0.01, 0.06, 0.2, 0.14, ink)
      .box(0.135, -0.02, 0.0, 0.05, 0.08, 0.09, strap)
      .box(0.168, -0.14, -0.01, 0.012, 0.05, 0.14, s.accent)
  } else kit.box(-0.135, -0.13, 0.0, 0.06, 0.17, 0.17, s.body).box(-0.17, -0.09, 0, 0.012, 0.06, 0.15, strap)
  b.mesh(g, furMat)
  kit.mesh(g, modelMat)
  return g
}

export function makeAgent(
  parent: T.Object3D,
  skin: number,
  gun: number,
  team = 0,
  finish = 0,
  optics = 1,
  combat = false,
) {
  const root = group(parent)
  const hips = group(root),
    upper = group(hips, 0, 1.072, 0)
  const coat = new Blocks(),
    kit = new Blocks(),
    decals = new Blocks(),
    s = skins[skin],
    p = species[skin],
    signal = team === 0 ? 0x3f8cff : 0xff4630
  const blob = softShadow()
  root.add(blob)
  const legs = [leg(hips, -1, skin), leg(hips, 1, skin)]
  const head = group(upper, 0, 0.505, 0.005)
  const face = new Blocks(),
    spark = new Blocks()
  p.head(face, spark)
  face.mesh(head, furMat)
  if (spark.size) spark.mesh(head, unlit, false)
  headgear(head, skin)

  const tail = group(hips, 0, 0.82, -0.15)
  if (p.tail !== 'none') {
    const t = new Blocks()
    if (p.tail === 'stub')
      t.box(0, 0, -0.04, 0.17, 0.12, 0.12, p.dark, 0.5).box(0, -0.05, -0.1, 0.12, 0.06, 0.1, p.dark, 0.5)
    else if (p.tail === 'brush')
      t.box(0, -0.06, -0.14, 0.16, 0.15, 0.25, p.dark, -0.42)
        .box(0.01, -0.03, -0.32, 0.2, 0.19, 0.25, p.main, 0.37)
        .box(0.03, 0.07, -0.49, 0.17, 0.17, 0.18, p.belly, 0.46)
        .box(0.04, 0.15, -0.58, 0.12, 0.12, 0.1, p.belly, 0.42)
    else
      for (let k = 0; k < 6; k++)
        t.box(
          Math.sin(k * 0.7) * 0.05,
          -0.04 + k * k * 0.017,
          -0.08 - k * 0.08,
          0.08,
          0.08,
          0.11,
          k % 2 ? p.dark : p.main,
          k * 0.17,
        )
    t.mesh(tail, furMat)
  }
  // Coat, belly and the scarf that marks a recruit from any distance.
  coat
    .box(0, -0.06, 0, 0.51, 0.64, 0.33, p.main)
    .box(0, -0.09, 0.158, 0.4, 0.52, 0.045, p.belly)
    .box(0, -0.35, 0.03, 0.49, 0.08, 0.35, p.dark)
  coat.box(0, 0.252, 0.012, 0.5, 0.1, 0.44, p.scarf).box(0, 0.192, 0.03, 0.44, 0.06, 0.42, p.scarf)
  coat
    .box(0.13, 0.19, 0.236, 0.13, 0.12, 0.07, p.scarf)
    .box(0.15, 0.03, 0.262, 0.12, 0.25, 0.036, p.scarf, 0.05, 0, 0.06)
  for (const k of [-1, 0, 1]) coat.box(0.158 + k * 0.038, -0.115, 0.266, 0.024, 0.05, 0.026, p.scarf)
  const trail = group(upper, -0.13, 0.22, -0.2)
  const cloth = new Blocks()
  cloth
    .box(0, -0.1, -0.05, 0.13, 0.24, 0.035, p.scarf, 0.35)
    .box(0.005, -0.27, -0.11, 0.12, 0.16, 0.03, p.scarf, 0.25)
  for (const k of [-1, 0, 1]) cloth.box(k * 0.038, -0.365, -0.135, 0.022, 0.05, 0.022, p.scarf, 0.25)
  cloth.mesh(trail, furMat)
  // Chest rig: straps, magazines, radio, belt and a flat pack.
  for (const d of [-1, 1]) {
    kit
      .box(d * 0.175, 0.07, 0.178, 0.075, 0.26, 0.04, s.helmet)
      .box(d * 0.175, 0.13, 0.202, 0.05, 0.04, 0.016, steel)
    kit.box(d * 0.262, -0.05, 0, 0.03, 0.2, 0.3, s.helmet)
    kit.box(d * 0.175, 0.23, 0, 0.08, 0.03, 0.36, s.helmet)
    kit
      .box(d * 0.245, -0.27, 0.12, 0.1, 0.14, 0.13, s.body)
      .box(d * 0.245, -0.215, 0.124, 0.108, 0.036, 0.14, strap)
    kit.box(d * 0.13, -0.05, -0.235, 0.04, 0.4, 0.02, ink)
  }
  kit.box(0, -0.075, 0.19, 0.44, 0.17, 0.05, s.helmet)
  for (let i = -1; i < 2; i++) {
    const x = i * 0.138
    kit.box(x, -0.09, 0.232, 0.12, 0.18, 0.066, s.body).box(x, -0.025, 0.238, 0.126, 0.05, 0.074, strap)
    kit.box(x, -0.034, 0.277, 0.03, 0.03, 0.012, steel).box(x, -0.13, 0.268, 0.07, 0.016, 0.008, ink)
    kit.box(x, 0.02, 0.222, 0.075, 0.05, 0.04, ink)
  }
  kit
    .box(0, -0.285, 0, 0.545, 0.075, 0.375, ink)
    .box(0, -0.285, 0.194, 0.1, 0.07, 0.024, steel)
    .box(0, -0.285, 0.208, 0.055, 0.03, 0.01, ink)
  kit
    .box(0, -0.03, -0.235, 0.4, 0.42, 0.14, s.body)
    .box(0, -0.12, -0.32, 0.3, 0.2, 0.07, s.helmet)
    .box(0, 0.2, -0.22, 0.42, 0.07, 0.17, strap)
  kit
    .box(0, 0.262, -0.24, 0.36, 0.075, 0.075, s.accent, 0, 0, 0)
    .box(-0.2, 0.262, -0.24, 0.05, 0.085, 0.085, strap)
    .box(0.2, 0.262, -0.24, 0.05, 0.085, 0.085, strap)
  kit.box(-0.255, 0.1, 0.13, 0.08, 0.15, 0.07, ink).box(-0.27, 0.26, 0.12, 0.016, 0.2, 0.016, ink)
  decals.box(0, 0.06, -0.31, 0.2, 0.06, 0.012, signal)
  // Shoulder bands carry the side in a team match.
  for (const side of [-1, 1]) {
    const grip = combat
      ? side < 0
        ? [-0.158, 0.043, 0.29]
        : [-0.074, 0.09, 0.589]
      : side < 0
        ? [-0.171, -0.066, 0.402]
        : [0.174, 0.022, 0.456]
    const elbow = [side * 0.35, -0.115, 0.13]
    coat.box(side * 0.325, 0.1, 0.0, 0.17, 0.25, 0.25, p.main, 0, 0, side * 0.08)
    coat.beam([side * 0.337, 0.06, 0.02], elbow, 0.17, p.main).beam(elbow, grip, 0.145, p.main)
    // A flipper edge on the outside of the sleeve.
    coat.beam([side * 0.4, 0, 0.02], [side * 0.36, -0.16, 0.16], 0.07, p.dark)
    decals.box(side * 0.333, 0.03, 0.02, 0.196, 0.06, 0.262, signal)
    kit.box(elbow[0], elbow[1] - 0.01, elbow[2], 0.19, 0.13, 0.19, strap)
    kit.box(grip[0], grip[1], grip[2], 0.125, 0.125, 0.13, 0xb99b69, -0.07, 0, side * 0.14)
    const wrist = grip.map((v, i) => v + (elbow[i] - v) * 0.3)
    kit.box(
      wrist[0],
      wrist[1],
      wrist[2],
      0.165,
      0.165,
      0.07,
      0xd2691f,
      -0.1,
      Math.atan2(grip[0] - elbow[0], grip[2] - elbow[2]),
    )
    for (let k = 0; k < 3; k++)
      kit.box(grip[0], grip[1] + 0.037 - 0.036 * k, grip[2] + 0.066, 0.1, 0.022, 0.014, 0x8a7046)
  }
  coat.mesh(upper, furMat)
  kit.mesh(upper, modelMat)
  decals.mesh(upper, unlit, false)
  const rifle = makeWeapon(upper, gun, finish, optics)
  rifle.root.position.set(-0.14, 0.005, 0.443)
  rifle.root.rotation.set(0, -1.65, 0.16, 'ZXY')
  rifle.root.scale.setScalar(1.15)
  if (combat) {
    rifle.root.position.set(-0.149, 0.13, 0.29)
    rifle.root.rotation.set(0, -3.02, 0, 'ZXY')
    rifle.root.scale.setScalar(0.96)
  }
  const update = (
    time: number,
    stride: number,
    motion: number,
    crouch: number,
    pitch: number,
    gunKick: number,
    menu = false,
  ) => {
    const swing = Math.sin(stride * 2.95) * motion
    const breath = Math.sin(time * 2.42)
    legs[0].rotation.x = swing * 0.76 + crouch * 0.68
    legs[1].rotation.x = -swing * 0.76 + crouch * 0.68
    legs[0].rotation.z = menu ? -0.07 : 0
    legs[1].rotation.z = menu ? 0.08 : 0
    legs[1].position.z = menu ? -0.05 : 0
    tail.rotation.y =
      p.tail === 'stub' ? swing * 0.3 + breath * 0.05 : Math.sin(time * 2.1) * 0.23 + 0.6 + swing * 0.14
    trail.rotation.x = 0.12 + motion * 0.75 + Math.sin(time * 3.1) * (0.05 + motion * 0.12)
    trail.rotation.z = Math.sin(time * 2.3) * 0.06
    upper.position.y = 1.072 + breath * 0.009 + Math.abs(swing) * 0.024 - crouch * 0.48
    upper.rotation.x = -pitch * 0.38 + 0.09 * motion - crouch * -0.08
    upper.rotation.z = swing * 0.037
    head.rotation.x = -pitch * 0.6 + breath * 0.018 + (menu ? 0.03 : 0)
    head.rotation.y = menu ? 0.2 + Math.sin(time * 0.82) * 0.11 : 0
    // A blink every few seconds keeps the lobby portrait alive.
    const blink = menu && time % 3.7 < 0.11
    spark.size && (head.children[1].visible = !blink)
    rifle.root.rotation.z = combat ? 0 : 0.16 + breath * 0.012 + gunKick * 0.9
    rifle.root.position.z = (combat ? 0.29 : 0.443) - gunKick * 0.21
    rifle.flash.visible = gunKick > 0.09
    hips.rotation.y = menu ? -0.22 : 0
    legs.forEach((l) => {
      l.scale.y = 1 - crouch * 0.39
      l.position.y = 0.772 - crouch * 0.43
    })
  }
  update(0, 0, 0, 0, 0, 0)
  return { root, blob, upper, head, rifle, update, gun, skin }
}

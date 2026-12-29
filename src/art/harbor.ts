import * as T from 'three'
import { Blocks, group, unlit } from './blocks'
import { random } from '../core/math'

// The ship is outside the playable area. Keep the entire waterfront in two
// static batches and animate only its small navigation light and wake.
export function waterfront(parent: T.Group) {
  const dark = new Blocks(),
    lights = new Blocks()
  const steel = 0x243e51,
    enamel = 0xe8cba1,
    line = 0xffb855
  const z = -29 + 3.15 * 0.86
  for (let n = 0; n < 5; n++) {
    const x = -0.8 + (-4.3 + n * 3.53) * 0.86
    for (let row = 0; row < (n % 3 === 0 ? 2 : 1); row++) {
      const y = (3.3 + row * 1.77) * 0.86 - 2.37
      const tint = [0xbb472b, 0x347880, 0xc78731, 0x44547a][(n + row) % 4]
      for (let i = -5; i <= 5; i++) dark.box(x + i * 0.246, y, z + 0.061, 0.08, 1.28, 0.074, tint)
      for (const s of [-1, 1]) {
        dark.box(x + s * 1.42, y, z + 0.06, 0.079, 1.45, 0.09, steel)
        dark.box(x, y + s * 0.64, z + 0.07, 2.9, 0.057, 0.082, tint)
      }
      for (let k = 0; k < 3; k++)
        dark.box(x - 0.99 + k * 0.136, y + 0.34, z + 0.11, 0.073, 0.35, 0.032, enamel)
    }
  }
  for (let k = 0; k < 13; k++) {
    dark.box(-5.29 + k * 1.38, -0.24, z + 0.38, 0.07, 0.44, 0.07, steel)
    lights.box(-5.29 + k * 1.38, -0.031, z + 0.38, 0.092, 0.064, 0.084, line)
  }
  dark.box(3.01, -0.09, z + 0.38, 16.6, 0.042, 0.054, steel)
  for (let i = 0; i < 4; i++)
    for (let k = -2; k <= 2; k++) {
      const color = (i + k * 7) % 3 === 0 ? 0xffe798 : 0x204656
      const x = -8.43 + k * (0.765 - 0.063 * i)
      dark.box(x, (3.17 + i * 1.15) * 0.86 - 2.37, -26.22, 0.545 - 0.038 * i, 0.215, 0.13, color)
    }
  const rigX = -7.51
  for (const s of [-1, 1]) {
    dark.beam([rigX, 7.0, -29], [rigX + s * 1.9, 3.8, -29], 0.038, steel)
    dark.box(rigX, 6.05, -29, 1.9, 0.068, 0.11, steel)
    lights.box(rigX + s * 0.94, 6.14, -29, 0.105, 0.11, 0.112, s === -1 ? 0x8dfff6 : 0xff4c12)
  }
  for (const x of [-4, 0, 4]) {
    dark.box(x, 0.88, -5.14, 0.093, 0.22, 0.099, steel)
    lights.box(x, 1.01, -5.14, 0.113, 0.041, 0.116, 0xffdeb3)
  }
  for (const side of [-1, 1]) {
    // Locking pins, wear strips and inset approach lamps on the deck.
    for (let i = 0; i < 8; i++) {
      const x = side * 1.72,
        z = -4.5 + 0.92 * i
      dark.box(x, 0.012, z, 0.097, 0.011, 0.34, 0x17374a)
      lights.box(x, 0.021, z, 0.041, 0.012, 0.18, i % 2 ? 0xffd88c : 0x8cdde0)
    }
    for (let k = 0; k < 4; k++) {
      dark.box(side * (0.79 + k * 0.118), 0.014, -1.05, 0.057, 0.009, 0.19, 0xe2d7af, 0, 0.5)
    }
    dark.box(side * 3.42, 0.87, -5.122, 2.35, 0.125, 0.054, 0xdf9a40)
    for (let i = 0; i < 7; i++) {
      const x = side * (2.43 + i * 0.33)
      dark.box(x, 0.87, -5.09, 0.145, 0.075, 0.055, 0x242e3d, 0, 0, -0.35)
    }
  }
  // Braided hoses on the starboard edge of the dock.
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        b = ((i + 1) * Math.PI) / 10,
        r = 0.32 + 0.049 * k
      dark.beam(
        [2.74 + Math.cos(a) * r, 0.04 + k * 0.018, -2.24 + Math.sin(a) * r],
        [2.74 + Math.cos(b) * r, 0.04 + k * 0.018, -2.24 + Math.sin(b) * r],
        0.045,
        0x202e3b,
      )
    }
  dark.mesh(parent, undefined, false)
  lights.mesh(parent, unlit, false)
  const tender = group(parent)
  const hull = new Blocks()
  hull.box(0, 0, 0, 3.62, 0.72, 1.25, 0x18384a).box(0, 0.26, 0, 3.75, 0.27, 1.3, 0xe37642)
  hull.box(0.34, 0.73, 0, 1.37, 0.79, 1.08, enamel).box(0.34, 0.81, 0, 1.42, 0.26, 1.1, steel)
  hull.box(0.34, 1.17, 0, 1.68, 0.12, 1.28, 0xd3502c).box(0.15, 1.54, 0, 0.047, 0.69, 0.054, steel)
  hull.box(-1.15, 0.71, 0, 0.25, 0.86, 0.44, steel)
  for (let k = 0; k < 4; k++) hull.box(-1.29 + k * 0.78, 0.13, 0.67, 0.31, 0.4, 0.15, 0x152632)
  hull.mesh(tender, undefined, false)
  const wake = new Blocks(),
    rng = random(8831)
  for (let k = 0; k < 58; k++) {
    const age = rng()
    wake.box(
      -1.55 - age * 4.61,
      -0.06,
      rng() * (1.3 + age * 1.9) - 0.46,
      0.15 + rng() * 0.64,
      0.033,
      0.058 + rng() * 0.16,
      k % 3 ? 0x5db6bf : 0xf0e8bf,
    )
  }
  wake.box(0.15, 1.91, 0, 0.12, 0.14, 0.14, 0xff730e)
  wake.mesh(tender, unlit, false)
  return (t: number) => {
    tender.position.set(((t * 0.72 + 26) % 48) - 24, -1.93 + 0.05 * Math.sin(t * 1.72), -19.85)
    tender.rotation.z = 0.031 * Math.cos(t * 1.75)
  }
}

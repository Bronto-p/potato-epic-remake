import * as T from 'three'
import { random } from '../core/math'

// Hand-authored pixel materials, 32 texels to the metre. Every tile carries a
// colour and a height field, so mortar, grain and rivets catch the light.
export const SIZE = 32
const N = SIZE * SIZE
type RGB = [number, number, number]
const hex = (v: number): RGB => [(v >> 16) & 255, (v >> 8) & 255, v & 255]

class Tile {
  color = new Float32Array(N * 3)
  height = new Float32Array(N)
  gloss = new Float32Array(N).fill(0.12)
  glow = new Float32Array(N)
  alpha = new Float32Array(N).fill(1)
  private rng: () => number
  constructor(private seed: number) {
    this.rng = random(seed * 7919 + 13)
  }
  r() {
    return this.rng()
  }
  // Tileable value noise. `cells` is the number of lattice steps per tile.
  noise(cells: number, salt = 0) {
    const g = random(this.seed * 311 + salt * 97 + cells),
      v = Array.from({ length: cells * cells }, g)
    return (x: number, y: number) => {
      const u = (x / SIZE) * cells,
        w = (y / SIZE) * cells
      const i = Math.floor(u),
        j = Math.floor(w),
        a = u - i,
        b = w - j
      const at = (p: number, q: number) => v[((p + cells) % cells) + ((q + cells) % cells) * cells]
      const s = a * a * (3 - 2 * a),
        t = b * b * (3 - 2 * b)
      return (
        (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) +
        (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
      )
    }
  }
  each(f: (x: number, y: number, i: number) => void) {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) f(x, y, x + y * SIZE)
    return this
  }
  set(i: number, c: RGB, k = 1) {
    this.color[i * 3] = c[0] * k
    this.color[i * 3 + 1] = c[1] * k
    this.color[i * 3 + 2] = c[2] * k
  }
  // Snap a smooth value to a short ramp. This is what keeps a surface reading as pixel art.
  ramp(i: number, colors: number[], v: number, k = 1) {
    const n = Math.min(colors.length - 1, Math.max(0, Math.floor(v * colors.length)))
    this.set(i, hex(colors[n]), k)
  }
  rect(x: number, y: number, w: number, h: number, c: number, height?: number, glow?: number) {
    for (let b = y; b < y + h; b++)
      for (let a = x; a < x + w; a++) {
        const i = ((a + SIZE) % SIZE) + ((b + SIZE) % SIZE) * SIZE
        this.set(i, hex(c))
        if (height !== undefined) this.height[i] = height
        if (glow !== undefined) this.glow[i] = glow
      }
    return this
  }
}

function rock(t: Tile, colors: number[], rough = 1) {
  const a = t.noise(4),
    b = t.noise(9, 1),
    c = t.noise(16, 2)
  t.each((x, y, i) => {
    const v = a(x, y) * 0.44 + b(x, y) * 0.34 + c(x, y) * 0.22 + (t.r() - 0.5) * 0.16 * rough
    t.ramp(i, colors, (v - 0.2) * 1.62)
    t.height[i] = v * 0.7 * rough
  })
}
// Coursed masonry. The offsets are per course so half and third bonds are both possible.
function masonry(
  t: Tile,
  rows: number,
  cols: number,
  stone: number[],
  mortar: number,
  o: { gap?: number; shift?: number; moss?: number; bevel?: number; vary?: number } = {},
) {
  const { gap = 1, shift = 0.5, moss = 0, bevel = 1, vary = 0.24 } = o
  const h = SIZE / rows,
    w = SIZE / cols,
    fine = t.noise(16),
    broad = t.noise(5, 3),
    growth = t.noise(6, 8)
  const tone = Array.from({ length: rows * cols }, () => t.r())
  t.each((x, y, i) => {
    const row = Math.floor(y / h),
      q = (x + (row % 2) * shift * w) % SIZE,
      col = Math.floor(q / w)
    const dx = q - col * w,
      dy = y - row * h
    if (dy < gap || dx < gap) {
      t.set(i, hex(mortar), 0.86 + t.r() * 0.22)
      t.height[i] = 0
    } else {
      const v =
        0.5 + (tone[row * cols + col] - 0.5) * vary * 2.6 + (fine(x, y) - 0.5) * 0.5 + (t.r() - 0.5) * 0.14
      const lit = dy < gap + bevel || dx < gap + bevel ? 1.13 : dy >= h - bevel || dx >= w - bevel ? 0.79 : 1
      t.ramp(i, stone, v, lit)
      t.height[i] = 1 + (fine(x, y) - 0.5) * 0.45 + (tone[row * cols + col] - 0.5) * 0.3
    }
    if (moss && growth(x, y) + broad(x, y) * 0.3 + (t.r() - 0.5) * 0.17 > 1.13 - moss) {
      t.ramp(i, [0x3d5a27, 0x4b6b2d, 0x5d8037, 0x739945], fine(x, y) * 1.05)
      t.height[i] += 0.55
      t.gloss[i] = 0.03
    }
  })
}
function planks(t: Tile, colors: number[], seam: number, boards = 4) {
  const h = SIZE / boards
  const tone = Array.from({ length: boards }, () => t.r()),
    cut = tone.map((_, i) => Math.floor(((i * 13 + 5) % 29) + 2))
  const wave = t.noise(5, 4)
  t.each((x, y, i) => {
    const b = Math.floor(y / h),
      dy = y - b * h
    if (dy === 0 || x === cut[b]) {
      t.set(i, hex(seam))
      t.height[i] = 0
      return
    }
    const grain = Math.sin((dy * 1.7 + wave(x * 0.5, y) * 5 + b * 3) * 1.35) * 0.5 + 0.5
    const v = 0.5 + (tone[b] - 0.5) * 0.5 + (grain - 0.5) * 0.46 + (t.r() - 0.5) * 0.2
    t.ramp(i, colors, v, dy === 1 ? 1.1 : dy === h - 1 ? 0.84 : 1)
    t.height[i] = 0.8 + grain * 0.24
    t.gloss[i] = 0.2
  })
  for (let b = 0; b < boards; b++)
    for (const d of [2, -2]) t.rect(cut[b] + d, b * h + Math.floor(h / 2), 1, 1, seam, 0.3)
}
function timber(t: Tile, colors: number[], gloss = 0.1) {
  const a = t.noise(8),
    b = t.noise(3, 5)
  t.each((x, y, i) => {
    const ridge = a(x * 1.0, y * 0.22) * 0.72 + b(x, y * 0.5) * 0.28
    const crack = a(x + 11, y * 0.19 + 5) < 0.2
    t.ramp(i, colors, crack ? 0 : ridge * 1.1 + (t.r() - 0.5) * 0.17)
    t.height[i] = crack ? 0 : ridge * 1.15
    t.gloss[i] = gloss
  })
}
function soil(t: Tile, colors: number[]) {
  const a = t.noise(8),
    b = t.noise(16, 1)
  t.each((x, y, i) => {
    const v = a(x, y) * 0.52 + b(x, y) * 0.3 + t.r() * 0.27
    t.ramp(i, colors, (v - 0.17) * 1.25)
    t.height[i] = v * 0.8
    t.gloss[i] = 0.02
  })
}
function fringe(t: Tile, body: number[], cover: number[], depth: number, ragged: number) {
  soil(t, body)
  const a = t.noise(16, 7)
  for (let x = 0; x < SIZE; x++) {
    const d = depth + Math.floor(a(x, 3) * ragged)
    // Row zero is the bottom of the tile in world space.
    for (let y = SIZE - d; y < SIZE; y++) {
      const i = x + y * SIZE
      t.ramp(i, cover, a(x, y) * 0.7 + t.r() * 0.36, y === SIZE - d ? 0.8 : 1)
      t.height[i] = 1.25
    }
  }
}
function foliage(t: Tile, colors: number[], open: number, bloom?: number[]) {
  const a = t.noise(9),
    b = t.noise(16, 2)
  t.each((x, y, i) => {
    const v = a(x, y) * 0.6 + b(x, y) * 0.4 + (t.r() - 0.5) * 0.35
    t.ramp(i, colors, v)
    t.height[i] = v * 1.7
    t.alpha[i] = b(x + 7, y + 3) * 0.6 + t.r() * 0.4 < open ? 0 : 1
    t.gloss[i] = 0.1
  })
  if (bloom)
    for (let k = 0; k < 8; k++) {
      const x = Math.floor(t.r() * 32),
        y = Math.floor(t.r() * 32)
      const c = bloom[k % bloom.length]
      t.rect(x, y - 1, 1, 3, c, 2.2)
        .rect(x - 1, y, 3, 1, c, 2.2)
        .rect(x, y, 1, 1, 0xffe9a0, 2.4)
      for (let m = -1; m < 2; m++)
        for (let n = -1; n < 2; n++) t.alpha[((x + m + 32) % 32) + ((y + n + 32) % 32) * 32] = 1
    }
}
function corrugated(t: Tile, colors: number[]) {
  const wear = t.noise(5),
    fine = t.noise(16, 4)
  t.each((x, y, i) => {
    const k = x % 8
    const rust = wear(x, y) * 0.7 + fine(x, y) * 0.3 > 0.74 && t.r() > 0.25
    const lit = k === 0 || k === 7 ? 0.62 : k === 1 ? 1.16 : k === 6 ? 0.82 : 1
    if (rust) t.ramp(i, [0x5d3426, 0x7a4329, 0x93552f], fine(x, y), lit)
    else t.ramp(i, colors, 0.5 + (fine(x, y) - 0.5) * 0.7 + (t.r() - 0.5) * 0.17, lit)
    t.height[i] = k === 0 || k === 7 ? 0 : k === 1 || k === 6 ? 1.2 : 1.7
    t.gloss[i] = rust ? 0.06 : 0.42
  })
}
function plate(t: Tile, colors: number[], grid: number, rivets = true, gloss = 0.46) {
  const s = SIZE / grid,
    a = t.noise(7),
    b = t.noise(16, 2)
  t.each((x, y, i) => {
    const dx = x % s,
      dy = y % s
    const v = 0.5 + (a(x, y) - 0.5) * 0.62 + (b(x, y) - 0.5) * 0.36 + (t.r() - 0.5) * 0.08
    const joint = dx === 0 || dy === 0
    t.ramp(i, colors, v, joint ? 0.6 : dx === 1 || dy === 1 ? 1.15 : dx === s - 1 || dy === s - 1 ? 0.84 : 1)
    t.height[i] = joint ? 0 : 0.9 + b(x, y) * 0.12
    t.gloss[i] = joint ? 0.1 : gloss + (a(x, y) - 0.5) * 0.3
  })
  if (rivets)
    for (let gx = 0; gx < grid; gx++)
      for (let gy = 0; gy < grid; gy++)
        for (const px of [3, s - 4])
          for (const py of [3, s - 4]) {
            const i = gx * s + px + (gy * s + py) * SIZE
            t.set(i, hex(colors[colors.length - 1]), 1.12)
            t.height[i] = 1.9
          }
}
function cloth(t: Tile, colors: number[]) {
  const a = t.noise(6)
  t.each((x, y, i) => {
    const weave = (x + y) % 2 ? 0.12 : -0.12
    t.ramp(i, colors, 0.5 + weave + (a(x, y) - 0.5) * 0.5 + (t.r() - 0.5) * 0.18)
    t.height[i] = 0.5 + weave * 1.6
    t.gloss[i] = 0
  })
}
function lamp(t: Tile, core: number[], frame: number, bars = true) {
  const a = t.noise(6)
  t.each((x, y, i) => {
    const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) / 16
    t.ramp(i, core, 1.12 - d * 0.62 + (a(x, y) - 0.5) * 0.36)
    t.glow[i] = 1 - d * 0.35
    t.gloss[i] = 0.4
    const edge = x < 3 || y < 3 || x > 28 || y > 28
    if (edge || (bars && (x === 15 || x === 16 || y === 15 || y === 16))) {
      t.set(i, hex(frame), x === 0 || y === 31 ? 1.35 : 1)
      t.glow[i] = 0
      t.height[i] = 1.6
    }
  })
}
function window32(t: Tile, frame: number, panes: number[], lit: number) {
  const a = t.noise(5)
  t.each((x, y, i) => {
    const mullion = x < 2 || x > 29 || y < 2 || y > 29 || x === 15 || x === 16 || y === 15 || y === 16
    if (mullion) {
      t.set(i, hex(frame), x % 16 === 0 || y % 16 === 15 ? 1.2 : 0.95)
      t.height[i] = 1.5
      return
    }
    t.ramp(i, panes, a(x, y) + (t.r() - 0.5) * 0.1)
    t.glow[i] = lit * (0.7 + a(x, y) * 0.5)
    t.gloss[i] = 0.85
    if (!lit && (x + y) % 16 < 2) t.set(i, hex(panes.at(-1)!), 1.25)
  })
}
function shingles(t: Tile, colors: number[]) {
  const a = t.noise(16)
  t.each((x, y, i) => {
    const row = Math.floor(y / 8),
      k = (x + (row % 2) * 4) % 8,
      dy = 7 - (y % 8)
    const arc = Math.abs(k - 3.5)
    const gap = dy > 5 && arc > 2.4
    t.ramp(
      i,
      colors,
      gap ? 0 : 0.5 + (a(x, y) - 0.5) * 0.5 - arc * 0.05,
      gap ? 0.6 : dy < 1 ? 1.2 : dy > 5 ? 0.76 : 1,
    )
    t.height[i] = gap ? 0 : 1.4 - dy * 0.12 - arc * 0.13
    t.gloss[i] = 0.26
  })
}
function crate(t: Tile) {
  planks(t, [0x8a5f33, 0x9e6f3d, 0xb17f48, 0xc08d52], 0x5a3b21)
  t.each((x, y, i) => {
    const rim = x < 4 || x > 27 || y < 4 || y > 27
    const brace = Math.abs(x - y) < 3
    if (!rim && !brace) {
      t.color[i * 3] *= 0.86
      t.color[i * 3 + 1] *= 0.86
      t.color[i * 3 + 2] *= 0.86
      return
    }
    const edge = x === 0 || y === 31 || (brace && !rim && x - y === -2)
    t.ramp(i, [0x74502c, 0x8a6036, 0x9b6f40], t.r() * 0.6 + 0.3, edge ? 1.24 : x === 31 || y === 0 ? 0.68 : 1)
    t.height[i] = 1.9
  })
  for (const x of [2, 29]) for (const y of [2, 29]) t.rect(x, y, 1, 1, 0xd8d2c2, 2.6)
}
function hazard(t: Tile) {
  const a = t.noise(16)
  t.each((x, y, i) => {
    const on = (x + y) % 16 < 8
    t.ramp(i, on ? [0xc98a1c, 0xe5a526, 0xf2b833] : [0x1f2022, 0x292a2d, 0x333437], a(x, y))
    t.height[i] = 0.6
    t.gloss[i] = 0.3
    if (a(x + 5, y + 9) > 0.86) t.set(i, hex(0x6b655b))
  })
}
function terrazzo(t: Tile, base: number[], chips: number[], tiles = 1, gloss = 0.62) {
  const a = t.noise(6),
    s = SIZE / tiles
  t.each((x, y, i) => {
    t.ramp(i, base, a(x, y) + (t.r() - 0.5) * 0.2)
    t.height[i] = 1
    t.gloss[i] = gloss
  })
  for (let k = 0; k < 74; k++)
    t.rect(Math.floor(t.r() * 32), Math.floor(t.r() * 32), t.r() > 0.6 ? 2 : 1, 1, chips[k % chips.length])
  t.each((x, y, i) => {
    if (x % s === 0 || y % s === 0) {
      t.set(i, hex(base[0]), 0.62)
      t.height[i] = 0.2
      t.gloss[i] = 0.1
    } else if (x % s === 1 || y % s === s - 1) for (let k = 0; k < 3; k++) t.color[i * 3 + k] *= 1.1
  })
}
function goods(t: Tile) {
  t.each((_, __, i) => t.set(i, [42, 32, 27], 0.9 + t.r() * 0.2))
  for (const y of [1, 17]) {
    t.rect(0, y - 1, 32, 2, 0x8d6237, 2)
    let x = 1
    while (x < 30) {
      const w = 2 + Math.floor(t.r() * 4),
        h = 6 + Math.floor(t.r() * 7)
      const c = [0xb7432e, 0xd59a37, 0x3e7a78, 0xe6d6ac, 0x47598d, 0x6a8a3e][Math.floor(t.r() * 6)]
      t.rect(x, y + 1, Math.min(w, 31 - x), h, c, 1.2).rect(
        x,
        y + Math.floor(h * 0.55),
        Math.min(w, 31 - x),
        1,
        0xf2e6c6,
      )
      x += w + 1
    }
  }
}
function screen(t: Tile, ink: number, paper: number, glow: number, kind: number) {
  t.rect(0, 0, 32, 32, paper, 0.6, glow)
  if (kind === 0) {
    for (let k = 0; k < 5; k++) t.rect(4 + k * 5, 6, 4, 5 + ((k * 7) % 13), ink, 0.7, glow * 0.7)
    t.rect(4, 26, 16, 2, ink, 0.7, glow)
  } else if (kind === 1) {
    for (let k = 0; k < 9; k++)
      t.rect(6 + k, 7 + k, 4, 2, ink, 0.7, glow).rect(6 + k, 23 - k, 4, 2, ink, 0.7, glow)
    for (let k = 0; k < 9; k++)
      t.rect(15 + k, 7 + k, 4, 2, ink, 0.7, glow).rect(15 + k, 23 - k, 4, 2, ink, 0.7, glow)
  }
  t.each((x, y, i) => {
    if (x < 1 || y < 1 || x > 30 || y > 30) {
      t.set(i, [26, 28, 31])
      t.glow[i] = 0
      t.height[i] = 1.5
    }
  })
}
function tuft(t: Tile, colors: number[], blades: number, top: number, bloom = 0) {
  t.alpha.fill(0)
  t.each((_, __, i) => t.set(i, hex(colors[1])))
  for (let k = 0; k < blades; k++) {
    let x = 2 + t.r() * 28
    const lean = (t.r() - 0.5) * 0.65,
      h = 8 + t.r() * top
    for (let y = 0; y < h; y++) {
      x += lean * (y / h)
      const i = (Math.floor(x + 32) % 32) + y * 32
      t.ramp(i, colors, 0.18 + (y / h) * 0.8)
      t.alpha[i] = 1
      if (y < h * 0.4) t.alpha[((Math.floor(x) + 33) % 32) + y * 32] = 1
    }
    if (bloom && k % 4 === 0) {
      const a = Math.floor(x),
        b = Math.min(28, Math.floor(h))
      t.rect(a - 1, b, 3, 3, bloom).rect(a, b + 1, 1, 1, 0xffe07a)
      for (let m = -1; m < 2; m++) for (let n = 0; n < 3; n++) t.alpha[((a + m + 32) % 32) + (b + n) * 32] = 1
    }
  }
}

const greens = [0x34591f, 0x416d27, 0x508131, 0x60943a, 0x72a746]
const paints: Record<string, (t: Tile) => void> = {
  grass: (t) => {
    soil(t, greens)
    t.each((_, __, i) => (t.height[i] *= 1.5))
  },
  turf: (t) => fringe(t, [0x5a3f2a, 0x6c4c33, 0x7d5a3d, 0x8d6847], greens, 5, 6),
  dirt: (t) => soil(t, [0x553b27, 0x674930, 0x79573a, 0x8b6646]),
  stone: (t) => rock(t, [0x68696a, 0x757676, 0x828382, 0x8f908e]),
  ashlar: (t) =>
    masonry(t, 2, 1, [0x6f6a66, 0x7e7974, 0x8c8781, 0x9b958f], 0x47423f, { gap: 1, bevel: 1, vary: 0.17 }),
  mossbrick: (t) =>
    masonry(t, 2, 1, [0x6a6863, 0x79776f, 0x87857c, 0x959388], 0x44433c, { moss: 0.4, bevel: 1, vary: 0.17 }),
  cobble: (t) =>
    masonry(t, 4, 3, [0x5d5d5c, 0x737372, 0x868583, 0x9a9895], 0x3d3c3b, { shift: 0.42, vary: 0.4 }),
  mosscobble: (t) =>
    masonry(t, 4, 3, [0x5b5c56, 0x70716a, 0x83847a, 0x96968a], 0x393a34, {
      shift: 0.42,
      vary: 0.4,
      moss: 0.52,
    }),
  brick: (t) => masonry(t, 4, 2, [0x7c4838, 0x8c5442, 0x9b614d, 0xaa705b], 0xa79c90, { vary: 0.3 }),
  darkbrick: (t) => masonry(t, 4, 2, [0x2c2d33, 0x36373e, 0x41424a, 0x4d4e57], 0x1c1d21, { vary: 0.22 }),
  paver: (t) => masonry(t, 2, 2, [0xa49a8b, 0xb3a999, 0xc1b7a6, 0xcfc5b3], 0x7d7468, { vary: 0.16 }),
  road: (t) =>
    masonry(t, 4, 2, [0x4e4b4d, 0x5b585a, 0x696567, 0x777375], 0x353235, { vary: 0.32, moss: 0.05 }),
  oak: (t) => planks(t, [0x9d7443, 0xaf844f, 0xbf945c, 0xcda36a], 0x6d4c2a),
  birch: (t) => planks(t, [0xbfa883, 0xcdb893, 0xd9c6a3, 0xe5d4b3], 0x957f5f),
  spruce: (t) => planks(t, [0x4b321f, 0x5a3d26, 0x694a30, 0x79583b], 0x2f1f13),
  lacquer: (t) => timber(t, [0x5c1f18, 0x74291e, 0x8b3425, 0xa2422e], 0.44),
  bark: (t) => timber(t, [0x33261c, 0x463427, 0x584333, 0x6b5341]),
  rings: (t) =>
    t.each((x, y, i) => {
      const d = Math.hypot(x - 15.5, y - 15.5)
      t.ramp(
        i,
        [0x8f6b40, 0xa67f4f, 0xbb9360],
        d > 14 ? 0 : (Math.sin(d * 1.9) + 1.1) * 0.45,
        d > 14 ? 0.55 : 1,
      )
      t.height[i] = 0.6
    }),
  plaster: (t) => rock(t, [0xd2c8b4, 0xddd4c1, 0xe6decc, 0xeee7d7], 0.4),
  roof: (t) => shingles(t, [0x1f2a30, 0x2c3a41, 0x394a52, 0x495c64]),
  redroof: (t) => shingles(t, [0x4d1d18, 0x6b2a20, 0x85372a, 0x9c4535]),
  sandstone: (t) => masonry(t, 2, 1, [0xc3a06b, 0xd0ae79, 0xdbbb88, 0xe5c897], 0x9a7b4d, { vary: 0.14 }),
  sand: (t) => soil(t, [0xcdb07c, 0xd8bd8a, 0xe2c998, 0xebd5a7]),
  snow: (t) => {
    rock(t, [0xd3e0ec, 0xe0eaf3, 0xecf3f8, 0xf7fbfd], 0.6)
    t.gloss.fill(0.3)
  },
  snowside: (t) => fringe(t, [0x55535a, 0x66646b, 0x77747b, 0x88858c], [0xd6e2ed, 0xe5eef5, 0xf4f9fc], 8, 7),
  ice: (t) => {
    rock(t, [0x7fb0d3, 0x90bfdf, 0xa3cfe9, 0xbadef1], 0.3)
    t.gloss.fill(0.92)
  },
  gravel: (t) =>
    masonry(t, 8, 7, [0x6c665f, 0x847d75, 0x9a928a, 0xb0a89f], 0x4c4742, { shift: 0.4, vary: 0.5 }),
  concrete: (t) => plate(t, [0x8d8c86, 0x989790, 0xa3a29b, 0xaeada6], 1, false, 0.16),
  slate: (t) => plate(t, [0x24272c, 0x2d3137, 0x373c43, 0x424850], 2, false, 0.34),
  iron: (t) => plate(t, [0x5b6469, 0x687176, 0x768085, 0x868f94], 1),
  steel: (t) => plate(t, [0x21262b, 0x2a3036, 0x343b42, 0x40484f], 1),
  redsheet: (t) => corrugated(t, [0x8f2f22, 0xa73b2a, 0xbc4935]),
  bluesheet: (t) => corrugated(t, [0x24527a, 0x2e648f, 0x3a77a4]),
  yellowsheet: (t) => corrugated(t, [0xb97d22, 0xd0932c, 0xe2a83a]),
  greensheet: (t) => corrugated(t, [0x2f5f4b, 0x3a735b, 0x47876c]),
  carpet: (t) => cloth(t, [0x7c1f1d, 0x972a26, 0xae3731]),
  canvas: (t) => cloth(t, [0xc4b893, 0xd5caa6, 0xe4dab9]),
  awning: (t) => {
    cloth(t, [0xd5c9a8, 0xe5dabb, 0xf1e8cd])
    t.each((x, _, i) => {
      if (x % 16 < 8) t.ramp(i, [0x9c3021, 0xb63c29, 0xc84b35], t.r())
    })
  },
  lantern: (t) => lamp(t, [0xffa53a, 0xffc05e, 0xffd98a, 0xfff0c2], 0x2c211a),
  glow: (t) => lamp(t, [0xd6e9e0, 0xe5f4ec, 0xf4fff9], 0x3b4648, false),
  lit: (t) => window32(t, 0x4a3120, [0xf5a53e, 0xffc163, 0xffdb8f], 0.9),
  pane: (t) => window32(t, 0x3b444b, [0x2b4252, 0x3a5668, 0x54758a], 0),
  leaves: (t) => foliage(t, [0x254717, 0x32591f, 0x406c29, 0x528235, 0x679743], 0.27),
  blossom: (t) =>
    foliage(t, [0xa9587c, 0xc4749a, 0xdc92b2, 0xeeb0c9], 0.2, [0xffd9e7, 0xf7c0d5, 0xffeaf2, 0x6f9a48]),
  needles: (t) => foliage(t, [0x17302a, 0x1f3d33, 0x294b3d, 0x355b49], 0.24),
  autumn: (t) => foliage(t, [0x9b3f1b, 0xba5420, 0xd16f2a, 0xe38f3c], 0.27),
  bamboo: (t) => {
    const a = t.noise(16)
    t.each((x, y, i) => {
      const knot = y % 16
      const side = Math.abs((x % 8) - 3.5) / 4
      t.ramp(
        i,
        [0x5b7d2a, 0x6f9336, 0x84a944, 0x9bbd58],
        0.92 - side * 0.72 + (a(x, y) - 0.5) * 0.24,
        knot === 0 ? 0.6 : knot === 1 ? 1.3 : 1,
      )
      t.height[i] = knot === 0 ? 2 : 1 - side * 0.5
      t.gloss[i] = 0.36
    })
  },
  hazard,
  crate,
  shelf: goods,
  tealtile: (t) => {
    masonry(t, 4, 4, [0x17484a, 0x1d5657, 0x246464, 0x2d7371], 0x0e2d30, { shift: 0, vary: 0.13 })
    t.each((_, __, i) => (t.gloss[i] = t.height[i] > 0.5 ? 0.74 : 0.1))
  },
  creamtile: (t) => {
    masonry(t, 4, 4, [0xc9c0a8, 0xd6cdb6, 0xe2dac4, 0xece5d1], 0x8a8371, { shift: 0, vary: 0.1 })
    t.each((_, __, i) => (t.gloss[i] = t.height[i] > 0.5 ? 0.7 : 0.1))
  },
  platform: (t) =>
    terrazzo(t, [0x3a4a4d, 0x43555a, 0x4c6066], [0x6f8a8c, 0x2b3a3e, 0x8fa19c, 0xb78955], 1, 0.7),
  marble: (t) => terrazzo(t, [0xaca79b, 0xb9b4a7, 0xc6c1b4], [0xd8d3c6, 0x8d8779, 0x9b7f63], 2, 0.5),
  orange: (t) => plate(t, [0xc4511e, 0xda6126, 0xec7331, 0xf5864a], 1, false, 0.3),
  adboard: (t) => screen(t, 0xe4572a, 0xf6ecd2, 0.55, 0),
  arrow: (t) => screen(t, 0xffb63f, 0x15191d, 0.8, 1),
  signal: (t) => {
    t.rect(0, 0, 32, 32, 0x30100c, 0.5, 0)
    t.rect(4, 4, 24, 24, 0xff3b24, 1, 1).rect(8, 8, 9, 9, 0xff8a6a, 1, 1)
  },
  gilt: (t) => {
    plate(t, [0xa97824, 0xc6922f, 0xe0ac42, 0xf3c663], 2, false, 0.7)
  },
  straw: (t) => timber(t, [0xa78736, 0xbf9d45, 0xd3b357, 0xe3c66d]),
  target: (t) => {
    planks(t, [0xc9b48c, 0xd8c59e, 0xe5d4b0], 0x8a7552)
    t.each((x, y, i) => {
      const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5))
      if (d < 13 && Math.floor(d / 3) % 2 === 0) t.set(i, [201, 58, 41], 0.92 + t.r() * 0.12)
    })
  },
  tuft: (t) => tuft(t, [0x33571f, 0x47702a, 0x5c8936, 0x77a548], 17, 16),
  bloom: (t) => tuft(t, [0x33571f, 0x47702a, 0x5c8936], 9, 13, 0xf0f0ea),
  fern: (t) => tuft(t, [0x24451f, 0x335b29, 0x467336, 0x5b8a45], 26, 19),
  reed: (t) => tuft(t, [0x7a7a3a, 0x97944b, 0xb5ae60, 0xcfc67a], 13, 21),
  sprig: (t) => foliage(t, [0x4a7424, 0x5e8c2f, 0x74a43d, 0x8dbb50], 0.55),
}
export type Paint = keyof typeof paints
export const layers = Object.fromEntries(Object.keys(paints).map((k, i) => [k, i])) as Record<string, number>
export const averages: RGB[] = []

let atlas: { albedo: T.DataArrayTexture; surface: T.DataArrayTexture } | undefined
export function tileAtlas() {
  if (atlas) return atlas
  const names = Object.keys(paints),
    count = names.length
  const a = new Uint8Array(N * 4 * count),
    b = new Uint8Array(N * 4 * count)
  names.forEach((name, layer) => {
    const t = new Tile(layer + 3)
    paints[name](t)
    const base = layer * N * 4,
      total: RGB = [0, 0, 0]
    t.each((x, y, i) => {
      const h = t.height,
        W = SIZE - 1
      const dx = h[((x + 1) & W) + y * SIZE] - h[((x - 1) & W) + y * SIZE],
        dy = h[x + ((y + 1) & W) * SIZE] - h[x + ((y - 1) & W) * SIZE]
      const nx = -dx * 0.42,
        ny = -dy * 0.42,
        len = Math.hypot(nx, ny, 1)
      for (let k = 0; k < 3; k++) {
        const v = Math.min(255, Math.max(0, t.color[i * 3 + k]))
        a[base + i * 4 + k] = v
        total[k] += Math.pow(v / 255, 2.2) / N
      }
      a[base + i * 4 + 3] = t.alpha[i] * 255
      b[base + i * 4] = 127.5 + (nx / len) * 127
      b[base + i * 4 + 1] = 127.5 + (ny / len) * 127
      b[base + i * 4 + 2] = Math.min(1, Math.max(0, t.gloss[i])) * 255
      b[base + i * 4 + 3] = Math.min(1, t.glow[i]) * 255
    })
    averages[layer] = total
  })
  const make = (data: Uint8Array, color: boolean) => {
    const tex = new T.DataArrayTexture(data as Uint8Array<ArrayBuffer>, SIZE, SIZE, count)
    tex.format = T.RGBAFormat
    tex.type = T.UnsignedByteType
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.magFilter = T.NearestFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.anisotropy = 8
    if (color) tex.colorSpace = T.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }
  return (atlas = { albedo: make(a, true), surface: make(b, false) })
}

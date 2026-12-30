import * as T from 'three'
import { Blocks, group, paneMat } from './blocks'
import { random, TAU } from '../core/math'
import { type Block, type Field, type Theme } from '../core/maps'
import { Voxels, light } from './voxel'
import { applyWeather, dome, weathers, type Weather } from './sky'
import { station } from './station'

type Rng = () => number
const snowy = (t: Theme) => t === 'snow' || t === 'village'

// --- plants -------------------------------------------------------------
function spruce(v: Voxels, x: number, z: number, h: number, snow: boolean, y = 0) {
  v.fill(x - 0.5, y, z - 0.5, x + 0.5, y + h * 0.7, z + 0.5, 'log')
  const tiers = Math.round((h - 2) / 1)
  for (let i = 0; i < tiers; i++) {
    const up = y + 2 + i,
      r = Math.max(0.5, Math.round((1 - i / tiers) * h * 0.52) / 2 + (i % 2 ? 0 : 0.5))
    v.fill(x - r, up, z - r, x + r, up + 0.5, z + r, 'needles', true)
    if (r > 0.5) v.fill(x - r + 0.5, up + 0.5, z - r + 0.5, x + r - 0.5, up + 1, z + r - 0.5, 'needles', true)
    if (snow) v.trim(x, up + 0.53, z, 2 * r - 0.2, 0.07, 2 * r - 0.2, 'snow')
  }
  v.fill(x - 0.5, y + 2 + tiers, z - 0.5, x + 0.5, y + 3 + tiers, z + 0.5, snow ? 'snow' : 'needles', true)
}
function tree(v: Voxels, x: number, z: number, h: number, crown: string, rng: Rng, y = 0) {
  v.fill(x - 0.5, y, z - 0.5, x + 0.5, y + h, z + 0.5, 'log')
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + rng(),
      far = i ? 1 + rng() * 1.2 : 0,
      r = 1 + Math.round(rng() * 2) / 2
    const cx = Math.round((x + Math.cos(a) * far) * 2) / 2,
      cz = Math.round((z + Math.sin(a) * far) * 2) / 2,
      cy = y + h - 0.5 + Math.round(rng() * 4) / 2
    v.fill(cx - r, cy - 0.5, cz - r, cx + r, cy + 0.5, cz + r, crown, true)
    v.fill(cx - r + 0.5, cy + 0.5, cz - r + 0.5, cx + r - 0.5, cy + 1, cz + r - 0.5, crown, true)
  }
}
function palm(v: Voxels, x: number, z: number, h: number, rng: Rng, y = 0) {
  v.fill(x - 0.5, y, z - 0.5, x + 0.5, y + h, z + 0.5, 'log')
  for (let k = 0; k < 9; k++) {
    const a = (k * TAU) / 9 + rng() * 0.4,
      reach = 6 + Math.floor(rng() * 2)
    for (let i = 0; i < reach; i++) {
      const w = 0.72 - i * 0.06
      v.trim(
        x + Math.cos(a) * i * 0.42,
        y + h + 0.36 + i * 0.1 - i * i * 0.062,
        z + Math.sin(a) * i * 0.42,
        w,
        0.2,
        w,
        'leaves',
      )
    }
  }
  for (const [dx, dz] of [
    [0.5, 0.2],
    [-0.4, 0.5],
    [0.1, -0.6],
  ])
    v.trim(x + dx, y + h - 0.12, z + dz, 0.26, 0.26, 0.26, 'bark')
}
function bamboo(v: Voxels, x: number, z: number, h: number, rng: Rng, y = 0) {
  const w = 0.17 + rng() * 0.07,
    lean = (rng() - 0.5) * 0.9
  for (let i = 0; i < 4; i++) v.trim(x + (lean * i) / 4, y + (h * (i + 0.5)) / 4, z, w, h / 4, w, 'bamboo')
  for (let i = 0; i < 5; i++) {
    const s = 1.1 + rng() * 1.3
    v.plant(
      x + lean * 0.8 + (rng() - 0.5) * 1.3,
      y + h * (0.48 + rng() * 0.5) - 0.4,
      z + (rng() - 0.5) * 1.3,
      s,
      'sprig',
      rng() * 3,
    )
  }
}

// --- roofs, walls and props ------------------------------------------------
function gable(v: Voxels, b: Block, mat: string, curl: boolean, snow: boolean) {
  const x0 = b.x - b.w / 2,
    x1 = b.x + b.w / 2,
    z0 = b.z - b.l / 2,
    z1 = b.z + b.l / 2,
    y = b.y - b.h / 2,
    long = b.w >= b.l
  const half = Math.min(b.w, b.l) / 2 + 0.5
  v.fill(x0 - 0.5, y, z0 - 0.5, x1 + 0.5, y + 0.5, z1 + 0.5, mat)
  const steps = Math.min(Math.floor(half / 0.5) - 1, 6)
  for (let k = 1; k <= steps; k++) {
    const inset = k * 0.5 - 0.5,
      end = curl ? inset * 0.5 : -0.5
    const X = long ? end : inset,
      Z = long ? inset : end
    v.fill(x0 + X, y + k * 0.5, z0 + Z, x1 - X, y + k * 0.5 + 0.5, z1 - Z, mat)
  }
  const top = y + steps * 0.5 + 0.5
  if (long) v.trim(b.x, top + 0.09, b.z, b.w - (curl ? steps * 0.5 : -1), 0.24, 0.36, curl ? 'ashlar' : 'log')
  else v.trim(b.x, top + 0.09, b.z, 0.36, 0.24, b.l - (curl ? steps * 0.5 : -1), curl ? 'ashlar' : 'log')
  if (snow) {
    for (let k = 0; k <= steps; k++) {
      const inset = k ? k * 0.5 - 0.5 : -0.5
      const at = y + k * 0.5 + 0.54
      for (const s of [-1, 1])
        if (long) v.trim(b.x, at, b.z + s * (b.l / 2 - inset - 0.25), b.w + 1.04, 0.1, 0.54, 'snow')
        else v.trim(b.x + s * (b.w / 2 - inset - 0.25), at, b.z, 0.54, 0.1, b.l + 1.04, 'snow')
    }
  }
  if (curl)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const cx = b.x + sx * (b.w / 2 + 0.5),
          cz = b.z + sz * (b.l / 2 + 0.5)
        v.trim(cx, y + 0.56, cz, 0.5, 0.36, 0.5, mat)
        v.trim(cx + sx * 0.24, y + 0.82, cz + sz * 0.24, 0.26, 0.42, 0.26, mat)
      }
}
function lantern(v: Voxels, x: number, y: number, z: number, power: number, drop = 0.5) {
  v.trim(x, y + drop / 2 + 0.2, z, 0.05, drop, 0.05, 'steel')
  v.trim(x, y + 0.23, z, 0.3, 0.07, 0.3, 'steel').trim(x, y - 0.2, z, 0.3, 0.06, 0.3, 'steel')
  v.trim(x, y, z, 0.32, 0.36, 0.32, 'lantern')
  v.lamp(x, y - 0.1, z, 0xffb45e, power, 8.5)
}
// Every face of a container gets a frame, doors and locking bars.
function container(v: Voxels, b: Block) {
  const { x, y, z, w, h, l } = b,
    t = 0.12
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      v.trim(x + (s * w) / 2, y, z + (q * l) / 2, t, h + t, t, 'steel')
      v.trim(x, y + (s * h) / 2, z + (q * l) / 2, w, t, t, 'steel')
      v.trim(x + (q * w) / 2, y + (s * h) / 2, z, t, t, l, 'steel')
    }
  const long = w > l
  for (const s of [-1, 1])
    for (const k of [-0.3, -0.12, 0.12, 0.3])
      if (long) v.trim(x + s * (w / 2 + 0.03), y, z + l * k, 0.05, h - 0.3, 0.05, 'iron')
      else v.trim(x + w * k, y, z + s * (l / 2 + 0.03), 0.05, h - 0.3, 0.05, 'iron')
}
const caps: Record<string, string> = {
  plaster: 'roof',
  brick: 'ashlar',
  lacquer: 'gilt',
  mossbrick: 'mossbrick',
  mosscobble: 'mosscobble',
  cobble: 'cobble',
  sandstone: 'sandstone',
  creamtile: 'oak',
  redroof: 'gilt',
  darkbrick: 'ashlar',
  spruce: 'log',
  concrete: 'concrete',
}
function dress(v: Voxels, f: Field, b: Block, rng: Rng, covered: boolean) {
  const { x, y, z, w, h, l, kind, mat } = b,
    top = y + h / 2,
    snow = snowy(f.theme) && !covered,
    bottom = y - h / 2
  if (kind === 'roof') {
    if (h > 0.6) {
      v.put(x, y, z, w, h, l, mat)
      v.trim(x, top + 0.14, z, w + 0.7, 0.3, l + 0.7, 'roof').trim(
        x,
        top + 0.38,
        z,
        w - 0.6,
        0.22,
        l + 0.1,
        'roof',
      )
      return
    }
    if (mat === 'steel') {
      v.put(x, y, z, w, h, l, mat)
      v.trim(x, top + 0.12, z, w + 0.3, 0.26, 0.24, 'yellowsheet')
      for (const s of [-1, 1]) {
        v.trim(x, top + 0.1, z + s * (l / 2), w + 0.3, 0.3, 0.2, 'iron')
        v.trim(x + s * (w / 2), top + 0.1, z, 0.2, 0.3, l, 'iron')
      }
      v.trim(x + w * 0.2, top + 0.5, z - l * 0.2, 1.6, 0.9, 1.2, 'iron').trim(
        x + w * 0.2,
        top + 0.98,
        z - l * 0.2,
        1.2,
        0.08,
        0.8,
        'steel',
      )
      return
    }
    gable(v, b, mat, f.theme === 'bamboo' || f.theme === 'palace', snowy(f.theme))
    return
  }
  v.put(x, y, z, w, h, l, mat)
  if (mat.endsWith('sheet')) container(v, b)
  if (kind === 'wall' && h >= 2 && bottom < 0.1 && !covered) {
    const cap = caps[mat]
    if (cap) {
      v.trim(x, top + 0.09, z, w + 0.34, 0.2, l + 0.34, cap)
      if (cap === 'roof' || cap === 'gilt')
        v.trim(x, top + 0.26, z, Math.max(0.3, w - 0.2), 0.18, Math.max(0.3, l - 0.2), cap)
    }
    v.trim(
      x,
      0.14,
      z,
      w + 0.1,
      0.28,
      l + 0.1,
      mat === 'plaster' || mat === 'lacquer' ? 'ashlar' : mat === 'brick' ? 'darkbrick' : mat,
    )
    // Timber framing breaks up a long rendered wall.
    if (mat === 'plaster' || mat === 'creamtile')
      for (const s of [-1, 1]) {
        const n = Math.max(1, Math.round((w > l ? w : l) / 2.5))
        for (let i = 0; i <= n; i++) {
          const t = i / n - 0.5
          if (w > l) v.trim(x + t * (w - 0.2), y + 0.1, z + s * (l / 2 + 0.02), 0.2, h - 0.3, 0.07, 'lacquer')
          else v.trim(x + s * (w / 2 + 0.02), y + 0.1, z + t * (l - 0.2), 0.07, h - 0.3, 0.2, 'lacquer')
        }
      }
    if (mat === 'brick' && Math.max(w, l) > 5)
      for (const s of [-1, 1])
        if (w > l) v.trim(x, y + h * 0.18, z + s * (l / 2 + 0.03), w, 0.14, 0.1, 'ashlar')
        else v.trim(x + s * (w / 2 + 0.03), y + h * 0.18, z, 0.1, 0.14, l, 'ashlar')
    // Solid buildings read as houses, with dressed windows on the long sides.
    if (w > 4 && l > 3.5) {
      v.fill(x - w / 2 - 0.5, top, z - l / 2 - 0.5, x + w / 2 + 0.5, top + 0.5, z + l / 2 + 0.5, 'air')
      const roof: Block = { ...b, kind: 'roof', y: top + 0.25, h: 0.5 }
      gable(
        v,
        roof,
        f.theme === 'bamboo' ? 'roof' : f.theme === 'palace' ? 'gilt' : 'spruce',
        f.theme === 'bamboo' || f.theme === 'palace',
        snow,
      )
      for (const s of [-1, 1]) {
        const n = Math.floor((w > l ? w : l) / 2.6)
        for (let i = 0; i < n; i++) {
          const t = ((i + 0.5) / n - 0.5) * (w > l ? w : l)
          const px = w > l ? x + t : x + s * (w / 2 + 0.03),
            pz = w > l ? z + s * (l / 2 + 0.03) : z + t
          v.trim(px, 1.9, pz, w > l ? 1 : 0.06, 1, w > l ? 0.06 : 1, 'lit', true)
          v.trim(px, 1.34, pz, w > l ? 1.24 : 0.24, 0.12, w > l ? 0.24 : 1.24, 'oak')
          v.lamp(px + (w > l ? 0 : s * 0.5), 1.8, pz + (w > l ? s * 0.5 : 0), 0xffa851, 1.1, 5)
        }
      }
    }
  }
  if (snow && kind !== 'post' && mat !== 'snowturf' && !(kind === 'wall' && w > 4 && l > 3.5))
    v.trim(x, top + 0.05, z, w + 0.06, 0.14, l + 0.06, 'snow')
  if (
    kind === 'low' &&
    h >= 1 &&
    !covered &&
    !snow &&
    ['ashlar', 'mossbrick', 'sandstone', 'cobble', 'concrete'].includes(mat) &&
    w < 9 &&
    l < 9
  )
    v.trim(x, top - 0.04, z, w + 0.12, 0.12, l + 0.12, mat === 'concrete' ? 'yellowsheet' : mat)
  if (mat === 'mossbrick' || mat === 'mosscobble')
    for (let i = 0; i < (w + l) * 0.9; i++) {
      const s = rng() < 0.5 ? -1 : 1,
        side = rng() < w / (w + l)
      v.plant(
        side ? x + (rng() - 0.5) * w : x + s * (w / 2 + 0.05),
        0,
        side ? z + s * (l / 2 + 0.05) : z + (rng() - 0.5) * l,
        0.3 + rng() * 0.3,
        'fern',
        rng() * 3,
      )
    }
  if (kind === 'post' && !covered && h >= 4) {
    if (snowy(f.theme)) spruce(v, x, z, 8 + Math.floor(rng() * 4), true)
    else if (f.theme === 'market') palm(v, x, z, 5.5, rng)
    else if (f.theme === 'palace') tree(v, x, z, 5, 'blossom', rng)
    else if (f.theme === 'depot') {
      v.trim(x, 4.2, z, 1.2, 0.3, 1.2, 'yellowsheet').trim(x, 4.6, z, 0.5, 0.5, 0.5, 'glow')
      v.lamp(x, 4, z, 0xdff4ff, 2, 8)
    }
  }
}

// --- ground ---------------------------------------------------------------
function ground(v: Voxels, f: Field, rng: Rng) {
  const X = f.width / 2,
    Z = f.length / 2,
    seeds = Array.from({ length: 6 }, () => rng() * 40)
  const wave = (x: number, z: number, k = 0) =>
    Math.sin(x * 0.42 + seeds[k]) * Math.cos(z * 0.37 + seeds[k + 1]) +
    0.5 * Math.sin(x * 1.1 - z * 0.8 + seeds[k + 2])
  const outer = snowy(f.theme)
    ? 'snowturf'
    : f.theme === 'market'
      ? 'sand'
      : f.theme === 'depot'
        ? 'gravel'
        : 'turf'
  v.fill(v.ox, -1, v.oz, -v.ox, 0, -v.oz, outer)
  const grassy = new Set<string>()
  for (let z = -Z; z < Z; z++)
    for (let x = -X; x < X; x++) {
      const cx = x + 0.5,
        cz = z + 0.5,
        n = wave(cx, cz),
        edge = Math.min(X - Math.abs(cx), Z - Math.abs(cz)),
        lane = Math.abs(cx + Math.sin(cz * 0.2) * 1.4)
      let m = f.floor
      switch (f.theme) {
        case 'bamboo':
          m =
            edge < 1.4 + n * 1.1 || (Math.abs(cx) > 8 && n > 1.05)
              ? 'turf'
              : lane < 1.6
                ? 'cobble'
                : n < -0.95
                  ? 'mosscobble'
                  : 'paver'
          break
        case 'brick':
          m =
            Math.abs(cx) < 1 || Math.abs(cz) < 1
              ? 'carpet'
              : edge < 2
                ? 'darkbrick'
                : Math.abs(cx) > 11
                  ? 'marble'
                  : 'birch'
          break
        case 'snow':
          m =
            lane < 2 || Math.abs(cz + Math.sin(cx * 0.3)) < 1.6
              ? n > 0.75
                ? 'snowturf'
                : 'road'
              : n < -1.1
                ? 'gravel'
                : 'snowturf'
          break
        case 'range':
          m = cz > 10 ? 'oak' : Math.abs(((cx + 17.5) % 5) - 2.5) < 1.6 && n < 0.9 ? 'sand' : 'turf'
          break
        case 'depot':
          m = Math.abs(cx) < 4 ? 'slate' : n < -1 ? 'gravel' : 'concrete'
          break
        case 'palace':
          m = Math.abs(cx) < 3 ? 'paver' : edge < 2.4 + n || n > 1.12 ? 'turf' : 'marble'
          break
        case 'village':
          m = lane < 2.4 || Math.abs(cz - 10) < 1.4 || Math.abs(cz + 10) < 1.4 ? 'gravel' : 'snowturf'
          break
        case 'market':
          m = lane < 3 ? 'paver' : edge < 3 + n || n > 1.1 ? 'sand' : 'sandstone'
          break
      }
      if (m !== outer) v.fill(x, -0.5, z, x + 1, 0, z + 1, m)
      if (m === 'turf') grassy.add(x + ',' + z)
    }
  if (f.theme === 'depot')
    for (const s of [-1, 1])
      for (let z = -Z + 1; z < Z; z += 3) v.trim(s * 3.9, 0.004, z, 0.14, 0.012, 1.8, 'yellowsheet')
  return grassy
}
function sprout(v: Voxels, f: Field, grassy: Set<string>, rng: Rng) {
  for (const key of grassy) {
    if (rng() > (f.length > 60 ? 0.5 : 0.75)) continue
    const [x, z] = key.split(',').map(Number)
    const px = x + rng(),
      pz = z + rng()
    if (v.has(px, 0.2, pz)) continue
    const r = rng()
    v.plant(px, 0, pz, 0.36 + rng() * 0.3, r < 0.12 ? 'bloom' : r < 0.3 ? 'fern' : 'tuft', rng() * 3)
  }
}

// --- beyond the walls -----------------------------------------------------
function boundary(v: Voxels, f: Field, rng: Rng, power: number) {
  const X = f.width / 2,
    Z = f.length / 2
  const style: Record<Theme, [wall: string, cap: string, post: string, h: number, gap: number]> = {
    bamboo: ['plaster', 'roof', 'post', 3.5, 5.5],
    brick: ['brick', 'ashlar', 'darkbrick', 5, 5],
    snow: ['cobble', 'snow', 'log', 2.5, 6],
    range: ['mossbrick', 'mossbrick', 'log', 3, 6],
    depot: ['concrete', 'steel', 'steel', 3.5, 6.4],
    palace: ['lacquer', 'gilt', 'post', 5, 8],
    village: ['spruce', 'snow', 'log', 3, 6.4],
    market: ['sandstone', 'oak', 'log', 3.5, 8],
  }
  const [wall, cap, post, h, gap] = style[f.theme]
  for (const s of [-1, 1]) {
    v.fill(-X - 1, 0, s > 0 ? Z : -Z - 1, X + 1, h, s > 0 ? Z + 1 : -Z, wall)
    v.fill(s > 0 ? X : -X - 1, 0, -Z, s > 0 ? X + 1 : -X, h, Z, wall)
    const wide = cap === 'roof' || cap === 'gilt' ? 1.9 : 1.2
    v.trim(0, h + 0.12, s * (Z + 0.5), f.width + 2.2, 0.24, wide, cap)
    v.trim(s * (X + 0.5), h + 0.12, 0, wide, 0.24, f.length + 1, cap)
    if (wide > 1.5) {
      v.trim(0, h + 0.38, s * (Z + 0.5), f.width + 1.8, 0.3, 1.1, cap)
      v.trim(s * (X + 0.5), h + 0.38, 0, 1.1, 0.3, f.length, cap)
    }
    for (let t = -X + gap / 2; t <= X; t += gap) {
      v.trim(t, h / 2, s * (Z - 0.02), 0.5, h, 0.24, post)
      if (rng() < 0.6) lantern(v, t, 2.35, s * (Z - 0.42), power, 0.3)
    }
    for (let t = -Z + gap / 2; t <= Z; t += gap) {
      v.trim(s * (X - 0.02), h / 2, t, 0.24, h, 0.5, post)
      if (rng() < 0.6) lantern(v, s * (X - 0.42), 2.35, t, power, 0.3)
    }
  }
}
function backdrop(v: Voxels, f: Field, rng: Rng) {
  const X = f.width / 2 + 1.5,
    Z = f.length / 2 + 1.5,
    out = Math.min(-v.ox - X, -v.oz - Z)
  const ring = (n: number, put: (x: number, z: number) => void) => {
    for (let i = 0; i < n; i++) {
      const t = rng() * 2 - 1,
        d = 1 + rng() * (out - 2),
        s = i % 2 ? 1 : -1
      const [x, z] = i % 4 < 2 ? [s * (X + d), t * (Z + out - 2)] : [t * (X + out - 2), s * (Z + d)]
      put(Math.round(x * 2) / 2, Math.round(z * 2) / 2)
    }
  }
  const snow = snowy(f.theme)
  if (f.theme === 'bamboo' || f.theme === 'range') ring(190, (x, z) => bamboo(v, x, z, 7 + rng() * 5, rng))
  else if (snow) ring(44, (x, z) => spruce(v, x, z, 7 + Math.floor(rng() * 5), true))
  else if (f.theme === 'palace')
    ring(26, (x, z) => tree(v, x, z, 5 + rng() * 2, rng() < 0.6 ? 'blossom' : 'leaves', rng))
  else if (f.theme === 'brick') ring(26, (x, z) => tree(v, x, z, 6 + rng() * 2, 'autumn', rng))
  else if (f.theme === 'market') ring(24, (x, z) => palm(v, x, z, 6 + rng() * 2, rng))
  else
    ring(16, (x, z) => {
      const m = ['redsheet', 'bluesheet', 'yellowsheet', 'greensheet'][Math.floor(rng() * 4)]
      const h = rng() < 0.5 ? 3 : 6
      v.fill(x - 1.5, 0, z - 3, x + 1.5, h, z + 3, m)
    })
  // A second ring of houses, so there is always a skyline behind the wall.
  const wall = {
    bamboo: 'plaster',
    brick: 'brick',
    snow: 'spruce',
    range: 'plaster',
    depot: 'concrete',
    palace: 'lacquer',
    village: 'spruce',
    market: 'plaster',
  }[f.theme]
  const roof = {
    bamboo: 'roof',
    brick: 'darkbrick',
    snow: 'spruce',
    range: 'roof',
    depot: 'steel',
    palace: 'gilt',
    village: 'spruce',
    market: 'redroof',
  }[f.theme]
  const reach = Math.hypot(X, Z) + 6
  for (let i = 0; i < 18; i++) {
    const a = ((i + rng() * 0.5) * TAU) / 18,
      d = reach + rng() * 13,
      x = Math.sin(a) * d,
      z = Math.cos(a) * d
    const w = 7 + Math.floor(rng() * 6),
      l = 6 + Math.floor(rng() * 5),
      h = (f.theme === 'brick' || f.theme === 'depot' ? 8 : 4) + Math.floor(rng() * 6)
    v.trim(x, h / 2 - 1, z, w, h + 2, l, wall)
    for (let k = 0; k < 4; k++)
      v.trim(
        x,
        h + k * 0.6 + 0.3,
        z,
        w + 1.4 - k * 2,
        0.62,
        l + 1.4 - k * 1.5,
        k % 4 === 3 || !snow ? roof : 'snow',
      )
    for (let y = 1.6; y < h - 0.6; y += 2.2)
      for (let k = 0; k < Math.floor(w / 2); k++) {
        const t = (k + 0.5) * 2 - w / 2,
          s = z > 0 ? -1 : 1,
          q = x > 0 ? -1 : 1,
          m = rng() < 0.55 ? 'lit' : 'pane'
        v.trim(x + t, y, z + (s * l) / 2, 1.1, 1.2, 0.12, m, true)
        if (Math.abs(t) < l / 2) v.trim(x + (q * w) / 2, y, z + t, 0.12, 1.2, 1.1, m, true)
      }
  }
  // Stepped hills close the horizon.
  const a = rng() * 9,
    peak = f.theme === 'market' || f.theme === 'depot' ? 8 : f.theme === 'brick' ? 13 : 25
  const top = (x: number, z: number) => {
    const d = Math.max(0, Math.hypot(x, z) - reach + 4) / 50
    const n =
      0.5 +
      0.27 * Math.sin(x * 0.055 + a) * Math.cos(z * 0.061 - a) +
      0.23 * Math.sin(x * 0.13 + z * 0.11 + a * 2)
    return Math.round(Math.pow(d, 1.25) * n * peak)
  }
  v.hills(
    top,
    2,
    98,
    [-v.ox - 0.01, -v.oz - 0.01],
    snow ? 'snowturf' : f.theme === 'market' ? 'sand' : 'turf',
  )
  for (let i = 0; i < 230; i++) {
    const g = rng() * TAU,
      d = reach + 6 + rng() * 48,
      x = Math.sin(g) * d,
      z = Math.cos(g) * d
    if (Math.abs(x) < -v.ox + 2 && Math.abs(z) < -v.oz + 2) continue
    const y = top(Math.floor(x / 2) * 2 + 1, Math.floor(z / 2) * 2 + 1),
      h = 4 + rng() * 4
    if (snow || f.theme === 'depot') {
      for (let k = 0; k < 4; k++) {
        const w = h * (0.62 - k * 0.14)
        v.trim(x, y + 1.3 + k * h * 0.22, z, w, h * 0.23, w, 'needles')
        if (snow) v.trim(x, y + 1.3 + k * h * 0.22 + h * 0.13, z, w * 0.9, 0.2, w * 0.9, 'snow')
      }
    } else if (f.theme !== 'market') {
      const m = f.theme === 'brick' ? 'autumn' : f.theme === 'palace' && i % 3 === 0 ? 'blossom' : 'leaves'
      v.trim(x, y + h * 0.3, z, 0.6, h * 0.6, 0.6, 'bark')
      v.trim(x, y + h * 0.72, z, h * 0.72, h * 0.4, h * 0.72, m).trim(
        x + 0.4,
        y + h,
        z,
        h * 0.46,
        h * 0.34,
        h * 0.46,
        m,
      )
    }
  }
}

function particles(root: T.Group, theme: Theme, lobby: boolean) {
  const kind = lobby
    ? 'dust'
    : snowy(theme)
      ? 'snow'
      : theme === 'palace' || theme === 'brick' || theme === 'bamboo'
        ? 'petal'
        : 'dust'
  const count = kind === 'snow' ? 700 : kind === 'petal' ? 150 : 110,
    rng = random(832)
  const at = new Float32Array(count * 3),
    seed = new Float32Array(count)
  const span = lobby ? 9 : 38,
    tall = lobby ? 4 : 13
  for (let i = 0; i < count; i++) {
    at.set([rng() * span, rng() * tall, rng() * span], i * 3)
    seed[i] = rng()
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(at, 3))
  g.setAttribute('seed', new T.BufferAttribute(seed, 1))
  const color =
    kind === 'snow'
      ? 0xdfeaff
      : kind === 'dust'
        ? 0xffe6bd
        : theme === 'palace'
          ? 0xffa9c4
          : theme === 'brick'
            ? 0xe0702c
            : 0x9fc25a
  // The box of flakes wraps around the camera, so a small count fills the map.
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      now: light.time,
      tint: { value: new T.Color(color) },
      span: { value: new T.Vector3(span, tall, span) },
      fall: { value: kind === 'snow' ? 1.1 : kind === 'petal' ? 0.45 : 0.04 },
      size: { value: kind === 'dust' ? 9 : kind === 'snow' ? 34 : 46 },
      strength: { value: kind === 'dust' ? 0.42 : 0.86 },
    },
    vertexShader: `attribute float seed;uniform vec3 span;uniform float now,fall,size;varying float a;varying float s;
      void main(){
        vec3 p=position+vec3(sin(now*.6+seed*40.)*.7+now*.25,-now*fall*(.7+seed*.6),cos(now*.5+seed*27.)*.7);
        p=mod(p-cameraPosition,span)-span*.5; p.y+=span.y*.18;
        vec4 v=viewMatrix*vec4(p+cameraPosition,1.);
        gl_Position=projectionMatrix*v; gl_PointSize=max(1.5,size*(.5+seed*.6)/-v.z);
        a=smoothstep(.4,1.4,-v.z)*(1.-smoothstep(span.x*.3,span.x*.5,-v.z)); s=seed;
      }`,
    fragmentShader: `uniform vec3 tint;uniform float strength;varying float a;varying float s;
      void main(){gl_FragColor=vec4(tint*(.8+.5*s),a*strength);}`,
  })
  const p = new T.Points(g, m)
  p.frustumCulled = false
  p.renderOrder = 8
  root.add(p)
}

function sunlight(root: T.Group, w: Weather, extent: number, size: number) {
  const sun = new T.DirectionalLight(w.sunColor, w.sunPower)
  sun.position.copy(w.sun).multiplyScalar(70)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: 1,
    far: 150,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(size, size)
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.0002
  root.add(sun, sun.target)
  return sun
}

export interface Scenery {
  root: T.Group
  sun: T.DirectionalLight
  weather: Weather
  glass: Map<number, T.Object3D>
  reflection: { visible: boolean; dispose(): void } | null
  sample(x: number, y: number, z: number): [number, number, number, number]
  activate(): void
  dispose(): void
  update(t: number): void
}
export function scenery(parent: T.Scene, f: Field, lobby = false): Scenery {
  const root = group(parent)
  parent.background = null
  parent.fog = null
  const update = (t: number) => {
    light.time.value = t
  }
  if (lobby) {
    const s = station(root)
    particles(root, f.theme, true)
    return { root, ...s, glass: new Map(), update }
  }
  const w: Weather = weathers[f.weather]
  applyWeather(w)
  const rng = random(f.name.length * 977 + f.width * 31 + f.theme.length)
  const large = f.length > 60,
    margin = large ? 8 : 11
  const v = new Voxels(
    -f.width / 2 - margin,
    -1,
    -f.length / 2 - margin,
    f.width + margin * 2,
    15,
    f.length + margin * 2,
  )
  const power = w.night ? 5 : f.weather === 'dusk' ? 2.7 : 1.5
  const grassy = ground(v, f, rng)
  const roofs = f.blocks.filter((b) => b.kind === 'roof')
  const covered = (b: Block) =>
    roofs.some((r) => r !== b && Math.abs(r.x - b.x) < r.w / 2 && Math.abs(r.z - b.z) < r.l / 2 && r.y > b.y)
  const glass = new Map<number, T.Object3D>()
  f.blocks.forEach((b, i) => {
    if (b.kind !== 'glass') return dress(v, f, b, rng, covered(b))
    const g = group(root),
      pane = new Blocks()
    pane.box(b.x, b.y, b.z, b.w - 0.08, b.h - 0.08, 0.05, 0x9fd6e8)
    pane.mesh(g, paneMat, false)
    glass.set(i, g)
    for (const s of [-1, 1]) {
      v.trim(b.x + s * (b.w / 2 - 0.03), b.y, b.z, 0.07, b.h, 0.12, 'steel')
      v.trim(b.x, b.y + s * (b.h / 2 - 0.03), b.z, b.w, 0.07, 0.12, 'steel')
    }
  })
  for (const r of roofs) {
    if (r.h > 0.6) {
      lantern(v, r.x - 1, r.y - 0.85, r.z, power, 0.4)
      lantern(v, r.x + 1, r.y - 0.85, r.z, power, 0.4)
      continue
    }
    const n = Math.max(1, Math.round(Math.max(r.w, r.l) / 6)),
      low = r.y - r.h / 2,
      deep = Math.min(r.w, r.l),
      rows = deep > 12 ? [-0.36, 0, 0.36] : [0]
    for (let i = 0; i < n; i++)
      for (const q of rows) {
        const t = ((i + 0.5) / n - 0.5) * Math.max(r.w, r.l)
        lantern(
          v,
          r.w >= r.l ? r.x + t : r.x + q * deep,
          low - 0.75,
          r.w >= r.l ? r.z + q * deep : r.z + t,
          Math.max(3, power * 1.2),
        )
      }
  }
  // Lanterns stand on cover, never in a lane, so nothing drawn is a phantom.
  f.blocks.forEach((b, i) => {
    const top = b.y + b.h / 2
    if ((b.kind !== 'wall' && b.kind !== 'low') || top < 1 || top > 3.6 || covered(b) || i % 4 > 1) return
    if (b.w > 4 && b.l > 3.5) return
    const s = b.x + b.z > 0 ? 1 : -1,
      x = b.w >= b.l ? b.x + s * (b.w / 2 - 0.3) : b.x,
      z = b.w >= b.l ? b.z : b.z + s * (b.l / 2 - 0.3)
    v.trim(x, top + 0.2, z, 0.2, 0.2, 0.2, 'steel')
      .trim(x, top + 0.44, z, 0.36, 0.34, 0.36, 'lantern')
      .trim(x, top + 0.65, z, 0.44, 0.09, 0.44, 'steel')
    v.lamp(x, top + 0.8, z, 0xffb45e, power, 8.5)
  })
  sprout(v, f, grassy, rng)
  boundary(v, f, rng, power)
  backdrop(v, f, rng)
  const built = v.finish(root, {
    sun: w.sun,
    sunColor: new T.Color(w.sunColor).multiplyScalar(w.sunPower / Math.PI),
    sky: light.sky.value,
    ground: light.floor.value,
  })
  built.activate()
  dome(root, w)
  const sun = sunlight(root, w, Math.hypot(f.width, f.length) / 2 + 3, 2048)
  particles(root, f.theme, false)
  return {
    root,
    sun,
    weather: w,
    glass,
    reflection: null,
    sample: built.sample,
    activate() {
      applyWeather(w)
      built.activate()
    },
    dispose() {
      built.dispose()
      sun.shadow.dispose()
    },
    update,
  }
}

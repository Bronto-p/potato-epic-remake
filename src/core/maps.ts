import { clamp, rayBox, type Point } from './math'

export type Theme = 'bamboo' | 'brick' | 'snow' | 'range' | 'depot' | 'palace' | 'village' | 'market'
export type BlockType = 'crate' | 'wall' | 'glass' | 'low' | 'step' | 'roof' | 'post'
export interface Block extends Point {
  w: number
  h: number
  l: number
  kind: BlockType
  // Which painted material the renderer puts on it. Rules never read this.
  mat: string
}
export interface Field {
  name: string
  title: string
  theme: Theme
  weather: 'day' | 'dusk' | 'night'
  width: number
  length: number
  floor: string
  blocks: Block[]
  spawns: Point[]
  flags: Point[]
  sites?: [Point, Point]
}
export const point = (x: number, z: number, y = 0): Point => ({ x, y, z })
export const radius = 0.36
export const height = 1.87
export const viewHeight = 1.57
export const zoneRadius = 4.2
export const zoneInterval = 40
// Half-metre stairs are walked, not jumped.
export const stride = 0.55
export function flagColor(occupier: number, team: number) {
  if (occupier === -2) return 0xf78818
  if (occupier === -1) return 0xffc235
  return occupier === team ? 0x408dff : 0xff4830
}

type Span = [number, number]
interface Gap {
  side: 'n' | 's' | 'e' | 'w'
  at: number
  w: number
  sill?: number
}
// Every coordinate is a corner on the half-metre lattice the renderer uses,
// so what stops a bullet and what is drawn can never drift apart.
class Plan {
  blocks: Block[] = []
  constructor(private mirrored = true) {}
  box(kind: BlockType, mat: string, [x0, x1]: Span, [z0, z1]: Span, h: number, y = 0) {
    const w = x1 - x0,
      l = z1 - z0
    const b: Block = { kind, mat, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: y + h / 2, w, h, l }
    this.blocks.push(b)
    if (this.mirrored) this.blocks.push({ ...b, x: -b.x, z: -b.z })
    return this
  }
  // A house has thin walls, real doorways, open windows and a roof you can shelter under.
  house([x0, x1]: Span, [z0, z1]: Span, h: number, wall: string, base: string, roof: string, gaps: Gap[]) {
    const t = 0.5
    for (const side of ['n', 's', 'e', 'w'] as const) {
      const along = side === 'n' || side === 's'
      // North and south runs own the corners.
      const from = along ? x0 : z0 + t,
        to = along ? x1 : z1 - t
      const depth: Span =
        side === 'n' ? [z0, z0 + t] : side === 's' ? [z1 - t, z1] : side === 'w' ? [x0, x0 + t] : [x1 - t, x1]
      const put = (a: number, b: number, tall: number, y = 0, m = wall) => {
        if (b - a < 0.4) return
        if (along) this.box('wall', m, [a, b], depth, tall, y)
        else this.box('wall', m, depth, [a, b], tall, y)
      }
      let cursor = from
      const cut = gaps.filter((g) => g.side === side).sort((a, b) => a.at - b.at)
      for (const g of cut) {
        const a = g.at - g.w / 2,
          b = g.at + g.w / 2
        put(cursor, a, 1, 0, base)
        put(cursor, a, h - 1, 1)
        if (g.sill) put(a, b, g.sill, 0, base)
        put(a, b, h - 2.5, 2.5)
        cursor = b
      }
      put(cursor, to, 1, 0, base)
      put(cursor, to, h - 1, 1)
    }
    this.box('roof', roof, [x0, x1], [z0, z1], 0.5, h)
    return this
  }
}
function battle(o: Omit<Field, 'spawns' | 'flags' | 'blocks'> & { flags?: Point[] }, plan: Plan): Field {
  const spawns: Point[] = []
  for (const side of [1, -1])
    for (const x of [-2, 2, -7, 7, 0])
      spawns.push(point(x * side, side * (o.length * 0.5 - 4 + (x === 0 ? 2 : 0))))
  return { flags: [point(0, 0), point(-9.5, 0.5), point(9.5, -0.5)], ...o, spawns, blocks: plan.blocks }
}

// A walled inn among bamboo. The gate splits the opening, the terrace looks
// over the court and the covered gallery is the quiet way round.
function inn() {
  const p = new Plan()
  p.box('wall', 'plaster', [-10, -1.5], [16.5, 17.5], 4).box('wall', 'plaster', [1.5, 10], [16.5, 17.5], 4)
  p.box('roof', 'lacquer', [-1.5, 1.5], [16.5, 17.5], 1, 3)
  p.box('post', 'post', [-2, -1.5], [16, 16.5], 4).box('post', 'post', [1.5, 2], [16, 16.5], 4)
  p.box('wall', 'mossbrick', [-3, 3], [11.5, 12.5], 3)
  // Terrace with stairs on three sides.
  p.box('low', 'ashlar', [13, 21], [4.5, 12], 1)
  p.box('step', 'paver', [12, 13], [6, 10.5], 0.5)
  p.box('step', 'paver', [15, 19], [3.5, 4.5], 0.5)
  p.box('step', 'paver', [15, 19], [12, 13], 0.5)
  p.box('low', 'mossbrick', [15.5, 19], [7.5, 8.5], 1, 1)
  for (const x of [13.5, 20])
    for (const z of [5, 11]) p.box('post', 'post', [x, x + 0.5], [z, z + 0.5], 3.5, 1)
  p.box('roof', 'roof', [12.5, 21.5], [4, 12.5], 0.5, 4.5)
  // Inn building and gallery.
  p.box('wall', 'plaster', [-22, -17.5], [3, 14], 4.5)
  for (const z of [4, 8, 12]) p.box('post', 'post', [-15, -14.5], [z, z + 0.5], 3.5)
  p.box('roof', 'roof', [-17.5, -14], [3, 14], 0.5, 3.5)
  p.box('crate', 'crate', [-17.5, -16.5], [9.5, 10.5], 1)
  // Court cover.
  p.box('wall', 'mossbrick', [1, 6], [4.5, 5.5], 2)
  p.box('crate', 'crate', [-6, -4], [7.5, 9.5], 2)
  p.box('crate', 'crate', [-7, -6], [8.5, 9.5], 1)
  p.box('low', 'mossbrick', [-12.5, -8.5], [8, 9], 1)
  p.box('wall', 'plaster', [7, 8], [8, 13], 3)
  p.box('crate', 'straw', [9, 10.5], [9.5, 11], 1).box('crate', 'straw', [9, 10], [11, 12], 1)
  p.box('low', 'mossbrick', [-13, -11], [18.5, 20.5], 1)
  p.box('low', 'mossbrick', [13, 16], [17.5, 18.5], 1)
  p.box('crate', 'crate', [-20.5, -18.5], [16, 18], 1.5)
  p.box('post', 'ashlar', [-4.5, -4], [3.5, 4], 1.5)
  return battle(
    {
      name: '青竹客栈',
      title: '晴昼 · 竹林庭院',
      theme: 'bamboo',
      weather: 'day',
      width: 44,
      length: 52,
      floor: 'paver',
      sites: [point(-9, -4.5), point(9, -4.5)],
    },
    p,
  )
}
// Compact masonry court. Glass parapets give sight without safety.
function yard() {
  const p = new Plan()
  p.box('wall', 'brick', [-8.5, 8.5], [15, 16], 3)
  p.box('low', 'ashlar', [-8.5, 8.5], [14.5, 15], 1)
  p.box('low', 'ashlar', [-4, 4], [5.5, 6.5], 1)
  for (let x = -4; x < 4; x += 2) p.box('glass', 'pane', [x, x + 2], [5.9, 6.1], 1.5, 1)
  // Brick podium with a walkable ramp of slabs.
  p.box('low', 'brick', [-19, -14], [5, 11], 1.5)
  p.box('step', 'ashlar', [-14, -13], [5.5, 10.5], 1)
  p.box('step', 'ashlar', [-13, -12], [5.5, 10.5], 0.5)
  p.box('low', 'ashlar', [-19, -17], [5, 5.5], 1, 1.5).box('low', 'ashlar', [-16, -14], [5, 5.5], 1, 1.5)
  p.box('wall', 'brick', [5.5, 6.5], [7.5, 12.5], 3)
  p.box('wall', 'brick', [6.5, 9], [11.5, 12.5], 3)
  p.box('crate', 'crate', [-3, -1], [9, 11], 2).box('crate', 'crate', [-1, 0], [9, 10], 1)
  p.box('crate', 'spruce', [-9.5, -8.5], [9.5, 12.5], 1.5)
  p.box('low', 'ashlar', [10.5, 14.5], [7, 8], 1)
  p.box('wall', 'brick', [14.5, 16.5], [3, 5], 4)
  p.box('crate', 'crate', [17, 19], [12, 14], 2).box('crate', 'crate', [16, 17], [13, 14], 1)
  p.box('low', 'ashlar', [-14, -11], [16.5, 17.5], 1)
  p.box('low', 'ashlar', [11, 14], [17, 18], 1)
  p.box('post', 'darkbrick', [-5.5, -4.5], [2.5, 3.5], 3)
  return battle(
    {
      name: '红砖角斗场',
      title: '黄昏 · 露天砖场',
      theme: 'brick',
      weather: 'dusk',
      width: 40,
      length: 48,
      floor: 'birch',
      sites: [point(-9, -4.5), point(8, -4.5)],
    },
    p,
  )
}
// Snowbound street. Lit interiors are warm, readable landmarks at night.
function hamlet() {
  const p = new Plan()
  p.box('wall', 'spruce', [-9.5, -1.5], [13, 18], 3.5).box('wall', 'cobble', [1.5, 9.5], [13, 18], 3.5)
  p.box('wall', 'mosscobble', [-3.5, 3.5], [7.5, 8.5], 2.5)
  p.house([12, 20], [3, 11], 3.5, 'spruce', 'cobble', 'spruce', [
    { side: 'w', at: 7, w: 2 },
    { side: 's', at: 16, w: 2 },
    { side: 'n', at: 14.5, w: 1.5, sill: 1 },
    { side: 'n', at: 17.5, w: 1.5, sill: 1 },
    { side: 'e', at: 7, w: 2, sill: 1 },
  ])
  p.box('low', 'oak', [15, 17], [6.5, 7.5], 1)
  p.box('crate', 'shelf', [18.5, 19.5], [4, 6], 1.5)
  // Stepped snow bank and pines.
  p.box('step', 'snowturf', [-20.5, -13.5], [3, 10], 0.5)
  p.box('low', 'snowturf', [-20.5, -15.5], [4.5, 8.5], 1)
  for (const [x, z] of [
    [-18, 6],
    [-13, 13],
    [-17, 16],
    [12, 15],
    [17, 18],
  ])
    p.box('post', 'log', [x, x + 1], [z, z + 1], 4)
  p.box('low', 'log', [-12, -9], [7, 8], 1)
  p.box('crate', 'crate', [5, 7], [8.5, 10.5], 2).box('crate', 'crate', [7, 8], [9.5, 10.5], 1)
  p.box('low', 'cobble', [2.5, 6], [4, 5], 1)
  p.box('crate', 'straw', [-6.5, -5], [4.5, 6], 1.5)
  p.box('low', 'cobble', [-8, -6], [10, 11], 1)
  return battle(
    {
      name: '雪岭小镇',
      title: '极光夜 · 山村街巷',
      theme: 'snow',
      weather: 'night',
      width: 42,
      length: 50,
      floor: 'snow',
      flags: [point(0, 0), point(-9.5, -0.5), point(9.5, 0.5)],
      sites: [point(-8.5, -4.5), point(8, -3.5)],
    },
    p,
  )
}
function range(): Field {
  const p = new Plan(false)
  for (let i = -2; i <= 2; i++) {
    p.box('low', 'oak', [i * 5 - 2, i * 5 + 2], [12.5, 13.5], 1)
    if (i < 2) p.box('wall', 'darkbrick', [i * 5 + 2, i * 5 + 3], [13.5, 17], 2.5)
  }
  p.box('roof', 'spruce', [-15, 15], [11, 28], 0.5, 5)
  for (const x of [-15, -8, 7, 14]) p.box('post', 'post', [x, x + 1], [11, 12], 5)
  for (let i = 0; i < 5; i++) p.box('crate', 'straw', [-14 + 6 * i, -10 + 6 * i], [-26.5, -24.5], 2)
  for (const [x, z] of [
    [-10, 3],
    [8, 1],
    [-6, -8],
    [5, -14],
  ])
    p.box('low', 'mossbrick', [x, x + 2], [z, z + 1], 0.5)
  return {
    name: '竹林靶场',
    title: '训练 · 室外射击道',
    theme: 'range',
    weather: 'day',
    width: 30,
    length: 56,
    floor: 'grass',
    blocks: p.blocks,
    spawns: [point(0, 17)],
    flags: [point(0, 0), point(-10.5, 1.5), point(10.5, -1.5)],
  }
}

interface Skin {
  name: string
  title: string
  theme: Theme
  weather: Field['weather']
  floor: string
  wall: string
  base: string
  roof: string
  solid: string
  low: string
  step: string
  crate: string
  post: string
}
const quarters: Skin[] = [
  {
    name: '旧仓园区',
    title: '晴昼 · 货运堆场',
    theme: 'depot',
    weather: 'day',
    floor: 'concrete',
    wall: 'brick',
    base: 'concrete',
    roof: 'steel',
    solid: 'bluesheet',
    low: 'concrete',
    step: 'iron',
    crate: 'crate',
    post: 'steel',
  },
  {
    name: '朱墙宫苑',
    title: '黄昏 · 殿宇深巷',
    theme: 'palace',
    weather: 'dusk',
    floor: 'marble',
    wall: 'lacquer',
    base: 'ashlar',
    roof: 'gilt',
    solid: 'redroof',
    low: 'ashlar',
    step: 'paver',
    crate: 'crate',
    post: 'post',
  },
  {
    name: '松岭雪村',
    title: '极光夜 · 林间村落',
    theme: 'village',
    weather: 'night',
    floor: 'snow',
    wall: 'spruce',
    base: 'cobble',
    roof: 'spruce',
    solid: 'cobble',
    low: 'log',
    step: 'snowturf',
    crate: 'crate',
    post: 'log',
  },
  {
    name: '椰湾集市',
    title: '晴昼 · 海边街区',
    theme: 'market',
    weather: 'day',
    floor: 'sandstone',
    wall: 'plaster',
    base: 'sandstone',
    roof: 'oak',
    solid: 'creamtile',
    low: 'sandstone',
    step: 'sandstone',
    crate: 'shelf',
    post: 'log',
  },
]
// Four quarters share street widths, so every one is readable, but swap their
// buildings between plots. No two have the same skyline or the same shortcut.
function quarter(n: number): Field {
  const s = quarters[n],
    p = new Plan(),
    f = n % 2 ? -1 : 1
  const X = (a: number, b: number): Span => (f > 0 ? [a, b] : [-b, -a])
  const E = f > 0 ? 'e' : 'w',
    W = f > 0 ? 'w' : 'e'
  const home = (x: Span, z: Span, h: number, gaps: Gap[]) => p.house(x, z, h, s.wall, s.base, s.roof, gaps)
  home(X(7, 16), [13, 22], 4, [
    { side: W, at: 17, w: 2 },
    { side: 's', at: 11.5 * f, w: 2 },
    { side: 'n', at: 11.5 * f, w: 3, sill: 1 },
    { side: E, at: 17.5, w: 2, sill: 1 },
  ])
  p.box('crate', s.crate, X(12, 14), [14.5, 15.5], 1.5).box('low', s.low, X(9, 11), [18.5, 19.5], 1)
  if (n < 2) {
    p.box('wall', s.solid, X(-19, -8), [12, 15], 3.5).box(
      'wall',
      n ? s.wall : 'redsheet',
      X(-19, -13),
      [17, 20],
      3.5,
    )
    p.box('crate', s.crate, X(-11, -9), [17, 19], 2)
  } else {
    home(X(-19, -10), [11, 19], 3.5, [
      { side: E, at: 15, w: 2 },
      { side: 'n', at: -14.5 * f, w: 2 },
      { side: 's', at: -14.5 * f, w: 2, sill: 1 },
    ])
    p.box('low', s.low, X(-16, -14), [14.5, 15.5], 1)
  }
  // Raised yard with walkable steps and a covered corner.
  p.box('low', s.base, X(20, 30), [13, 23], 1)
  p.box('step', s.step, X(19, 20), [15, 21], 0.5).box('step', s.step, X(22, 28), [12, 13], 0.5)
  p.box('low', s.low, X(23, 27), [17, 18], 1, 1)
  for (const x of [21, 28.5]) p.box('post', s.post, X(x, x + 0.5), [21.5, 22], 3, 1)
  p.box('roof', s.roof, X(20, 30), [18.5, 23], 0.5, 4)
  // Middle belt.
  p.box('wall', s.wall, X(9, 10), [1, 8], 3).box('wall', s.wall, X(10, 15), [7, 8], 3)
  p.box('crate', s.crate, X(12, 14), [2, 4], 2).box('crate', s.crate, X(14, 15), [3, 4], 1)
  p.box('low', s.low, X(-12, -8), [3.5, 4.5], 1)
  p.box('wall', n === 0 ? 'yellowsheet' : s.solid, X(-22, -19), [2, 9], n === 2 ? 2.5 : 3.5)
  p.box('low', s.low, X(-28, -25), [14, 15], 1).box('crate', s.crate, X(-29, -27), [22, 24], 2)
  p.box('low', s.low, X(-5, -2), [26, 27], 1).box('low', s.low, X(4, 7), [28, 29], 1)
  p.box('crate', s.crate, X(-12, -10), [26, 28], 2).box('crate', s.crate, X(14, 16), [27, 29], 2)
  p.box('wall', s.wall, X(-22, -17), [28, 29], 2.5).box('wall', s.wall, X(20, 25), [29, 30], 2.5)
  p.box('low', s.low, X(-4.5, -3), [13, 14], 1).box('low', s.low, X(3, 5), [3, 4], 1)
  for (const [x, z] of [
    [-6, 21],
    [18, 9],
    [-25, 26],
    [6, 25],
  ])
    p.box('post', n === 0 ? 'steel' : s.post, X(x, x + 1), [z, z + 1], 4)
  return {
    name: s.name,
    title: s.title,
    theme: s.theme,
    weather: s.weather,
    floor: s.floor,
    width: 64,
    length: 76,
    spawns: [point(0, 32), point(-3, 32), point(3, 32)],
    flags: [point(0, -32), point(27, 9), point(-27, -9)],
    blocks: p.blocks,
  }
}

export const fields = [inn(), yard(), hamlet(), range(), ...[0, 1, 2, 3].map(quarter)]
// Overhead slabs hide a plan view. Leave them out of maps drawn from above.
export const planBlocks = (f: Field) => f.blocks.filter((b) => b.y - b.h / 2 < 1.9)
export function obstacle(field: Field, broken: number[], origin: Point, dir: Point, limit = Infinity) {
  let index = -1,
    dist = limit
  for (let i = 0; i < field.blocks.length; i++) {
    const b = field.blocks[i]
    if (b.kind === 'glass' && broken.includes(i)) continue
    const n = rayBox(origin, dir, b.x, b.y, b.z, b.w, b.h, b.l)
    if (n < dist) {
      dist = n
      index = i
    }
  }
  return { dist, index }
}
export function collision(a: Point, b: Block, r = radius) {
  const dx = a.x - clamp(a.x, b.x - b.w / 2, b.x + b.w / 2),
    dz = a.z - clamp(a.z, b.z - b.l / 2, b.z + b.l / 2)
  return dx * dx + dz * dz < r * r
}
export function isSolid(field: Field, broken: number[], pos: Point, tall = height, r = radius) {
  if (Math.abs(pos.x) > field.width / 2 - r || Math.abs(pos.z) > field.length / 2 - r) return true
  return field.blocks.some(
    (b, i) =>
      b.y + b.h / 2 > pos.y + 0.025 &&
      b.y - b.h / 2 < pos.y + tall &&
      collision(pos, b, r) &&
      !(b.kind === 'glass' && broken.includes(i)),
  )
}
// Lowest place to stand at this spot, or -1 when there is none within reach.
export function standing(field: Field, x: number, z: number, r = radius, limit = 2.05) {
  const p = point(x, z)
  if (!isSolid(field, [], p, height, r)) return 0
  const tops = field.blocks
    .filter((b) => b.kind !== 'glass' && b.y + b.h / 2 <= limit && collision(p, b, r))
    .map((b) => b.y + b.h / 2)
    .sort((a, b) => a - b)
  for (const y of tops) if (!isSolid(field, [], { x, y, z }, height, r)) return y
  return -1
}

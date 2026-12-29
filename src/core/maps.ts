import { clamp, rayBox, type Point } from './math'

export type Theme = 'port' | 'mesa' | 'ice' | 'range'
export type BlockType = 'cargo' | 'crate' | 'drum' | 'wall' | 'glass' | 'bunker' | 'step' | 'barrier' | 'silo'
export interface Block extends Point {
  w: number
  h: number
  l: number
  kind: BlockType
  color: number
}
export interface Field {
  name: string
  title: string
  theme: Theme
  width: number
  length: number
  blocks: Block[]
  spawns: Point[]
  flags: Point[]
}
export const point = (x: number, z: number, y = 0): Point => ({ x, y, z })
export function block(
  kind: BlockType,
  x: number,
  z: number,
  w: number,
  h: number,
  l: number,
  color = 0,
  y = 0,
): Block {
  return { kind, x, z, w, h, l, color, y: y + h / 2 }
}
export const radius = 0.36
export const height = 1.87
export const viewHeight = 1.57

function make(theme: Theme, name: string, title: string, width = 38, length = 46): Field {
  const spawns: Point[] = []
  for (const side of [1, -1]) {
    for (const x of [-2, 2, -7, 7, 0])
      spawns.push(point(x * side, side * (length * 0.5 - 4 + (x === 0 ? 2 : 0))))
  }
  return {
    theme,
    name,
    title,
    width,
    length,
    spawns,
    blocks: [],
    flags: [point(0, 0), point(-10, 3), point(10, -3)],
  }
}
function mirror(field: Field, ...blocks: Block[]) {
  field.blocks.push(
    ...blocks,
    ...blocks.map((b) => ({
      ...b,
      x: -b.x,
      z: -b.z,
      color: b.kind === 'cargo' ? (b.color + 1) % 4 : b.color,
    })),
  )
}
function port() {
  const f = make('port', '十七码头', '晴昼 · 货运栈桥')
  f.blocks.push(block('crate', 0, 0, 2.35, 2.22, 2.35))
  mirror(
    f,
    block('cargo', -10, 13, 7.6, 3.1, 3.2, 0),
    block('crate', -4.8, 12.7, 1.9, 1.9, 1.9),
    block('crate', -5.1, 10.8, 1.7, 0.94, 1.7),
    block('barrier', 2, 13.8, 4.8, 1.1, 0.86, 1),
    block('cargo', 11, 9, 3.2, 3, 8, 2),
    block('crate', 13.5, 11, 1.85, 1.8, 1.85),
    block('drum', 13.4, 9.2, 0.94, 1.24, 0.94),
    block('bunker', -15.6, 3.55, 4.1, 3.5, 6.2),
    block('crate', -12.4, 5.45, 1.7, 0.99, 1.7),
    block('cargo', -6.45, 2.65, 3.2, 3.1, 6.5, 1),
    block('crate', -5.2, 6.9, 2, 2, 2),
    block('crate', -7.2, 6.9, 1.85, 1, 1.85),
    block('barrier', -1.8, 6.8, 3.6, 1.04, 0.8),
    block('silo', 15.8, 17.5, 2.6, 4.6, 2.6),
    block('crate', 2.4, 2.2, 1.95, 2, 1.95),
    block('crate', 7.55, 1.7, 1.84, 0.94, 1.84),
    block('drum', 12, 1.5, 1, 1.25, 1, 2),
  )
  return f
}
function mesa() {
  const f = make('mesa', '红沙驿站', '黄昏 · 砂岩采场', 42, 48)
  mirror(
    f,
    block('wall', -4.5, 14, 8, 1, 0.8),
    block('glass', -4.5, 14, 8, 1.65, 0.2, 0, 1),
    block('bunker', 13, 15, 6.6, 4.35, 5.2),
    block('step', 10, 11.5, 3, 0.85, 1.6),
    block('step', 13.1, 11.5, 3, 1.6, 1.6),
    block('silo', -15, 14, 3.5, 6, 3.5),
    block('silo', -15, 10, 3.5, 5, 3.5),
    block('crate', -9, 8, 2.8, 2.5, 2.8),
    block('drum', -6.8, 8, 1, 1.4, 1),
    block('bunker', -14, 0, 5, 3.8, 6),
    block('barrier', -17.5, 2.8, 2, 1.1, 1),
    block('wall', 3.8, 6.45, 6, 2.5, 1.1),
    block('crate', 6.2, 8.1, 2, 1, 2),
    block('wall', 7.3, 4, 1.1, 2.5, 6),
    block('step', 4.9, 3.72, 3.7, 0.83, 3.6),
    block('crate', -2.7, 1.5, 2.15, 2.1, 2.1),
    block('barrier', 10, -3, 3.6, 1, 0.85),
  )
  return f
}
function ice() {
  const f = make('ice', '蓝冰雷达站', '极夜 · 中继阵列', 40, 50)
  f.blocks.push(block('crate', -0.1, -1.96, 2.1, 2.23, 1.96))
  mirror(
    f,
    block('bunker', -10, 14.2, 6.5, 4.4, 5.7),
    block('step', -8, 10.5, 3.4, 1, 1.75),
    block('cargo', 4, 14, 7, 3.15, 3.2, 2),
    block('crate', 8.65, 13.6, 2, 1.75, 2),
    block('barrier', -2.9, 12.2, 3.8, 1.05, 0.8),
    block('drum', -16, 18, 1, 1.3, 1),
    block('wall', 15, 9.6, 6.5, 0.82, 0.7),
    block('glass', 15, 9.6, 6.5, 1.8, 0.2, 0, 0.82),
    block('silo', -5, 3, 3.8, 4.5, 3.8),
    block('silo', -9.2, 3, 3.8, 5.5, 3.8),
    block('crate', -12.2, 2.7, 1.9, 1.8, 1.9),
    block('barrier', -9, 6.7, 4.5, 1, 0.85),
    block('cargo', -16.4, 1, 3.15, 3, 7.2, 0),
    block('crate', 2.2, 5.5, 1.8, 2, 1.8),
    block('crate', 0.32, 5.45, 1.8, 0.92, 1.8),
    block('step', -1.1, 0, 1.7, 0.68, 2),
  )
  return f
}
function range() {
  const f = make('range', '航校靶场', '训练 · 海岸射击区', 30, 56)
  f.spawns = [point(0, 17)]
  for (let i = -2; i <= 2; i++) {
    f.blocks.push(block('barrier', i * 5, 13, 3.9, 0.86, 0.68, 1))
    if (i < 2) f.blocks.push(block('wall', i * 5 + 2.5, 15, 0.25, 2.4, 3.5))
  }
  for (let i = 0; i < 5; i++) f.blocks.push(block('crate', -12 + 6 * i, -25.5, 3.5, 2, 2))
  return f
}
export const fields = [port(), mesa(), ice(), range()]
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

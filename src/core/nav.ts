import { type Point, fwd, flat, wrap } from './math'
import { type Field, obstacle, point, standing, stride } from './maps'
import { eye, type Actor } from './physics'

// Shared navigation grid. A flood from the target also lets several guards pursue the same player.
export class Navigator {
  private readonly width: number
  private readonly length: number
  private readonly free: Uint8Array
  // Standing height per cell, so stairs and terraces are ordinary routes.
  private readonly level: Float32Array
  private readonly queue: Int32Array
  private readonly fields = new Map<number, Int32Array>()
  constructor(public map: Field) {
    this.width = map.width
    this.length = map.length
    this.free = new Uint8Array(this.width * this.length)
    this.queue = new Int32Array(this.free.length)
    this.level = new Float32Array(this.free.length).fill(-1)
    for (let i = 0; i < this.free.length; i++) {
      const p = this.pos(i)
      this.level[i] = standing(map, p.x, p.z, 0.48)
    }
    // A crate top is standable but not a route. Keep what the spawns can walk to.
    let n = 0
    for (const s of map.spawns) {
      const id = this.cell(s)
      if (this.level[id] >= 0 && !this.free[id]) {
        this.free[id] = 1
        this.queue[n++] = id
      }
    }
    for (let i = 0; i < n; i++)
      for (const next of this.around(this.queue[i]))
        if (!this.free[next]) {
          this.free[next] = 1
          this.queue[n++] = next
        }
  }
  private cell(p: Point) {
    return Math.floor(p.z + this.length / 2) * this.width + Math.floor(p.x + this.width / 2)
  }
  private around(id: number) {
    return [id - this.width, id + 1, id + this.width, id - 1].filter(
      (next) =>
        next >= 0 &&
        next < this.level.length &&
        this.level[next] >= 0 &&
        Math.abs((next % this.width) - (id % this.width)) <= 1 &&
        Math.abs(this.level[next] - this.level[id]) <= stride,
    )
  }
  private pos(id: number) {
    return point(
      (id % this.width) + 0.5 - this.width / 2,
      Math.floor(id / this.width) + 0.5 - this.length / 2,
      Math.max(0, this.level[id]),
    )
  }
  private nearest(p: Point, reachable?: (anchor: Point, index: number) => boolean) {
    const origin = this.cell(p)
    if (this.free[origin] && (!reachable || reachable(p, origin))) return origin
    let best = reachable ? -1 : origin,
      dist = reachable ? 4 : Infinity
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const id = origin + i * this.width + j
        if (!this.free[id]) continue
        const d = flat(p, this.pos(id))
        if (d < dist && (!reachable || reachable(p, id))) {
          best = id
          dist = d
        }
      }
    return best
  }
  private flow(goal: number) {
    const prev = this.fields.get(goal)
    if (prev) return prev
    if (this.fields.size >= 18) this.fields.delete(this.fields.keys().next().value!)
    const dest = new Int32Array(this.free.length).fill(-1)
    this.queue[0] = goal
    dest[goal] = goal
    let n = 1
    for (let i = 0; i < n; i++) {
      const id = this.queue[i]
      for (const next of this.around(id)) {
        if (!this.free[next] || dest[next] !== -1) continue
        dest[next] = id
        this.queue[n++] = next
      }
    }
    this.fields.set(goal, dest)
    return dest
  }
  next(from: Point, to: Point) {
    const start = this.nearest(from),
      end = this.nearest(to)
    if (start === end) return to
    const flow = this.flow(end),
      next = flow[start]
    if (!(next >= 0)) return to
    const beyond = flow[next]
    if (beyond >= 0 && beyond - start === 2 * (next - start)) return this.pos(beyond)
    return this.pos(next)
  }
  private walkable(a: Point, b: Point) {
    const n = Math.max(1, Math.ceil(flat(a, b) / 0.1))
    let level = standing(this.map, a.x, a.z)
    for (let i = 0; i <= n; i++) {
      const y = standing(this.map, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)
      // A crate top is standable, but nobody walks up its side.
      if (y < 0 || Math.abs(y - level) > stride) return false
      level = y
    }
    return true
  }
  // The grid cell a position joins, and the corner to turn on the way there
  // when a tight gap beside a crate hides every cell centre.
  private join(p: Point) {
    const reach = (from: Point) =>
      this.nearest(from, (anchor, index) => this.walkable(this.pos(index), anchor))
    const cell = reach(p)
    if (cell >= 0) return { cell, bend: [] as Point[] }
    for (let d = 0.5; d <= 3; d += 0.5)
      for (const [i, j] of [
        [d, 0],
        [-d, 0],
        [0, d],
        [0, -d],
      ]) {
        const q = point(p.x + i, p.z + j)
        if (!this.walkable(p, q)) continue
        const cell = reach(q)
        if (cell >= 0) return { cell, bend: [q] }
      }
  }
  // Unlike a bot steering towards a goal, the overlay must never offer a
  // straight-line fallback across a wall. Only join verified ground segments.
  trail(from: Point, to: Point) {
    const first = this.join(from),
      last = this.join(to)
    if (!first || !last) return []
    const start = first.cell,
      end = last.cell
    const flow = this.flow(end)
    if (flow[start] < 0) return []
    const path = [from, ...first.bend, this.pos(start)]
    for (let i = start; i !== end; i = flow[i]) {
      const next = flow[i]
      if (next === end || next - i !== flow[next] - next) path.push(this.pos(next))
    }
    path.push(...last.bend, to)
    return path
  }
}
export function sight(field: Field, broken: number[], a: Actor, b: Actor) {
  const o = eye(a),
    t = eye(b),
    yaw = Math.atan2(t.x - o.x, o.z - t.z),
    dist = flat(o, t)
  const pitch = Math.atan2(t.y - o.y - 0.23, dist)
  return obstacle(field, broken, o, fwd(yaw, pitch), dist).index === -1
}

// Which way to look on arrival: towards the middle, through the longest opening
// near that line, so that nobody starts with a wall in their face.
export function outlook(field: Field, p: Point) {
  const middle = Math.atan2(-p.x * 0.4, p.z - Math.sign(p.z) * Math.min(Math.abs(p.z), 6))
  const from = { ...p, y: p.y + 1.57 }
  let best = middle,
    most = -Infinity
  for (let i = -8; i <= 8; i++) {
    const yaw = middle + i * 0.13
    const reach = Math.min(
      ...[-0.09, 0, 0.09].map((d) => obstacle(field, [], from, fwd(yaw + d, 0), 24).dist),
    )
    const score = Math.min(24, reach) - Math.abs(i) * 0.9
    if (score > most) {
      most = score
      best = yaw
    }
  }
  return wrap(best)
}

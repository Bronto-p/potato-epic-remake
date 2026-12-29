import { type Point, fwd, flat } from './math'
import { type Field, isSolid, obstacle, point } from './maps'
import { eye, type Actor } from './physics'

// Shared navigation grid. A flood from the target also lets several guards pursue the same player.
export class Navigator {
  private readonly width: number
  private readonly length: number
  private readonly free: Uint8Array
  private readonly queue: Int32Array
  private readonly fields = new Map<number, Int32Array>()
  constructor(public map: Field) {
    this.width = map.width
    this.length = map.length
    this.free = new Uint8Array(this.width * this.length)
    this.queue = new Int32Array(this.free.length)
    for (let i = 0; i < this.free.length; i++) this.free[i] = isSolid(map, [], this.pos(i), 1.8, 0.48) ? 0 : 1
  }
  private pos(id: number) {
    return point(
      (id % this.width) + 0.5 - this.width / 2,
      Math.floor(id / this.width) + 0.5 - this.length / 2,
    )
  }
  private nearest(p: Point) {
    const origin = Math.floor(p.z + this.length / 2) * this.width + Math.floor(p.x + this.width / 2)
    if (this.free[origin]) return origin
    let best = origin,
      dist = Infinity
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const id = origin + i * this.width + j
        if (!this.free[id]) continue
        const d = flat(p, this.pos(id))
        if (d < dist) {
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
      for (const next of [id - this.width, id + 1, id + this.width, id - 1]) {
        if (!this.free[next] || dest[next] !== -1 || Math.abs((next % this.width) - (id % this.width)) > 1)
          continue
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
}
export function sight(field: Field, broken: number[], a: Actor, b: Actor) {
  const o = eye(a),
    t = eye(b),
    yaw = Math.atan2(t.x - o.x, o.z - t.z),
    dist = flat(o, t)
  const pitch = Math.atan2(t.y - o.y - 0.23, dist)
  return obstacle(field, broken, o, fwd(yaw, pitch), dist).index === -1
}

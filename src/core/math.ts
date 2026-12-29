export const PI = Math.PI
export const TAU = 2 * PI
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const damp = (x: number, y: number, rate: number, dt: number) => lerp(x, y, 1 - Math.exp(-rate * dt))
export const fwd = (yaw: number, pitch: number) => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: -Math.cos(yaw) * Math.cos(pitch),
})
export interface Point {
  x: number
  y: number
  z: number
}
export const flat = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export function random(seed: number) {
  let state = seed | 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) | 0
    return (state >>> 0) / 4294967296
  }
}

// Positive distance to the first intersected face. Directions are unit vectors.
export function rayBox(o: Point, d: Point, x: number, y: number, z: number, w: number, h: number, l: number) {
  let near = 0,
    far = Infinity
  const axis = (start: number, delta: number, center: number, half: number) => {
    const r = center - start
    if (Math.abs(delta) < 1e-8) return Math.abs(r) <= half
    const a = (r - half) / delta,
      b = (r + half) / delta
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    return far >= near
  }
  return axis(o.x, d.x, x, w / 2) && axis(o.z, d.z, z, l / 2) && axis(o.y, d.y, y, h / 2) ? near : Infinity
}
export const timeLabel = (seconds: number) => {
  const n = Math.ceil(Math.max(0, seconds))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}

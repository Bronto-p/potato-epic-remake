import { clamp, damp, type Point } from './math'
import { collision, height, isSolid, radius, stride, viewHeight, type Field } from './maps'
import { guns } from './gear'

export interface Controls {
  x: number
  f: number
  yaw: number
  pitch: number
  crouch: boolean
  walk: boolean
  lean: number
  ads: boolean
  jump: boolean
  fire: boolean
  reload: boolean
  slot: number
  use: boolean
  heal: boolean
}
export const idle = (yaw = 0, pitch = 0): Controls => ({
  x: 0,
  f: 0,
  yaw,
  pitch,
  crouch: false,
  walk: false,
  lean: 0,
  ads: false,
  jump: false,
  fire: false,
  reload: false,
  slot: -1,
  use: false,
  heal: false,
})
export interface Magazine {
  gun: number
  left: number
  stock: number
}
export function magazine(gun: number, stock = guns[gun].mag * 4): Magazine {
  return { gun, left: guns[gun].mag, stock }
}
export interface Actor extends Point {
  id: number
  name: string
  team: number
  bot: boolean
  skin: number
  vx: number
  vy: number
  vz: number
  yaw: number
  pitch: number
  lean: number
  low: number
  grounded: boolean
  slide: number
  slideDelay: number
  hp: number
  armor: number
  dead: number
  invuln: number
  slot: number
  gear: Magazine[]
  reload: number
  switchTime: number
  cool: number
  ads: number
  kick: number
  using: boolean
  fireHeld: boolean
  jumpHeld: boolean
  crouchHeld: boolean
  shots: number
  hits: number
  kills: number
  deaths: number
  dealt: number
  score: number
  step: number
}
export function actor(
  id: number,
  name: string,
  team: number,
  bot: boolean,
  pos: Point,
  weapon: number,
  skin = 0,
): Actor {
  return {
    id,
    name,
    team,
    bot,
    skin,
    ...pos,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    yaw: pos.z < 0 ? Math.PI : 0,
    pitch: 0,
    lean: 0,
    low: 0,
    slide: 0,
    slideDelay: 0,
    hp: 100,
    armor: 0,
    dead: 0,
    invuln: 0,
    slot: 0,
    gear: [magazine(weapon), magazine(weapon === 1 ? 7 : 1), magazine(2, 0)],
    reload: 0,
    switchTime: 0,
    cool: 0,
    ads: 0,
    kick: 0,
    using: false,
    fireHeld: false,
    jumpHeld: false,
    crouchHeld: false,
    shots: 0,
    hits: 0,
    kills: 0,
    deaths: 0,
    dealt: 0,
    score: 0,
    step: 0,
  }
}
export function eye(a: Actor): Point {
  return {
    x: a.x + Math.cos(a.yaw) * a.lean * 0.31,
    y: a.y + viewHeight - a.low * 0.56,
    z: a.z + Math.sin(a.yaw) * a.lean * 0.31,
  }
}
export function move(a: Actor, i: Controls, world: Field, broken: number[], dt: number) {
  const weapon = guns[a.gear[a.slot].gun]
  a.yaw = i.yaw
  a.pitch = clamp(i.pitch, -1.46, 1.46)
  const front = Math.sin(a.yaw),
    right = Math.cos(a.yaw)
  const step = Math.max(1, Math.hypot(i.x, i.f))
  const ax = (i.f * front + i.x * right) / step,
    az = (-i.f * right + i.x * front) / step
  if (i.crouch && !a.crouchHeld && a.grounded && a.slideDelay <= 0 && Math.hypot(a.vx, a.vz) > 4.45) {
    a.slide = 0.44
    a.slideDelay = 1.32
    a.vx *= 1.63
    a.vz *= 1.63
  }
  a.crouchHeld = i.crouch
  a.slideDelay = Math.max(0, a.slideDelay - dt)
  a.slide = Math.max(0, a.slide - dt)
  a.low = damp(a.low, i.crouch || a.slide > 0 ? 1 : 0, 18, dt)
  a.lean = damp(a.lean, clamp(i.lean, -1, 1), 15, dt)
  if (isSolid(world, broken, eye(a), 0.16, 0.15)) a.lean = 0
  const ads = i.ads && weapon.type !== '近战' && a.reload <= 0 && a.slot !== 2 && a.slide <= 0
  a.ads = damp(a.ads, ads ? 1 : 0, 18, dt)
  const speed = 5.95 * weapon.move * (1 - a.low * 0.56) * (1 - a.ads * 0.46) * (i.walk ? 0.53 : 1)
  const accel = a.slide > 0 ? 1.8 : a.grounded ? 24 : 7
  a.vx = damp(a.vx, ax * speed, accel, dt)
  a.vz = damp(a.vz, az * speed, accel, dt)
  if (i.jump && !a.jumpHeld && a.grounded) {
    a.vy = 6.48
    a.grounded = false
    a.slide = 0
  }
  a.jumpHeld = i.jump
  const px = a.x,
    pz = a.z,
    tall = height - 0.54 * a.low
  // Lift onto a slab or stair only when the whole body fits on top of it.
  const ground = a.grounded
  const climb = () => {
    if (!ground || a.vy > 0) return false
    let top = 0
    for (const b of world.blocks) {
      const y = b.y + b.h / 2
      if (y > a.y + 0.025 && y <= a.y + stride && y > top && b.kind !== 'glass' && collision(a, b)) top = y
    }
    if (!top || isSolid(world, broken, { x: a.x, y: top, z: a.z }, tall)) return false
    a.y = top
    return true
  }
  a.x += a.vx * dt
  if (isSolid(world, broken, a, tall) && !climb()) {
    a.x = px
    a.vx = 0
  }
  a.z += a.vz * dt
  if (isSolid(world, broken, a, tall) && !climb()) {
    a.z = pz
    a.vz = 0
  }
  a.vy -= 17.6 * dt
  const old = a.y
  a.y += a.vy * dt
  if (a.vy > 0 && isSolid(world, broken, a, tall)) {
    a.y = old
    a.vy = 0
  }
  let floor = 0
  for (const b of world.blocks) {
    const top = b.y + b.h / 2
    if (top > old + 0.025 || top < floor || b.kind === 'glass' || !collision(a, b, radius - 0.001)) continue
    floor = top
  }
  // Walking down a stair keeps the feet on it instead of starting a fall.
  a.grounded = a.y <= floor || (ground && a.vy <= 0 && a.y - floor < stride)
  if (a.grounded) {
    a.y = floor
    a.vy = 0
    a.step += Math.hypot(a.x - px, a.z - pz)
  }
}

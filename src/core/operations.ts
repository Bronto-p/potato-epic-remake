import { type State } from './arena'
import { fields, isSolid, point, obstacle } from './maps'
import { clamp, flat, type Point } from './math'
import { eye, magazine, type Actor } from './physics'
import { guns } from './gear'

export const salvageGoods = [
  { name: '修理零件', value: 12, color: 0x76cbc6 },
  { name: '玻璃纤维', value: 18, color: 0xa7caeb },
  { name: '导航芯片', value: 32, color: 0x9a97fc },
  { name: '高能电池', value: 46, color: 0xf0ad3d },
  { name: '风暴晶体', value: 72, color: 0xf17694 },
  { name: '旧港航海钟', value: 135, color: 0xffd563 },
]
export const skills = [
  { name: '推进背包', brief: '向前冲刺，同时获得 15 护甲', cd: 9 },
  { name: '声呐干扰', brief: '标出目标，并干扰近处敌人开火', cd: 13 },
  { name: '救援装置', brief: '恢复自身和 8 米内队友的生命', cd: 16 },
]
export const gearShop = [
  { name: '轻甲', cost: 450, gun: -1 },
  { name: '冲锋枪', cost: 800, gun: 3 },
  { name: '霰弹枪', cost: 900, gun: 4 },
  { name: '步枪', cost: 1350, gun: 0 },
  { name: '精确射手', cost: 1800, gun: 9 },
  { name: '狙击枪', cost: 2200, gun: 5 },
]
export interface Cache extends Point {
  item: number
  open: boolean
}
export interface Salvage {
  caches: Cache[]
  bag: number[]
  capacity: number
  required: number
  exits: Point[]
  guards: Point[]
  safe: boolean
  protectedSlots: number
  extracted: boolean
  crew: number
  progress: number[]
  targets: number[]
  kits: number[]
}
export interface Demolition {
  sites: Point[]
  offense: number
  carrier: number
  device: Point
  armed: number
  progress: number
  operator: number
  planted: boolean
  cash: number[]
  orders: number[][]
  target: number
}
export interface Bracket {
  survivors: string[]
  history: string[][]
}
export interface Tactics {
  abilities: number[]
  wait: number[]
  reveal: number[]
  pulse: number[]
  held: boolean[]
}

export function makeSalvage(s: State, crew: number, rng: () => number): Salvage {
  const map = fields[s.options.map]
  const free = (x: number, z: number) => {
    let p = point(x, z)
    for (let j = 0; j < 8 && isSolid(map, [], p, 2, 0.82); j++)
      p = point(x + (j % 2 ? 1 : -1) * (j + 1), z + 1)
    if (isSolid(map, [], p, 2, 0.82)) p = point(0, z)
    return p
  }
  const list = [
    point(0, 23),
    point(0, 8),
    point(0, -11),
    free(-17, 22),
    free(16, 20),
    free(15, -8),
    free(-18, -8),
    free(12, -25),
    free(-12, -24),
    free(-27, 6),
    free(27, -7),
  ]
  const depth = s.options.upgrades ?? [0, 0, 0]
  return {
    crew,
    capacity: 5 + depth[0],
    required: 2 + s.options.difficulty,
    protectedSlots: 1 + depth[2],
    safe: s.options.difficulty === 0,
    extracted: false,
    caches: list.map((p, i) => ({
      ...p,
      open: false,
      item:
        i === 0
          ? 0
          : i === 1
            ? 1
            : clamp(Math.floor(rng() * 4) + (p.z < 0 ? 1 : 0) + (i === 7 ? 1 : 0), 0, 5),
    })),
    exits: map.flags.map((f) => ({ ...f })),
    bag: [],
    guards: [
      free(12, 5),
      free(-14, 7),
      free(2, -20),
      free(-20, -24),
      free(23, -12),
      free(8, -14),
      free(-8, -5),
      free(-25, 13),
    ],
    progress: Array(crew).fill(0),
    targets: Array(crew).fill(-1),
    kits: Array(crew).fill(2 + depth[1]),
  }
}
export function valueOf(items: number[]) {
  return items.reduce((total, i) => total + salvageGoods[i].value, 0)
}
export function salvageTarget(s: State, a: Actor) {
  const m = s.salvage!
  for (let j = 0; j < m.exits.length; j++)
    if (flat(m.exits[j], a) < 3.35 && m.bag.length >= m.required) return -2 - j
  if (m.bag.length >= m.capacity) return -1
  const o = eye(a)
  let nearest = 2.85,
    index = -1
  m.caches.forEach((box, i) => {
    const d = flat(box, a)
    if (!box.open && d < nearest) {
      const len = Math.hypot(box.x - o.x, 0.45 - o.y, box.z - o.z)
      const dir = { x: (box.x - o.x) / len, y: (0.45 - o.y) / len, z: (box.z - o.z) / len }
      if (obstacle(fields[s.options.map], s.broken, o, dir, len).index === -1) {
        nearest = d
        index = i
      }
    }
  })
  return index
}
export function runSalvage(s: State, dt: number) {
  const m = s.salvage!
  for (let i = 0; i < m.crew; i++) {
    const a = s.actors[i]
    const target = a.hp > 0 ? salvageTarget(s, a) : -1
    if (m.targets[i] !== target) {
      m.targets[i] = target
      m.progress[i] = 0
    }
    if (target === -1) continue
    const taking = target >= 0
    if (taking && !a.using) {
      m.progress[i] = 0
      continue
    }
    m.progress[i] += dt / (taking ? 0.75 + 0.14 * m.caches[target].item : 2.7)
    if (m.progress[i] < 1) continue
    m.progress[i] = 0
    if (taking) {
      const cache = m.caches[target]
      m.bag.push(cache.item)
      cache.open = true
      s.scores[0] = m.bag.length
      for (const player of s.actors.slice(0, m.crew)) player.score += salvageGoods[cache.item].value
    } else {
      m.extracted = true
      return 0
    }
  }
  return s.time <= 0 || s.actors.slice(0, m.crew).every((a) => a.hp <= 0) ? 1 : -1
}

export function newBomb(s: State, prev?: Demolition): Demolition {
  const map = fields[s.options.map]
  const sites = [point(-10, -5), point(10, -5)]
  for (const t of sites) {
    for (let k = 0; isSolid(map, [], t, 1.9, 1.4) && k < 14; k++) t.z -= 1
    if (isSolid(map, [], t, 1.9, 0.75)) {
      t.x *= 0.44
      t.z = -11
    }
  }
  const offense = s.round <= 4 ? 0 : 1
  if (offense === 1)
    for (const site of sites) {
      site.x *= -1
      site.z *= -1
    }
  const carrier = offense + 2 * ((s.round - 1) % 5)
  const cash = s.actors.map((a, i) =>
    prev ? Math.min(5500, prev.cash[i] + (s.winner === a.team ? 1300 : 1550)) : 1050,
  )
  for (const a of s.actors) {
    a.gear[0] = magazine(1)
    a.gear[1] = magazine(7)
    a.armor = 0
    a.slot = 0
  }
  return {
    sites,
    offense,
    carrier,
    device: { ...point(s.actors[carrier].x, s.actors[carrier].z) },
    armed: -1,
    progress: 0,
    operator: -1,
    planted: false,
    cash,
    orders: s.actors.map(() => []),
    target: s.round % 2,
  }
}
export function buy(s: State, id: number, sku: number) {
  const b = s.bomb,
    item = gearShop[sku],
    a = s.actors[id]
  if (!b || !a || !item || s.phase !== 'count' || !Number.isInteger(sku)) return false
  const orders = b.orders[id]
  const slot = orders.findIndex((i) => gearShop[i].gun < 0 === item.gun < 0)
  const old = slot === -1 ? undefined : gearShop[orders[slot]]
  const refund = old === item
  const available = b.cash[id] + (old?.cost ?? 0)
  if (!refund && available < item.cost) return false
  if (old) orders.splice(slot, 1)
  if (!refund) orders.push(sku)
  b.cash[id] = available - (refund ? 0 : item.cost)
  if (item.gun < 0) a.armor = refund ? 0 : 55
  else a.gear[0] = magazine(refund ? 1 : item.gun)
  return true
}
export function bombGoal(s: State, a: Actor) {
  const b = s.bomb!
  if (b.planted) return b.device
  if (a.team === b.offense) {
    if (b.carrier < 0) return b.device
    return b.sites[b.target]
  }
  return b.sites[(a.id >> 1) % 2]
}
export function runBomb(s: State, dt: number) {
  const b = s.bomb!
  if (!b.planted) {
    if (b.carrier >= 0) {
      const carrier = s.actors[b.carrier]
      b.device = point(carrier.x, carrier.z, carrier.y)
      if (carrier.hp <= 0) b.carrier = -1
    }
    if (b.carrier < 0) {
      const next = s.actors.find((a) => a.team === b.offense && a.hp > 0 && flat(a, b.device) < 1.8)
      if (next) b.carrier = next.id
    }
  }
  const site = b.sites.findIndex((t) => flat(t, b.device) < 3.2)
  const who = b.planted
    ? s.actors.find((a) => a.hp > 0 && a.team !== b.offense && a.using && flat(a, b.device) < 2.1)
    : site >= 0 && b.carrier >= 0
      ? s.actors[b.carrier]
      : undefined
  if (!who || !who.using || who.hp <= 0) {
    b.progress = 0
    b.operator = -1
  } else {
    if (b.operator !== who.id) {
      b.operator = who.id
      b.progress = 0
    }
    b.progress += dt / (b.planted ? 3.25 : 2.2)
    if (b.progress >= 1) {
      who.score += 150
      if (b.planted) return 1 - b.offense
      b.planted = true
      b.armed = site
      b.device = point(who.x, who.z, who.y)
      b.progress = 0
      b.operator = -1
      b.carrier = -1
      s.time = 26
    }
  }
  const defenders = s.actors.some((a) => a.hp > 0 && a.team !== b.offense)
  const attackers = s.actors.some((a) => a.hp > 0 && a.team === b.offense)
  if (!defenders) return b.offense
  if (!b.planted && !attackers) return 1 - b.offense
  if (s.time <= 0) return b.planted ? b.offense : 1 - b.offense
  return -1
}
export function newTactics(s: State): Tactics {
  const v = () => s.actors.map(() => 0)
  return {
    wait: v(),
    reveal: v(),
    pulse: v(),
    held: s.actors.map(() => false),
    abilities: s.actors.map((a) => (a.bot ? a.id % 3 : (s.options.skill ?? 0))),
  }
}
export function activate(s: State, a: Actor, use: boolean, dt: number) {
  const t = s.tactics!,
    id = a.id
  t.wait[id] = Math.max(0, t.wait[id] - dt)
  t.reveal[id] = Math.max(0, t.reveal[id] - dt)
  t.pulse[id] = Math.max(0, t.pulse[id] - dt)
  const pressed = use && !t.held[id]
  t.held[id] = use
  if (!pressed || t.wait[id] > 0) return
  const ability = t.abilities[id]
  t.wait[id] = skills[ability].cd
  t.pulse[id] = 0.56
  if (ability === 0) {
    a.slide = 0.37
    a.vx = Math.sin(a.yaw) * 14
    a.vz = -Math.cos(a.yaw) * 14
    a.armor = Math.min(60, a.armor + 15)
  } else if (ability === 1) {
    t.reveal[id] = 5
    for (const other of s.actors) if (a.team !== other.team && flat(a, other) < 9) other.cool = 1.7
  } else {
    for (const other of s.actors)
      if (a.team === other.team && other.hp > 0 && flat(a, other) < 8) other.hp = Math.min(100, other.hp + 43)
  }
}
export const gunLabel = (sku: number) =>
  gearShop[sku].gun < 0 ? '减伤 · 55 耐久' : guns[gearShop[sku].gun].code

import {
  activate,
  buy,
  newTactics,
  makeSalvage,
  newBomb,
  runBomb,
  runSalvage,
  bombGoal,
  type Salvage,
  type Demolition,
  type Bracket,
  type Tactics,
} from './operations'
import { clamp, flat, fwd, random, rayBox, wrap, type Point } from './math'
import { fields, height, isSolid, obstacle, point, zoneInterval, zoneRadius, type Field } from './maps'
import { guns, primary } from './gear'
import { actor, eye, idle, move, magazine, type Actor, type Controls } from './physics'
import { Navigator, sight, outlook } from './nav'
import { returnPoint } from './reinforcement'

export const modes = {
  duel: { title: '单人决斗', size: 2, team: 1, target: 3, seconds: 65, note: '五局换枪，先得三分或终局领先' },
  pairs: {
    title: '双人协同',
    size: 4,
    team: 2,
    target: 3,
    seconds: 75,
    note: '与一名队友并肩作战，率先拿下三局',
  },
  rush: {
    title: '自由混战',
    size: 6,
    team: 1,
    target: 12,
    seconds: 180,
    note: '六人各自为战，率先完成十二次击倒',
  },
  team: {
    title: '团队竞技',
    size: 10,
    team: 5,
    target: 40,
    seconds: 300,
    note: '双方持续增援，率先拿下四十个击倒',
  },
  zone: {
    title: '据点争夺',
    size: 10,
    team: 5,
    target: 150,
    seconds: 300,
    note: '站进旗子的圈里，独占它来积累分数',
  },
  salvage: {
    title: '物资撤离',
    size: 3,
    team: 3,
    target: 2,
    seconds: 210,
    note: '搜索补给箱，到达绿圈后等待撤离',
  },
  breach: {
    title: '双点攻防',
    size: 10,
    team: 5,
    target: 5,
    seconds: 95,
    note: '占领 A 或 B，安装或拆除土豆包',
  },
  cup: { title: '八人淘汰杯', size: 2, team: 1, target: 3, seconds: 60, note: '单败淘汰，连续赢下三场决斗' },
  skills: { title: '特遣对决', size: 4, team: 2, target: 12, seconds: 210, note: '使用特技，先拿十二次击倒' },
  range: {
    title: '移动靶训练',
    size: 1,
    team: 1,
    target: 12,
    seconds: 120,
    note: '练习移动、瞄准和射击，击倒十二个靶标',
  },
} as const
export type Mode = keyof typeof modes
export interface Options {
  mode: Mode
  map: number
  weapon: number
  sidearm: number
  skin: number
  difficulty: number
  seed: number
  guided?: boolean
  chapter?: number
  daily?: number
  ranked?: boolean
  skill?: number
  upgrades?: number[]
}
export function defaults(): Options {
  return { mode: 'duel', map: 0, weapon: 0, sidearm: 1, skin: 0, difficulty: 1, seed: 12345 }
}
export interface Shot {
  type: 'shot'
  from: Point
  to: Point
  by: number
  gun: number
  hit: number
  head: boolean
  damage: number
  down: boolean
}
export interface Cue {
  type: 'reload' | 'switch' | 'round' | 'break' | 'result' | 'glass'
  by: number
}
export type GameEvent = Shot | Cue
export interface State {
  options: Options
  actors: Actor[]
  broken: number[]
  round: number
  phase: 'count' | 'active' | 'break' | 'over'
  time: number
  elapsed: number
  scores: number[]
  winner: number
  flag: number
  occupier: number
  forfeit?: boolean
  salvage?: Salvage
  bomb?: Demolition
  cup?: Bracket
  tactics?: Tactics
}
const botNames = ['薯条', '狼牙薯', '番茄酱', '土豆泥', '芋头', '松子', '玉米粒', '小葱', '红薯', '阿橙']
const FFA = (mode: Mode) => mode === 'rush'
export const roundBased = (mode: Mode) =>
  mode === 'duel' || mode === 'pairs' || mode === 'cup' || mode === 'breach'
export const training = (mode: Mode) => mode === 'range'
// Range targets start on the first five marks. A fallen one returns on a mark nobody holds.
const marks = [
  [-10, -13],
  [-5, -3],
  [0, 7],
  [5, -3],
  [10, -13],
  [-6, 2],
  [6, 2],
  [-3, -16],
  [3.5, -10],
].map(([x, z]) => point(x, z))
export const RULE_HZ = 60
export const tick = 1 / RULE_HZ
export function spreadScore(state: State, who: number) {
  const a = state.actors[who]
  return Math.max(
    0,
    Math.floor(a.dealt + a.score + Math.max(0, 100 - 20 * a.deaths) + (state.winner === a.team ? 250 : 0)),
  )
}

interface Brain {
  target: number
  seen: number
  next: number
  patrol: Point
  phase: number
  route: number
}
// The view and the authoritative shot use the same ray, including intervening cover.
export function trace(field: Field, s: State, a: Actor, dir: Point) {
  const o = eye(a),
    g = guns[a.gear[a.slot].gun],
    blade = g.type === '近战'
  const wall = obstacle(field, s.broken, o, dir, g.range)
  let dist = wall.dist
  if (dir.y < 0) dist = Math.min(dist, -o.y / dir.y)
  let enemy: Actor | undefined,
    head = false
  for (const b of s.actors) {
    if (b.id === a.id || b.hp <= 0 || b.team === a.team || b.invuln > 0) continue
    const bh = height - b.low * 0.56
    const face = eye(b),
      scale = blade ? 0.45 : 0
    const top = rayBox(o, dir, face.x, face.y + 0.03, face.z, 0.57 + scale, 0.57 + scale, 0.57 + scale)
    const center = rayBox(
      o,
      dir,
      (b.x + face.x) / 2,
      b.y + (bh - 0.48) / 2,
      (b.z + face.z) / 2,
      0.68 + scale,
      bh - 0.48 + scale,
      0.6 + scale,
    )
    const t = Math.min(top, center)
    if (t < dist) {
      enemy = b
      head = top < center
      dist = t
    }
  }
  const to = point(o.x + dir.x * dist, o.z + dir.z * dist, o.y + dir.y * dist)
  return { wall, dist, head, enemy, to }
}
export class Arena {
  state: State
  field: Field
  events: GameEvent[] = []
  private rng: () => number
  private nav: Navigator
  private held = [0, 1, 2, 3, 4]
  private minds: Brain[] = []
  private bag: number[]
  constructor(opts: Options = defaults(), players = 1) {
    const o = { ...opts }
    if (training(o.mode)) o.map = 3
    else if (o.mode === 'salvage') o.map = 4 + Math.abs(o.map % 4)
    else o.map = o.map % 3
    this.field = fields[o.map]
    this.nav = new Navigator(this.field)
    this.rng = random(o.seed)
    this.bag = [o.weapon, ...primary.filter((x) => x !== o.weapon)]
    for (let j = 1; j < this.bag.length - 1; j++) {
      const k = j + Math.floor(this.rng() * (this.bag.length - j))
      ;[this.bag[j], this.bag[k]] = [this.bag[k], this.bag[j]]
    }
    const rule = modes[o.mode]
    const actors: Actor[] = []
    this.state = {
      options: o,
      actors,
      broken: [],
      round: 1,
      phase: 'count',
      time: 2.1,
      elapsed: 0,
      scores: Array(FFA(o.mode) ? rule.size : 2).fill(0),
      winner: -1,
      flag: 0,
      occupier: -1,
    }
    if (o.mode === 'salvage') {
      const crew = clamp(players, 1, 3)
      const m = (this.state.salvage = makeSalvage(this.state, crew, this.rng))
      this.state.time = 1.8
      for (let i = 0; i < crew; i++) {
        const a = actor(i, '队员 ' + (i + 1), 0, false, this.field.spawns[i], o.weapon, o.skin)
        a.gear[1] = magazine(o.sidearm)
        a.armor = 30 + (o.upgrades?.[1] ?? 0) * 10
        a.yaw = outlook(this.field, a)
        actors.push(a)
      }
      for (let k = 0; k < 4 + o.difficulty * 2; k++) {
        const a = actor(crew + k, '巡逻员 ' + (k + 1), 1, true, m.guards[k], [1, 3, 6, 0][k % 4], (k + 1) % 5)
        a.hp = [55, 82, 100][o.difficulty]
        a.armor = o.difficulty * 7
        actors.push(a)
      }
      for (const a of actors)
        this.minds.push({
          target: -1,
          seen: 0,
          next: 0,
          patrol: { ...a },
          phase: this.rng() * 6,
          route: a.id % 3,
        })
      return
    }
    for (let id = 0; id < rule.size; id++) {
      const team = FFA(o.mode) ? id : id % 2
      const human = id < players
      const a = actor(
        id,
        human ? '队员 ' + (id + 1) : botNames[(id - 1 + botNames.length) % botNames.length],
        team,
        !human,
        this.spawn(id),
        o.weapon,
        human ? o.skin : (id % 5) + 1,
      )
      a.gear[1] = magazine(o.sidearm)
      if (!training(o.mode)) a.yaw = outlook(this.field, a)
      actors.push(a)
      this.minds.push({
        target: -1,
        seen: 0,
        next: 0,
        patrol: this.field.flags[id % 3],
        phase: this.rng() * 6.28,
        route: Math.floor(this.rng() * 3),
      })
    }
    if (o.mode === 'breach') this.shopPhase()
    if (o.mode === 'skills') this.state.tactics = newTactics(this.state)
    if (o.mode === 'cup') {
      const roster = ['你', ...botNames.slice(0, 7)]
      this.state.cup = { survivors: roster, history: [] }
      actors[1].name = roster[1]
    }
    if (training(o.mode)) {
      this.state.time = 1
      for (let k = 0; k < 5; k++) actors.push(actor(k + 1, '靶标 ' + (k + 1), 1, true, marks[k], 0, 0))
    }
  }
  private shopPhase() {
    const s = this.state
    s.time = 8
    s.bomb = newBomb(s, s.bomb)
    for (const a of s.actors)
      if (a.bot) {
        const short = [1, 2, 1, 2][a.id % 4]
        buy(s, a.id, s.bomb.cash[a.id] > 1700 ? 3 : short)
        buy(s, a.id, 0)
      }
  }
  private nextStage(winner: number) {
    const s = this.state,
      cup = s.cup!
    cup.history.push(cup.survivors.slice())
    const next = [cup.survivors[winner]]
    // Off-screen competitors use the same fixed-step simulation, with no rendering.
    for (let i = 2; i < cup.survivors.length; i += 2) {
      const duel = new Arena({ ...s.options, mode: 'duel', seed: Math.floor(this.rng() * 1e8) }, 0)
      duel.state.phase = 'active'
      duel.state.time = 36
      for (let j = 0; j < 2161 && duel.state.phase === 'active'; j++) {
        duel.advance(new Map())
        duel.drain()
      }
      let victor = duel.state.winner
      if (victor === -1) victor = Number(duel.state.actors[1].dealt > duel.state.actors[0].dealt)
      next.push(cup.survivors[i + victor])
    }
    cup.survivors = next
    if (winner === 0 && next.length > 1) s.actors[1].name = next[1]
  }
  private spawn(id: number): Point {
    const spots = this.field.spawns
    if (this.state.options.mode === 'rush') {
      const p = [point(-2, 18), point(2, -18), point(16, 0), point(-16, 0), point(-14, -18), point(14, 18)][
        id
      ]
      if (p && !isSolid(this.field, [], p)) return p
    }
    return spots[(id % 2) * 5 + Math.floor(id / 2)]
  }
  private popup(id: number) {
    const open = marks.map((_, k) => k).filter((k) => !this.held.includes(k))
    this.held[id - 1] = open[Math.floor(this.rng() * open.length)]
    return marks[this.held[id - 1]]
  }
  private reset(a: Actor, newRound: boolean) {
    const { options: o, round } = this.state
    const spawn = training(o.mode)
      ? this.popup(a.id)
      : newRound
        ? this.spawn(a.id)
        : returnPoint(this.field, this.state.broken, this.state.actors, a, FFA(o.mode))
    const gun = roundBased(o.mode) ? this.bag[(round - 1) % this.bag.length] : o.weapon
    const fresh = actor(a.id, a.name, a.team, a.bot, spawn, gun, a.skin)
    fresh.gear[1] = magazine(o.sidearm)
    if (!training(o.mode)) fresh.yaw = outlook(this.field, fresh)
    Object.assign(fresh, {
      kills: a.kills,
      deaths: a.deaths,
      shots: a.shots,
      hits: a.hits,
      dealt: a.dealt,
      score: a.score,
    })
    Object.assign(a, fresh)
    a.invuln = newRound || training(o.mode) ? 0 : 1.1
    const mind = this.minds[a.id]
    if (mind) {
      mind.seen = 0
      mind.target = -1
      mind.next = 0
      mind.route = (mind.route + 1 + Math.floor(this.rng() * 2)) % 3
      if (!newRound && !training(o.mode) && o.mode !== 'zone') {
        mind.patrol = this.field.flags[spawn.x < 0 ? 1 : 2]
        mind.next = this.state.elapsed + 2
      }
    }
  }
  private bot(a: Actor, dt: number): Controls {
    const s = this.state,
      m = this.minds[a.id],
      o = s.options,
      diff = o.difficulty,
      input = idle(a.yaw, a.pitch)
    const now = s.elapsed
    let dist = Infinity,
      target: Actor | undefined
    for (const b of s.actors) {
      if (b.hp <= 0 || a.team === b.team) continue
      const d = flat(a, b)
      if (s.salvage && a.team === 1 && d > [12, 18, 23][diff] && b.kick < 0.0001) continue
      if (d >= dist || !sight(this.field, s.broken, a, b)) continue
      dist = d
      target = b
    }
    const wep = a.gear[a.slot],
      def = guns[wep.gun]
    let dx = 0,
      dz = 0
    if (target) {
      if (m.target !== target.id) {
        m.target = target.id
        m.seen = 0
      }
      m.seen += dt
      const p = eye(a),
        t = eye(target),
        yaw = Math.atan2(t.x - p.x, p.z - t.z)
      const jitter = [0.075, 0.039, 0.016][diff]
      const pitch = Math.atan2(t.y - p.y - 0.28, Math.max(0.1, dist))
      const aim = yaw + Math.sin(now * 3.91 + m.phase) * jitter
      const speed = [3.4, 5.2, 7][diff]
      input.yaw = a.yaw + clamp(wrap(aim - a.yaw), -dt * speed, dt * speed)
      input.pitch =
        a.pitch +
        clamp(pitch + Math.cos(now * 4.7 + m.phase) * jitter * 0.71 - a.pitch, -dt * speed, dt * speed)
      const openTime = modes[o.mode].seconds - s.time > [3.6, 2.5, 1.35][diff]
      input.fire =
        openTime &&
        Math.abs(wrap(yaw - input.yaw)) < 0.14 &&
        m.seen > [1.4, 0.82, 0.44][diff] &&
        (def.auto || !a.fireHeld) &&
        Math.sin(now * 4.4 + m.phase) < [0.05, 0.47, 0.78][diff]
      input.ads = dist > 8
      input.f = dist > (wep.gun === 4 ? 4 : 13) ? 0.65 : dist < 3 ? -0.5 : 0
      input.x = Math.sin(now * 2.3 + m.phase) * (0.36 + diff * 0.22)
      if (dist > 23 && wep.gun === 4) input.f = 1
      if (!wep.left && a.slot === 0 && a.gear[1].left > 0 && dist < 9) input.slot = 1
      if (m.seen > 1 && Math.hypot(a.vx, a.vz) < 0.3 && dist > 10) input.jump = Math.sin(now * 3) > 0.9
    } else {
      m.target = -1
      if (m.next <= now || flat(m.patrol, a) < 1.25) {
        m.next = now + 1.2 + this.rng() * 0.45
        const enemies = s.actors.filter((b) => a.team !== b.team && b.hp > 0)
        const goal = enemies.reduce<Actor | undefined>(
          (p, b) => (!p || flat(a, b) < flat(a, p) ? b : p),
          undefined,
        )
        const flank = roundBased(o.mode) && modes[o.mode].seconds - s.time < 4.2 && m.route !== 0
        m.patrol =
          s.options.mode === 'zone'
            ? this.field.flags[s.flag]
            : flank
              ? this.field.flags[m.route]
              : goal
                ? { ...goal }
                : this.field.flags[0]
      }
      const step = this.nav.next(a, m.patrol)
      dx = step.x - a.x
      dz = step.z - a.z
      input.yaw = a.yaw + clamp(wrap(Math.atan2(dx, -dz) - a.yaw), -7 * dt, 7 * dt)
      input.pitch = a.pitch * 0.92
      input.f = flat(a, m.patrol) > 0.7 ? 0.8 : 0
      input.reload = wep.left < def.mag * 0.6
      if (a.slot !== 0 && a.gear[0].stock) input.slot = 0
    }
    if (s.salvage && a.team === 1 && !target) {
      const home = s.salvage.guards[a.id - s.salvage.crew]
      const waypoint = point(
        home.x + Math.cos(now * 0.46 + m.phase) * 3,
        home.z + Math.sin(now * 0.46 + m.phase) * 3,
      )
      const next = this.nav.next(a, waypoint)
      input.yaw = a.yaw + clamp(wrap(Math.atan2(next.x - a.x, a.z - next.z) - a.yaw), -dt * 3.2, dt * 3.2)
      input.f = flat(a, waypoint) > 0.9 ? 0.35 : 0
    }
    if (s.bomb) {
      const goal = bombGoal(s, a),
        d = flat(a, goal),
        offense = a.team === s.bomb.offense
      const primary = a.id === s.bomb.carrier || (s.bomb.carrier < 0 && offense && !s.bomb.planted)
      if (primary || !target || (s.bomb.planted && !offense)) {
        const route = this.nav.next(a, goal)
        const turn = Math.atan2(route.x - a.x, a.z - route.z) - input.yaw
        input.use = (a.id === s.bomb.carrier && d < 2.55) || (s.bomb.planted && !offense && d < 1.8)
        input.x = input.use ? 0 : Math.sin(turn)
        input.f = input.use ? 0 : Math.cos(turn)
        if (input.use) input.fire = false
      }
    }
    if (s.tactics) input.use = !!target && s.tactics.wait[a.id] <= 0 && m.seen > 0.24
    if (o.mode === 'zone' && a.id % 5 !== 4) {
      const flag = this.field.flags[s.flag]
      if (flat(a, flag) > 3.25) {
        const route = this.nav.next(a, flag)
        const turn = Math.atan2(route.x - a.x, a.z - route.z) - input.yaw
        input.f = Math.cos(turn)
        input.x = Math.sin(turn)
        input.ads = false
      } else {
        input.f = 0
        input.x = 0
      }
    }
    if (!wep.left) input.reload = true
    return input
  }
  private trigger(a: Actor) {
    const s = this.state,
      item = a.gear[a.slot],
      g = guns[item.gun],
      o = eye(a),
      blade = g.type === '近战'
    if (!blade) item.left--
    a.shots++
    a.invuln = 0
    a.cool = 60 / g.rpm
    const speed = Math.hypot(a.vx, a.vz)
    const spread =
      g.scatter * (1 + speed * 0.11) * (1 - a.ads * (g.pellets > 1 ? 0.25 : 0.95)) * (1 - a.low * 0.32)
    let registered = false
    for (let n = 0; n < g.pellets; n++) {
      const yaw = a.yaw + (this.rng() - 0.5) * spread * 2,
        pitch = a.pitch + a.kick + (this.rng() - 0.5) * spread * 2
      const dir = fwd(yaw, pitch)
      const { wall, dist, head, enemy, to } = trace(this.field, s, a, dir)
      let damage = 0,
        down = false
      if (enemy) {
        const raw = Math.round(g.damage * (head ? g.head : 1) * (dist > g.range * 0.65 ? 0.82 : 1))
        const absorb = Math.min(enemy.armor, Math.floor(raw * 0.32))
        enemy.armor -= absorb
        damage = Math.min(enemy.hp, raw - absorb)
        enemy.hp -= damage
        a.dealt += damage
        if (!registered) {
          a.hits++
          registered = true
        }
        if (enemy.hp === 0) {
          down = true
          a.kills++
          enemy.deaths++
          enemy.dead = training(s.options.mode) ? 1.15 : 2.5
          a.score += 100 + (head ? 35 : 0)
          if (s.bomb) s.bomb.cash[a.id] += 220
          if (!roundBased(s.options.mode) && !s.salvage && s.options.mode !== 'zone') s.scores[a.team]++
        }
      } else if (wall.index >= 0 && dist === wall.dist && this.field.blocks[wall.index].kind === 'glass') {
        s.broken.push(wall.index)
        this.events.push({ type: 'glass', by: wall.index })
      }
      this.events.push({
        type: 'shot',
        by: a.id,
        from: o,
        to,
        gun: item.gun,
        hit: enemy?.id ?? -1,
        damage,
        head,
        down,
      })
    }
    a.kick = Math.min(a.kick + g.kick * (1 - a.ads * 0.47), 0.085)
  }

  private control(a: Actor, i: Controls, dt: number) {
    const s = this.state
    a.using = i.use
    if (s.tactics) activate(s, a, i.use, dt)
    if (s.salvage && a.team === 0 && i.heal && a.hp < 100 && s.salvage.kits[a.id] > 0) {
      s.salvage.kits[a.id]--
      a.hp = Math.min(100, a.hp + 44)
    }
    a.cool = Math.max(0, a.cool - dt)
    a.invuln = Math.max(0, a.invuln - dt)
    a.switchTime = Math.max(0, a.switchTime - dt)
    a.kick *= Math.exp(-10 * dt)
    if (i.slot >= 0 && i.slot < a.gear.length && i.slot !== a.slot) {
      a.slot = i.slot
      a.switchTime = 0.21
      a.reload = 0
      a.kick = 0
      this.events.push({ type: 'switch', by: a.id })
    }
    const item = a.gear[a.slot],
      g = guns[item.gun]
    if (a.reload > 0) {
      a.reload = Math.max(0, a.reload - dt)
      if (a.reload === 0) {
        const amount = Math.min(g.mag - item.left, item.stock)
        item.left += amount
        if (!training(s.options.mode)) item.stock -= amount
      }
    }
    if ((i.reload || item.left === 0) && item.left < g.mag && item.stock > 0 && !a.reload && !a.switchTime) {
      a.reload = g.reload
      this.events.push({ type: 'reload', by: a.id })
    }
    move(a, i, this.field, s.broken, dt)
    if (
      i.fire &&
      (g.auto || !a.fireHeld) &&
      a.cool === 0 &&
      item.left > 0 &&
      a.reload === 0 &&
      a.switchTime === 0
    ) {
      this.trigger(a)
    }
    a.fireHeld = i.fire
  }
  private finish(winner: number, over: boolean) {
    const s = this.state
    s.winner = winner
    s.phase = over ? 'over' : 'break'
    s.time = over ? 0 : 2.3
    this.events.push({ type: over ? 'result' : 'break', by: winner })
  }
  private score(dt: number) {
    const s = this.state,
      mode = s.options.mode,
      rule = modes[mode]
    if (s.salvage) {
      const victor = runSalvage(s, dt)
      if (victor !== -1) this.finish(victor, true)
      return
    }
    if (s.bomb) {
      const victor = runBomb(s, dt)
      if (victor !== -1) {
        s.scores[victor]++
        this.finish(victor, s.scores[victor] >= rule.target)
      }
      return
    }
    if (roundBased(mode)) {
      const hp = [0, 0]
      for (const a of s.actors) hp[a.team] += a.hp
      if (!hp[0] || !hp[1] || s.time <= 0) {
        const win = hp[0] === hp[1] ? -1 : Number(hp[1] > hp[0])
        if (s.cup) {
          const victor = win === -1 ? 1 : win
          s.scores[victor]++
          this.nextStage(victor)
          this.finish(victor, victor !== 0 || s.round >= 3)
          return
        }
        if (win !== -1) s.scores[win]++
        const over = s.round >= 5 || Math.max(...s.scores) >= rule.target
        const winner = s.scores[0] === s.scores[1] ? -1 : Number(s.scores[1] > s.scores[0])
        this.finish(over ? winner : win, over)
      }
      return
    }
    if (mode === 'zone') {
      s.flag = Math.floor(s.elapsed / zoneInterval) % this.field.flags.length
      const teams = new Set<number>()
      for (const a of s.actors)
        if (a.hp > 0 && flat(a, this.field.flags[s.flag]) < zoneRadius) teams.add(a.team)
      s.occupier = teams.size === 0 ? -1 : teams.size === 1 ? [...teams][0] : -2
      if (s.occupier >= 0) s.scores[s.occupier] += dt * 1.8
    }
    const best = Math.max(...s.scores)
    if (best >= rule.target || s.time <= 0) {
      let winner = s.scores.indexOf(best)
      if (s.scores.lastIndexOf(best) !== winner) winner = -1
      if (training(mode)) winner = best >= rule.target ? 0 : 1
      this.finish(winner, true)
    }
  }
  // The caller owns the fixed step and consumes queued events after a frame or network tick.
  advance(inputs: ReadonlyMap<number, Controls>) {
    const s = this.state,
      dt = tick,
      mode = s.options.mode
    if (s.phase === 'over') return
    s.time = Math.max(0, s.time - dt)
    if (s.phase === 'break') {
      if (s.time === 0) {
        s.round++
        s.broken.length = 0
        for (const a of s.actors) this.reset(a, true)
        s.time = 1.8
        s.phase = 'count'
        if (s.bomb) this.shopPhase()
        s.winner = -1
        this.events.push({ type: 'round', by: s.round })
      }
      return
    }
    if (s.phase === 'count') {
      if (s.time === 0) {
        s.phase = 'active'
        s.time = modes[mode].seconds
      }
      return
    }
    s.elapsed += dt
    for (const a of s.actors) {
      if (a.hp <= 0) {
        if (!roundBased(mode) && !s.salvage) {
          a.dead -= dt
          if (a.dead <= 0) this.reset(a, false)
        }
        continue
      }
      if (a.bot && training(mode)) {
        a.x = marks[this.held[a.id - 1]].x + Math.sin(s.elapsed * 1.9 + a.id) * 1.42
        continue
      }
      const input = a.bot ? this.bot(a, dt) : (inputs.get(a.id) ?? idle(a.yaw, a.pitch))
      this.control(a, input, dt)
    }
    this.score(dt)
  }
  drain() {
    return this.events.splice(0)
  }
}

export function cameraActor(s: State, id: number) {
  const own = s.actors[id]
  return own.hp > 0 ? own : (s.actors.find((a) => a.hp > 0 && a.team === own.team) ?? own)
}

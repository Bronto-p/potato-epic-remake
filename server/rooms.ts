import { buy } from '../src/core/operations'
import { randomBytes, randomInt } from 'node:crypto'
import { Arena, defaults, modes } from '../src/core/arena'
import { idle, magazine, type Controls } from '../src/core/physics'
import {
  holdSeconds,
  type Loadout,
  type ClientMessage,
  type ServerMessage,
  type Selection,
} from '../src/core/protocol'

export interface Peer {
  send: (packet: ServerMessage) => void
  end: (reason: string) => void
}
type Seat = {
  peer: Peer | null
  token: string
  priorRooms?: Set<string>
  kit: Loadout
  ready: boolean
  until: number
  seq: number
  input: Controls
  useTap: boolean
  tap: boolean
  last: number
}
type Room = {
  code: string
  game: Selection
  publicMatch: boolean
  seats: Seat[]
  arena: Arena | null
  serial: number
  expire: number
  closed: boolean
}

function sendAll(r: Room, msg: ServerMessage) {
  for (const seat of r.seats) seat.peer?.send(msg)
}
function sameQueue(a: Selection, b: Selection) {
  return (
    a.mode === b.mode &&
    a.map === b.map &&
    (a.difficulty ?? 1) === (b.difficulty ?? 1) &&
    Boolean(a.ranked) === Boolean(b.ranked) &&
    Boolean(a.full) === Boolean(b.full)
  )
}
function fail(peer: Peer, message: string) {
  peer.send({ kind: 'failed', message })
}
const announce = (r: Room) => {
  for (const [id, s] of r.seats.entries()) s.peer?.send({ kind: 'welcome', code: r.code, token: s.token, id })
  sendAll(r, {
    kind: 'lobby',
    code: r.code,
    game: r.game,
    publicMatch: r.publicMatch,
    members: r.seats.map((s) => ({ ready: s.ready, online: !!s.peer, skin: s.kit.skin })),
  })
}
export class Rooms {
  private rooms = new Map<string, Room>()
  private connected = new Map<Peer, { room: Room; seat: Seat }>()
  private stepNumber = 0
  constructor(
    private keepMs = holdSeconds * 1000,
    private limit = 128,
  ) {}
  get stats() {
    return { rooms: this.rooms.size, players: this.connected.size }
  }
  private findMatch(game: Selection, rating = 1000, except?: Room) {
    const matches = [...this.rooms.values()].filter(
      (r) =>
        r !== except &&
        r.publicMatch &&
        !r.arena &&
        sameQueue(r.game, game) &&
        (game.full ? r.seats.length < modes[r.game.mode].size : r.seats.length === 1 && r.seats[0].peer),
    )
    if (game.ranked)
      matches.sort(
        (a, b) =>
          Math.abs((a.seats[0].kit.rating ?? 1000) - rating) -
          Math.abs((b.seats[0].kit.rating ?? 1000) - rating),
      )
    return matches[0]
  }
  private create(game: Selection, publicMatch: boolean, now: number) {
    let code: string
    do {
      code = String(randomInt(100000, 1000000))
    } while (this.rooms.has(code))
    const r: Room = {
      code,
      game,
      publicMatch,
      seats: [],
      arena: null,
      serial: 0,
      closed: false,
      expire: now + 10 * 60_000,
    }
    this.rooms.set(code, r)
    return r
  }
  private join(r: Room, peer: Peer, kit: Loadout, now: number) {
    if (r.arena || r.seats.length >= modes[r.game.mode].size) return fail(peer, '房间已开局或已满员')
    const seat: Seat = {
      peer,
      kit,
      token: randomBytes(24).toString('hex'),
      ready: r.publicMatch || !r.seats.length,
      until: 0,
      seq: -1,
      input: idle(),
      useTap: false,
      tap: false,
      last: 0,
    }
    r.seats.push(seat)
    if (r.publicMatch && r.game.full) r.expire = now + 600_000
    this.connected.set(peer, { room: r, seat })
    announce(r)
    this.maybeLaunch(r)
  }
  // Reservations stay in their original room until reconnect or expiry. Move
  // only connected seats, whose new room code and position can be delivered.
  private refill(changed: Room, now: number) {
    const rooms = [...this.rooms.values()].filter(
      (r) => r.publicMatch && !r.arena && sameQueue(r.game, changed.game),
    )
    const dirty = new Set([changed])
    const size = modes[changed.game.mode].size
    for (let i = 0; i < rooms.length; i++) {
      const target = rooms[i]
      if (!target.seats.length) continue
      for (let j = i + 1; j < rooms.length && target.seats.length < size; j++) {
        const donor = rooms[j]
        while (target.seats.length < size) {
          const candidate = donor.seats.find((seat) => seat.peer)
          if (!candidate?.peer) break
          donor.seats.splice(donor.seats.indexOf(candidate), 1)
          // A connection can be lost before the new welcome reaches the player.
          // Keep the old code valid only for this same moving seat.
          ;(candidate.priorRooms ??= new Set()).add(donor.code)
          target.seats.push(candidate)
          target.expire = now + 600_000
          this.connected.set(candidate.peer, { room: target, seat: candidate })
          dirty.add(target)
          dirty.add(donor)
          if (!donor.seats.length) this.rooms.delete(donor.code)
        }
      }
    }
    for (const room of dirty)
      if (room.seats.length) {
        announce(room)
        this.maybeLaunch(room)
      }
  }
  private maybeLaunch(r: Room) {
    if (!r.publicMatch || r.arena) return
    const needed = r.game.full ? modes[r.game.mode].size : 2
    if (r.seats.length === needed && r.seats.every((s) => s.peer)) this.begin(r)
  }
  private begin(r: Room) {
    const leader = r.seats[0].kit
    const opts = {
      ...defaults(),
      ...r.game,
      weapon: leader.weapon,
      sidearm: leader.sidearm,
      skin: leader.skin,
      seed: randomInt(0, 0x7fffffff),
    }
    r.arena = new Arena(opts, r.seats.length)
    r.seats.forEach((seat, i) => {
      const a = r.arena!.state.actors[i]
      a.skin = seat.kit.skin
      if (r.arena!.state.tactics) r.arena!.state.tactics.abilities[i] = seat.kit.skill ?? 0
      if (!r.arena!.state.bomb) {
        if (!['duel', 'pairs'].includes(opts.mode)) a.gear[0] = magazine(seat.kit.weapon)
        a.gear[1] = magazine(seat.kit.sidearm)
      }
      seat.input = idle(a.yaw, a.pitch)
    })
    this.frame(r)
  }
  private frame(r: Room) {
    const arena = r.arena!
    sendAll(r, {
      kind: 'frame',
      serial: ++r.serial,
      state: arena.state,
      events: arena.drain(),
      offline: r.seats.flatMap((s, i) => (s.peer || !s.token ? [] : [i])),
    })
  }
  receive(peer: Peer, msg: ClientMessage, now: number) {
    if (msg.kind === 'ping') {
      peer.send({ kind: 'pong', time: msg.time })
      return
    }
    const attached = this.connected.get(peer)
    if (!attached) {
      if (msg.kind === 'leave') return
      if (msg.kind === 'restore') {
        const hinted = this.rooms.get(msg.code)
        const room = hinted?.seats.some((s) => s.token === msg.token)
          ? hinted
          : [...this.rooms.values()].find(
              (r) =>
                r.game.full &&
                r.publicMatch &&
                r.seats.some((s) => s.token === msg.token && s.priorRooms?.has(msg.code)),
            )
        const seat = room?.seats.find((s) => s.token === msg.token)
        if (
          !seat ||
          !room ||
          (room.closed && (room.expire <= now || seat.peer)) ||
          (!seat.peer && seat.until <= now)
        )
          return fail(peer, '重连凭据已失效')
        const old = seat.peer
        if (old) {
          this.connected.delete(old)
          old.end('本席位已在新连接恢复')
        }
        if (room.publicMatch && !room.game.full && !room.arena && room.seats.length === 1) {
          const waiting = this.findMatch(room.game, seat.kit.rating, room)
          if (waiting) {
            this.rooms.delete(room.code)
            return this.join(waiting, peer, seat.kit, now)
          }
        }
        seat.tap = false
        seat.useTap = false
        seat.peer = peer
        seat.until = 0
        seat.seq = -1
        seat.last = 0
        this.connected.set(peer, { room, seat })
        const id = room.seats.indexOf(seat)
        peer.send({ kind: 'welcome', id, code: room.code, token: seat.token })
        if (room.arena) {
          const a = room.arena.state.actors[id]
          seat.input = idle(a.yaw, a.pitch)
          this.frame(room)
        } else if (room.publicMatch && room.game.full) {
          room.expire = now + 600_000
          this.refill(room, now)
        } else {
          announce(room)
          this.maybeLaunch(room)
        }
        return
      }
      if (msg.kind === 'join') {
        const r = this.rooms.get(msg.code)
        if (!r || r.publicMatch || r.closed) return fail(peer, '房间不存在或已关闭')
        return this.join(r, peer, msg.kit, now)
      }
      if (msg.kind === 'create' || msg.kind === 'find') {
        if (msg.kind === 'find') {
          const waiting = this.findMatch(msg.game, msg.kit.rating)
          if (waiting) return this.join(waiting, peer, msg.kit, now)
        }
        if (this.rooms.size >= this.limit) return fail(peer, '房间已满，请稍后重试')
        return this.join(this.create(msg.game, msg.kind === 'find', now), peer, msg.kit, now)
      }
      return fail(peer, '请先进入房间')
    }
    const { room: r, seat } = attached
    if (msg.kind === 'leave') {
      this.depart(peer, now, true)
      return
    }
    if (r.closed) return
    if (!r.arena) {
      if (r.publicMatch) return
      if (msg.kind === 'ready' && seat !== r.seats[0]) {
        seat.ready = msg.value
        announce(r)
      }
      if (msg.kind === 'start') {
        if (r.seats[0] !== seat) return peer.send({ kind: 'notice', message: '请等待房主开始' })
        if (r.seats.length < 2 || r.seats.some((s) => !s.peer || !s.ready))
          return peer.send({ kind: 'notice', message: '至少两名真人且全员准备后才能开始' })
        this.begin(r)
      }
      return
    }
    if (msg.kind === 'buy') {
      buy(r.arena.state, r.seats.indexOf(seat), msg.sku)
      return
    }
    if (msg.kind !== 'input' || msg.seq <= seat.seq || r.arena.state.phase !== 'active') return
    // Multiple packets can arrive in one tick. Preserve pending edges but use the latest movement.
    msg.input.jump ||= seat.input.jump
    msg.input.reload ||= seat.input.reload
    if (msg.input.slot < 0) msg.input.slot = seat.input.slot
    seat.tap ||= msg.input.fire
    seat.useTap ||= msg.input.use
    msg.input.heal ||= seat.input.heal
    seat.input = msg.input
    seat.seq = msg.seq
    seat.last = now
  }
  depart(peer: Peer, now: number, leave = false) {
    const membership = this.connected.get(peer)
    if (!membership) return
    const { room: r, seat } = membership
    this.connected.delete(peer)
    seat.peer = null
    seat.tap = false
    seat.useTap = false
    seat.input = idle(seat.input.yaw, seat.input.pitch)
    seat.until = now + this.keepMs
    if (leave || r.closed) this.remove(r, seat, now)
    else if (r.arena) this.frame(r)
    else announce(r)
  }
  private remove(r: Room, seat: Seat, now: number) {
    const id = r.seats.indexOf(seat)
    if (id < 0 || !seat.token) return
    seat.token = ''
    if (!r.arena) {
      r.seats.splice(id, 1)
      if (r.seats.length) {
        r.seats[0].ready = true
        if (r.publicMatch && r.game.full) this.refill(r, now)
        else announce(r)
      } else this.rooms.delete(r.code)
      return
    }
    if (!r.seats.some((s) => s.token)) {
      this.rooms.delete(r.code)
      return
    }
    if (r.closed) return
    const state = r.arena.state
    if (r.game.mode === 'duel') {
      state.winner = 1 - id
      state.forfeit = true
      state.phase = 'over'
      state.time = 0
      r.closed = true
      r.expire = now + 15000
      sendAll(r, { kind: 'notice', message: '对手离场，本场结束' })
    } else {
      const a = state.actors[id]
      a.bot = true
      a.name = '替补 ' + (id + 1)
      sendAll(r, { kind: 'notice', message: '一名队员离场，电脑已接替' })
    }
    this.frame(r)
  }
  private retire(r: Room) {
    this.rooms.delete(r.code)
    for (const s of r.seats)
      if (s.peer) {
        this.connected.delete(s.peer)
        if (!r.closed) fail(s.peer, '等待超时，房间已关闭')
        s.peer.end('房间已关闭')
      }
  }
  step(now: number) {
    this.stepNumber++
    for (const r of this.rooms.values()) {
      for (const member of [...r.seats])
        if (!member.peer && member.token && member.until <= now) this.remove(r, member, now)
      if (!this.rooms.has(r.code)) continue
      if (r.closed || !r.arena) {
        if (now >= r.expire) this.retire(r)
        continue
      }
      const active = r.arena
      if (r.seats.every((s) => !s.peer)) continue
      if (r.game.mode === 'duel' && r.seats.some((s) => !s.peer)) continue
      const inputs = new Map<number, Controls>()
      for (const [i, seat] of r.seats.entries()) {
        const a = active.state.actors[i]
        if (now - seat.last > 300) {
          seat.input = idle(a.yaw, a.pitch)
          seat.tap = false
          seat.useTap = false
        }
        inputs.set(
          i,
          seat.tap || seat.useTap
            ? { ...seat.input, fire: seat.tap || seat.input.fire, use: seat.useTap || seat.input.use }
            : seat.input,
        )
      }
      const before = active.state.phase
      const down = r.seats.map((_, i) => active.state.actors[i].hp <= 0)
      active.advance(inputs)
      for (const [i, seat] of r.seats.entries()) {
        const a = active.state.actors[i]
        seat.tap = false
        seat.useTap = false
        seat.input.heal = false
        seat.input.jump = false
        seat.input.reload = false
        seat.input.slot = -1
        if (before !== 'active' || a.hp <= 0) seat.input = idle(a.yaw, a.pitch)
        if (before === 'active' && down[i] && a.hp > 0) {
          seat.input = idle(a.yaw, a.pitch)
          a.gear[0] = magazine(seat.kit.weapon)
          a.gear[1] = magazine(seat.kit.sidearm)
        }
        if (!active.state.bomb && before === 'break' && active.state.phase === 'count')
          a.gear[1] = magazine(seat.kit.sidearm)
      }
      if (active.state.phase === 'over') {
        r.closed = true
        r.expire = now + 15000
      }
      if (this.stepNumber % 3 === 0 || r.closed) this.frame(r)
    }
  }
  shutdown() {
    for (const room of this.rooms.values()) this.retire(room)
  }
}

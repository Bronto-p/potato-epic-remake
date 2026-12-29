import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { createService } from '../server/service'
import { Rooms, type Peer } from '../server/rooms'
import { readMessage } from '../server/input'
import { idle } from '../src/core/physics'
import { type ClientMessage, type ServerMessage, type Frame, type Lobby } from '../src/core/protocol'

const kit = { weapon: 0, sidearm: 1, skin: 0 }
const game = { mode: 'duel' as const, map: 0 }
function agent() {
  const packets: ServerMessage[] = []
  const peer: Peer = { send: (p) => packets.push(structuredClone(p)), end: () => {} }
  function latest<K extends ServerMessage['kind']>(kind: K) {
    const m = packets
      .slice()
      .reverse()
      .find((p) => p.kind === kind)
    assert.ok(m)
    return m as Extract<ServerMessage, { kind: K }>
  }
  return { peer, packets, latest }
}

test('only legal kits, modes, bounded actions and finite inputs enter simulation', () => {
  assert.equal(readMessage('null'), null)
  assert.equal(readMessage(JSON.stringify({ kind: 'find', game: { mode: 'range', map: 0 }, kit })), null)
  assert.equal(readMessage(JSON.stringify({ kind: 'find', game, kit: { ...kit, weapon: 72 } })), null)
  const raw = JSON.stringify({
    kind: 'input',
    seq: 4,
    input: { ...idle(), x: 40, pitch: 4, fire: 'yes', hp: 200, kills: 999 },
  })
  const m = readMessage(raw)
  assert.ok(m?.kind === 'input')
  assert.deepEqual(m.input, { ...idle(), x: 1, pitch: 1.43 })
  assert.equal(readMessage(raw.replace('"x":40', '"x":1e999')), null)
  assert.equal(readMessage(raw.replace('"slot":-1', '"slot":0.5')), null)
})

test('private host ready gate, authority, reload reconnect, forfeit and room reclamation', () => {
  const rooms = new Rooms(1000)
  const a = agent(),
    b = agent(),
    c = agent(),
    d = agent()
  rooms.receive(a.peer, { kind: 'create', game, kit }, 0)
  const welcome = a.latest('welcome')
  const code = welcome.code
  rooms.receive(b.peer, { kind: 'join', code, kit }, 0)
  rooms.receive(d.peer, { kind: 'join', code, kit }, 0)
  assert.equal(d.latest('failed').kind, 'failed')
  rooms.receive(b.peer, { kind: 'start' }, 0)
  assert.match(b.latest('notice').message, /房主/)
  rooms.receive(a.peer, { kind: 'start' }, 0)
  assert.match(a.latest('notice').message, /准备/)
  rooms.receive(b.peer, { kind: 'ready', value: true }, 0)
  rooms.receive(a.peer, { kind: 'start' }, 0)
  const start = a.latest('frame')
  assert.equal(start.state.actors.filter((p) => !p.bot).length, 2)
  for (let tick = 0; tick < 150; tick++) rooms.step(tick * 16)
  rooms.receive(a.peer, { kind: 'input', seq: 2, input: { ...idle(), f: 1, fire: true } }, 2400)
  rooms.receive(a.peer, { kind: 'input', seq: 1, input: idle() }, 2400)
  for (let tick = 0; tick < 15; tick++) rooms.step(2400 + tick * 16)
  const snap = b.latest('frame')
  assert.ok(snap.state.actors[0].z < start.state.actors[0].z)
  assert.ok(snap.state.actors[0].gear[0].left < 30)
  assert.deepEqual(a.latest('frame'), snap)
  rooms.depart(a.peer, 2700)
  for (let tick = 0; tick < 30; tick++) rooms.step(2700 + tick * 16)
  assert.deepEqual(b.latest('frame').offline, [0])
  assert.equal(b.latest('frame').state.time, snap.state.time)
  rooms.receive(c.peer, { kind: 'restore', code, token: welcome.token }, 3240)
  assert.equal(c.latest('welcome').id, 0)
  assert.equal(c.latest('frame').state.actors[0].gear[0].left, snap.state.actors[0].gear[0].left)
  rooms.depart(b.peer, 3300)
  rooms.step(4400)
  assert.equal(c.latest('frame').state.winner, 0)
  assert.equal(c.latest('frame').state.forfeit, true)
  assert.equal(c.latest('frame').state.phase, 'over')
  rooms.step(21000)
  assert.deepEqual(rooms.stats, { rooms: 0, players: 0 })
})

test('matchmaking separates maps, keeps kits, and promotes another host while waiting', () => {
  const rooms = new Rooms(1000)
  const a = agent(),
    b = agent(),
    c = agent(),
    d = agent(),
    e = agent()
  const find = { kind: 'find' as const, game, kit }
  rooms.receive(a.peer, find, 0)
  rooms.receive(b.peer, { ...find, game: { mode: 'duel', map: 2 } }, 0)
  assert.notEqual(a.latest('welcome').code, b.latest('welcome').code)
  rooms.receive(c.peer, { ...find, kit: { ...kit, skin: 3, sidearm: 7 } }, 0)
  assert.equal(c.latest('frame').state.actors[1].skin, 3)
  assert.equal(c.latest('frame').state.actors[1].gear[1].gun, 7)
  rooms.receive(d.peer, { kind: 'create', game, kit }, 0)
  rooms.receive(e.peer, { kind: 'join', code: d.latest('welcome').code, kit }, 0)
  rooms.depart(d.peer, 0, true)
  assert.equal(e.latest('welcome').id, 0)
  assert.equal(e.latest('lobby').members.length, 1)
})

test('team retains its human slots and replaces an absent player after grace', () => {
  const rooms = new Rooms(300)
  const a = agent(),
    b = agent()
  for (const p of [a, b]) rooms.receive(p.peer, { kind: 'find', game: { mode: 'team', map: 1 }, kit }, 0)
  const first = a.latest('frame')
  assert.equal(first.state.actors.filter((x) => x.bot).length, 8)
  rooms.depart(b.peer, 5)
  rooms.step(356)
  assert.equal(a.latest('frame').state.actors[1].bot, true)
  assert.notEqual(a.latest('frame').state.phase, 'over')
  rooms.depart(a.peer, 400, true)
  assert.equal(rooms.stats.rooms, 0)
})

class Client {
  ws: WebSocket
  packets: ServerMessage[] = []
  constructor(port: number) {
    this.ws = new WebSocket('ws://127.0.0.1:' + port + '/rooms', { origin: 'http://localhost:5179' })
    this.ws.on('message', (data) => this.packets.push(JSON.parse(data.toString())))
  }
  async wait(kind: ServerMessage['kind'], guard: (m: ServerMessage) => boolean = () => true) {
    const next = () => this.packets.find((p) => p.kind === kind && guard(p))
    while (!next()) await once(this.ws, 'message', { signal: AbortSignal.timeout(5000) })
    return next()!
  }
  post(m: ClientMessage) {
    this.ws.send(JSON.stringify(m))
  }
}
test(
  'two real loopback WebSockets join, authorize a match, reconnect and finish',
  { timeout: 12000 },
  async () => {
    const server = createService({ port: 0, keepMs: 2000 })
    const port = await server.listen()
    const a = new Client(port),
      b = new Client(port)
    try {
      await Promise.all([once(a.ws, 'open'), once(b.ws, 'open')])
      a.post({ kind: 'create', kit, game })
      const welcome = await a.wait('welcome')
      assert.ok(welcome.kind === 'welcome')
      b.post({ kind: 'join', kit, code: welcome.code })
      await b.wait('welcome')
      b.post({ kind: 'ready', value: true })
      await a.wait(
        'lobby',
        (p) => (p as Lobby).members.length === 2 && (p as Lobby).members.every((x) => x.ready),
      )
      a.post({ kind: 'start' })
      await b.wait('frame')
      const off = once(a.ws, 'close')
      a.ws.terminate()
      await off
      await b.wait('frame', (p) => (p as Frame).offline.includes(0))
      const c = new Client(port)
      await once(c.ws, 'open')
      c.post({ kind: 'restore', code: welcome.code, token: welcome.token })
      const restored = await c.wait('frame')
      assert.ok(restored.kind === 'frame' && !restored.offline.length)
      b.post({ kind: 'leave' })
      const end = await c.wait('frame', (p) => (p as Frame).state.phase === 'over')
      assert.ok(end.kind === 'frame' && end.state.winner === 0)
      assert.equal((await (await fetch('http://127.0.0.1:' + port + '/health')).json()).players, 1)
      c.ws.close()
    } finally {
      await server.stop()
    }
  },
)

test('merge simultaneous packets without losing taps or leaving the trigger held', () => {
  const rooms = new Rooms()
  const a = agent(),
    b = agent()
  for (const client of [a, b]) rooms.receive(client.peer, { kind: 'find', game, kit }, 0)
  for (let t = 0; t < 150; t++) rooms.step(t * 16)
  rooms.receive(a.peer, { kind: 'input', seq: 1, input: { ...idle(), jump: true, fire: true } }, 2400)
  rooms.receive(a.peer, { kind: 'input', seq: 2, input: idle() }, 2401)
  for (let i = 0; i < 15; i++) rooms.step(2402 + 16 * i)
  const actor = b.latest('frame').state.actors[0]
  assert.ok(actor.y > 0)
  assert.equal(actor.shots, 1)
})
test('a player disconnected at forfeit can retrieve the final result once', () => {
  const r = new Rooms()
  const a = agent(),
    b = agent(),
    c = agent(),
    d = agent()
  r.receive(a.peer, { kind: 'find', game, kit }, 0)
  r.receive(b.peer, { kind: 'find', game, kit }, 0)
  const { token, code } = a.latest('welcome')
  r.depart(a.peer, 300)
  r.depart(b.peer, 400, true)
  r.receive(c.peer, { kind: 'restore', code, token }, 500)
  assert.equal(c.latest('frame').state.winner, 0)
  assert.equal(c.latest('frame').state.phase, 'over')
  r.depart(c.peer, 650, true)
  r.receive(d.peer, { kind: 'restore', code, token }, 700)
  assert.match(d.latest('failed').message, /失效/)
})
test('refreshing a waiting player finds an opponent who joined during the gap', () => {
  const r = new Rooms()
  const a = agent(),
    b = agent(),
    c = agent()
  r.receive(a.peer, { kind: 'find', game, kit }, 0)
  const { code, token } = a.latest('welcome')
  r.depart(a.peer, 20)
  r.receive(b.peer, { kind: 'find', game, kit }, 110)
  r.receive(c.peer, { kind: 'restore', code, token }, 220)
  assert.equal(b.latest('welcome').code, c.latest('welcome').code)
  assert.equal(c.latest('frame').state.actors.length, 2)
  assert.deepEqual(r.stats, { rooms: 1, players: 2 })
})

test('result leads with the local score and the strongest opponent in free-for-all', async () => {
  const { Arena, defaults } = await import('../src/core/arena')
  const { result } = await import('../src/ui/screens')
  const { state } = new Arena({ ...defaults(), mode: 'rush' }, 6)
  state.scores = [3, 12, 9, 6, 11, 2]
  state.winner = 1
  assert.match(result(state, 1, 1000, 12, 45, true), /<strong>12 : 11<\/strong>/)
  assert.match(result(state, 0, 600, 10, 15, true), /<strong>3 : 12<\/strong>/)
})

test('a full 5v5 queue cannot be forced to launch early, or mixed with fast-start players', () => {
  const rooms = new Rooms(1500)
  const clients = Array.from({ length: 10 }, agent)
  const full = { kind: 'find' as const, game: { mode: 'team' as const, map: 1, full: true }, kit }
  for (const client of clients.slice(0, 9)) rooms.receive(client.peer, full, 0)
  const first = clients[0]
  rooms.receive(first.peer, { kind: 'start' }, 30)
  assert.equal(
    first.packets.some((p) => p.kind === 'frame'),
    false,
  )
  const quick = agent()
  rooms.receive(quick.peer, { ...full, game: { ...full.game, full: false } }, 40)
  assert.notEqual(quick.latest('welcome').code, first.latest('welcome').code)
  const missing = clients[4]
  const { code, token } = missing.latest('welcome')
  rooms.depart(missing.peer, 80)
  rooms.receive(clients[9].peer, full, 90)
  assert.equal(first.latest('lobby').members.length, 10)
  assert.equal(
    first.packets.some((p) => p.kind === 'frame'),
    false,
  )
  const returned = agent()
  rooms.receive(returned.peer, { kind: 'restore', code, token }, 200)
  assert.equal(returned.latest('welcome').id, 4)
  const state = first.latest('frame').state
  assert.equal(state.actors.filter((a) => !a.bot).length, 10)
  assert.equal(state.actors.filter((a) => a.team === 0).length, 5)
  assert.deepEqual(state, returned.latest('frame').state)
  assert.equal(
    quick.packets.some((p) => p.kind === 'frame'),
    false,
  )
})
test('waiting seat cancellation frees a full-team slot for another player', () => {
  const rooms = new Rooms(300)
  const clients = Array.from({ length: 5 }, agent)
  const queue = { kind: 'find' as const, game: { mode: 'pairs' as const, map: 1, full: true }, kit }
  for (const a of clients.slice(0, 3)) rooms.receive(a.peer, queue, 0)
  rooms.depart(clients[0].peer, 10, true)
  rooms.receive(clients[3].peer, queue, 20)
  assert.equal(clients[1].latest('welcome').id, 0)
  assert.equal(
    clients[1].packets.some((p) => p.kind === 'frame'),
    false,
  )
  rooms.receive(clients[4].peer, queue, 25)
  for (const a of clients.slice(1))
    assert.equal(a.latest('frame').state.actors.filter((p) => !p.bot).length, 4)
})

test('an expired full-queue reservation pulls a waiting player forward with their original token', () => {
  const rooms = new Rooms(400)
  const [a, b, c, d, e, later, other] = Array.from({ length: 7 }, agent)
  const req = { kind: 'find' as const, game: { mode: 'pairs' as const, full: true, map: 1 }, kit }
  for (const client of [a, b, c]) rooms.receive(client.peer, req, 0)
  const previous = a.latest('welcome').code
  rooms.depart(a.peer, 10)
  rooms.receive(d.peer, req, 20)
  rooms.receive(other.peer, { ...req, game: { ...req.game, map: 2 } }, 25)
  rooms.receive(e.peer, req, 30)
  const ticket = e.latest('welcome')
  assert.notEqual(ticket.code, previous)
  rooms.step(425)
  const moved = e.latest('welcome')
  assert.equal(moved.code, previous)
  assert.equal(moved.token, ticket.token)
  assert.equal(moved.id, 3)
  assert.equal(b.latest('frame').state.actors.filter((x) => !x.bot).length, 4)
  assert.equal(
    other.packets.some((x) => x.kind === 'frame'),
    false,
  )
  assert.deepEqual(rooms.stats, { rooms: 2, players: 5 })
  rooms.depart(e.peer, 458)
  const invalid = agent()
  rooms.receive(
    invalid.peer,
    { kind: 'restore', code: other.latest('welcome').code, token: ticket.token },
    480,
  )
  assert.equal(invalid.latest('failed').kind, 'failed')
  // Simulate losing the last welcome in transit. The original ticket still works.
  rooms.receive(later.peer, { kind: 'restore', code: ticket.code, token: ticket.token }, 490)
  assert.equal(later.latest('welcome').code, previous)
  assert.equal(later.latest('welcome').id, 3)
  assert.equal(later.latest('frame').offline.length, 0)
  rooms.depart(later.peer, 500)
  const again = agent()
  rooms.receive(again.peer, { kind: 'restore', code: moved.code, token: moved.token }, 530)
  assert.equal(again.latest('welcome').id, 3)
})
test('returning player fills an earlier public queue without moving another offline seat', () => {
  const r = new Rooms(2900)
  const [a, b, c, d, e, reconnected] = Array.from({ length: 6 }, agent)
  const req = { kind: 'find' as const, game: { mode: 'pairs' as const, full: true, map: 1 }, kit }
  for (const client of [a, b, c]) r.receive(client.peer, req, 0)
  r.depart(a.peer, 25)
  r.receive(d.peer, req, 45)
  r.receive(e.peer, req, 47)
  const { code, token } = e.latest('welcome')
  r.depart(e.peer, 720)
  r.step(3010)
  assert.equal(
    b.packets.some((p) => p.kind === 'frame'),
    false,
  )
  r.receive(reconnected.peer, { kind: 'restore', code, token }, 3150)
  assert.equal(reconnected.latest('welcome').code, b.latest('welcome').code)
  assert.equal(reconnected.latest('frame').state.actors.length, 4)
  assert.deepEqual(r.stats, { rooms: 1, players: 4 })
})
test('full queues expire after ten minutes without growth, not ten minutes since creation', () => {
  const rooms = new Rooms()
  const queue = { kind: 'find' as const, game: { mode: 'team' as const, full: true, map: 0 }, kit }
  const [a, b, c] = Array.from({ length: 3 }, agent)
  rooms.receive(a.peer, queue, 0)
  rooms.receive(b.peer, queue, 300000)
  rooms.receive(c.peer, queue, 599000)
  rooms.step(600000)
  assert.deepEqual(rooms.stats, { rooms: 1, players: 3 })
  rooms.step(1199001)
  assert.deepEqual(rooms.stats, { rooms: 0, players: 0 })
})

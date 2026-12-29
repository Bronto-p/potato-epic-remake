import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { Arena, defaults, modes } from '../src/core/arena'
import { idle } from '../src/core/physics'
import { type Frame, roomModes, type ServerMessage } from '../src/core/protocol'
import { compactFrame, frameProtocol, parsePacket } from '../src/core/wire'
import { createService } from '../server/service'

test('all eight online rules round-trip a complete snapshot without rounding or previous packets', () => {
  for (const mode of roomModes) {
    const arena = new Arena({ ...defaults(), mode, seed: 71 }, modes[mode].size)
    for (let i = 0; i < 221; i++)
      arena.advance(new Map([[0, { ...idle(0.214, 0.143), x: -0.79, fire: true }]]))
    const packet: Frame = {
      kind: 'frame',
      serial: 1,
      state: arena.state,
      offline: [1],
      events: arena.drain(),
    }
    const legacy = JSON.stringify(packet)
    const packed = compactFrame(packet)
    assert.deepEqual(parsePacket(packed), parsePacket(legacy))
    assert.ok(Buffer.byteLength(packed) < Buffer.byteLength(legacy))
    const damaged = JSON.parse(packed)
    damaged.state.actors[0].pop()
    assert.throws(() => parsePacket(JSON.stringify(damaged)))
  }
})

test(
  'ten real WebSockets with mixed formats share a single 5v5, resume a seat, then release the room',
  { timeout: 12000 },
  async () => {
    const service = createService({ port: 0, keepMs: 3000 })
    const port = await service.listen()
    const url = 'ws://127.0.0.1:' + port + '/rooms'
    const open = (modern = true) => {
      const socket = new WebSocket(url, modern ? [frameProtocol] : [], { origin: 'http://localhost:5179' })
      const got: ServerMessage[] = []
      let frames = 0
      socket.on('message', (data) => {
        const text = data.toString()
        const pkt = parsePacket(text)
        if (pkt.kind === 'frame') {
          frames++
          assert.equal(JSON.parse(text).kind, modern ? 'actors.v1' : 'frame')
        }
        got.push(pkt)
      })
      async function wait<K extends ServerMessage['kind']>(
        k: K,
        guard: (p: Extract<ServerMessage, { kind: K }>) => boolean = () => true,
      ) {
        const pick = () =>
          got.find(
            (p): p is Extract<ServerMessage, { kind: K }> =>
              p.kind === k && guard(p as Extract<ServerMessage, { kind: K }>),
          )
        while (!pick()) await once(socket, 'message', { signal: AbortSignal.timeout(4000) })
        return pick()!
      }
      return { socket, wait, saw: () => frames > 0 }
    }
    try {
      const clients = Array.from({ length: 10 }, (_, i) => open(i !== 1))
      await Promise.all(clients.map((c) => once(c.socket, 'open')))
      const packet = JSON.stringify({
        kind: 'find',
        game: { mode: 'team', full: true, map: 0 },
        kit: { weapon: 0, sidearm: 1, skin: 0 },
      })
      for (const c of clients.slice(0, 9)) c.socket.send(packet)
      await clients[0].wait('lobby', (p) => p.members.length === 9)
      assert.ok(clients.every((c) => !c.saw()))
      clients[9].socket.send(packet)
      const first = await Promise.all(clients.map((c) => c.wait('frame')))
      const player = await clients[3].wait('welcome')
      assert.equal(first[0].state.actors.filter((a) => !a.bot).length, 10)
      for (const frame of first) assert.deepEqual(frame, first[0])
      clients[3].socket.terminate()
      await clients[8].wait('frame', (p) => p.offline.includes(player.id))
      const replacement = open()
      await once(replacement.socket, 'open')
      replacement.socket.send(JSON.stringify({ kind: 'restore', token: player.token, code: player.code }))
      assert.equal((await replacement.wait('welcome')).id, player.id)
      const restored = await replacement.wait('frame')
      assert.equal(restored.offline.length, 0)
      assert.equal(restored.state.actors[player.id].bot, false)
      assert.deepEqual(service.stats, { rooms: 1, players: 10 })
      clients[3] = replacement
      await Promise.all(
        clients.map(async (c) => {
          const done = once(c.socket, 'close')
          c.socket.send('{"kind":"leave"}')
          await done
        }),
      )
      assert.deepEqual(service.stats, { rooms: 0, players: 0 })
    } finally {
      await service.stop()
    }
  },
)

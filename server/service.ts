import { createServer } from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'
import { Rooms, type Peer } from './rooms'
import { readMessage } from './input'
import { RULE_HZ } from '../src/core/arena'
import { compactFrame, frameProtocol } from '../src/core/wire'
import type { Frame } from '../src/core/protocol'

export interface ServiceOptions {
  port: number
  host?: string
  origins?: string[]
  keepMs?: number
  limit?: number
}
export function createService(options: ServiceOptions) {
  const rooms = new Rooms(options.keepMs, options.limit)
  const http = createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ ok: true, ...rooms.stats }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  const clients = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
  const host = options.host ?? '127.0.0.1'
  const loopback = host === '127.0.0.1' || host === '::1' || host === 'localhost'
  if (!loopback && !options.origins?.length) throw new Error('非本机监听需要设置 ALLOWED_ORIGINS')
  http.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin
    const allowed = origin
      ? (options.origins?.includes(origin) ??
        (loopback && /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin)))
      : loopback && !options.origins
    if (!allowed || req.url !== '/rooms' || clients.clients.size >= 256) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    clients.handleUpgrade(req, socket, head, (ws) => clients.emit('connection', ws, req))
  })
  const alive = new WeakSet<WebSocket>()
  // Each snapshot is immutable during the synchronous room fan-out. Serialize
  // a frame only once per negotiated format, independent of the player count.
  const compact = new WeakMap<Frame, string>()
  const legacy = new WeakMap<Frame, string>()
  clients.on('connection', (ws) => {
    alive.add(ws)
    let since = Date.now(),
      received = 0,
      attached = false
    const hello = setTimeout(() => {
      if (!attached) ws.close(1008, '请选择房间')
    }, 10_000)
    const peer: Peer = {
      send(packet) {
        if (ws.readyState !== WebSocket.OPEN) return
        if (ws.bufferedAmount > 384 * 1024) {
          ws.terminate()
          return
        }
        if (packet.kind === 'welcome') {
          attached = true
          clearTimeout(hello)
        }
        if (packet.kind === 'frame') {
          const packed = ws.protocol === frameProtocol
          const cache = packed ? compact : legacy
          let message = cache.get(packet)
          if (message === undefined) {
            message = packed ? compactFrame(packet) : JSON.stringify(packet)
            cache.set(packet, message)
          }
          ws.send(message)
        } else ws.send(JSON.stringify(packet))
        if (packet.kind === 'failed') ws.close(1008, '未能进入房间')
      },
      end(reason) {
        ws.close(1000, reason)
      },
    }
    ws.on('message', (buf, binary) => {
      const now = Date.now()
      if (now - since >= 1000) {
        received = 0
        since = now
      }
      if (binary || ++received > 96) {
        ws.close(1008, '无效输入')
        return
      }
      const msg = readMessage(buf.toString())
      if (!msg) {
        ws.close(1008, '格式错误')
        return
      }
      rooms.receive(peer, msg, now)
      if (msg.kind === 'leave') ws.close(1000, '已离开')
    })
    ws.on('pong', () => alive.add(ws))
    ws.on('close', () => {
      clearTimeout(hello)
      rooms.depart(peer, Date.now())
    })
    ws.on('error', () => ws.terminate())
  })
  const heartbeat = setInterval(() => {
    for (const ws of clients.clients) {
      if (!alive.has(ws)) ws.terminate()
      else {
        alive.delete(ws)
        ws.ping()
      }
    }
  }, 7500)
  let last = performance.now(),
    elapsed = 0
  const frameMs = 1000 / RULE_HZ
  const timer = setInterval(() => {
    const time = performance.now()
    elapsed += Math.min(150, time - last)
    last = time
    while (elapsed >= frameMs) {
      rooms.step(Date.now())
      elapsed -= frameMs
    }
  }, 8)
  const listen = () =>
    new Promise<number>((resolve, reject) => {
      http.once('error', reject)
      http.listen(options.port, host, () => {
        const address = http.address()
        if (address && typeof address === 'object') resolve(address.port)
      })
    })
  const stop = async () => {
    clearInterval(timer)
    clearInterval(heartbeat)
    rooms.shutdown()
    for (const ws of clients.clients) ws.terminate()
    await Promise.all([
      new Promise<void>((done) => clients.close(() => done())),
      new Promise<void>((done) => http.close(() => done())),
    ])
  }
  return {
    listen,
    stop,
    get stats() {
      return rooms.stats
    },
  }
}

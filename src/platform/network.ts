import {
  holdSeconds,
  roomPort,
  type ClientMessage,
  type ServerMessage,
  type Lobby,
  type Frame,
} from '../core/protocol'
import { type GameEvent, type State } from '../core/arena'
import { idle, type Controls } from '../core/physics'
import { lerp, wrap } from '../core/math'
import { frameProtocol, parsePacket } from '../core/wire'

export function endpoint(): string | null {
  const remote = import.meta.env.VITE_ROOM_URL as string | undefined
  if (remote) {
    try {
      const u = new URL(remote)
      if (u.protocol === 'wss:' && !u.username && !u.password && !u.search && !u.hash) return u.toString()
    } catch {
      return null
    }
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol !== 'http:')
    return null
  return 'ws://' + location.hostname + ':' + roomPort + '/rooms'
}

type Restore = Extract<ClientMessage, { kind: 'restore' }>
const resumeKey = 'windport-room-v1'
function remember(data: Restore | null) {
  try {
    if (data) sessionStorage.setItem(resumeKey, JSON.stringify(data))
    else sessionStorage.removeItem(resumeKey)
  } catch {
    /* Embedded storage can be unavailable. */
  }
}
export function savedSeat(): Restore | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(resumeKey) ?? 'null')
    if (
      data?.kind === 'restore' &&
      typeof data.token === 'string' &&
      /^[0-9a-f]{48}$/.test(data.token) &&
      /^\d{6}$/.test(data.code)
    )
      return data
  } catch {
    return null
  }
  return null
}

export interface Hooks {
  waiting: (message: string) => void
  lobby: (state: Lobby, id: number) => void
  frame: (packet: Frame, id: number) => void
  failed: (why: string) => void
  notice: (message: string) => void
}
export class Connection {
  private socket?: WebSocket
  private restore: Restore | null = null
  private stop = false
  private retry = 0
  private wake = 0
  private ping = 0
  private loss = 0
  private greeted = false
  id = 0
  seq = 0
  latency = 0
  online = false
  constructor(
    private url: string,
    private hooks: Hooks,
  ) {}
  open(intent: ClientMessage) {
    if (this.stop) return
    if (intent.kind === 'restore') this.restore = intent
    this.hooks.waiting(this.restore ? '正在恢复对局…' : '正在连接联机服务…')
    let ws: WebSocket
    try {
      ws = this.socket = new WebSocket(this.url, frameProtocol)
    } catch {
      this.fail('无法连接联机服务')
      return
    }
    this.greeted = false
    const timeout = window.setTimeout(() => {
      if (!this.greeted && this.socket === ws) ws.close()
    }, 6500)
    ws.addEventListener('open', () => {
      if (this.socket !== ws || this.stop) return
      this.post(intent)
    })
    ws.addEventListener('message', (e) => {
      if (this.socket !== ws || this.stop) return
      let packet: ServerMessage
      try {
        packet = parsePacket(e.data)
      } catch {
        this.fail('联机服务返回了无效消息')
        return
      }
      switch (packet.kind) {
        case 'welcome': {
          clearTimeout(timeout)
          this.id = packet.id
          this.restore = { kind: 'restore', code: packet.code, token: packet.token }
          remember(this.restore)
          this.retry = 0
          this.loss = 0
          this.online = true
          if (!this.greeted) {
            this.greeted = true
            this.seq = 0
            this.beat()
            this.ping = window.setInterval(() => this.beat(), 2500)
          }
          break
        }
        case 'lobby':
          this.hooks.lobby(packet, this.id)
          break
        case 'frame':
          if (packet.state.phase === 'over') remember(null)
          this.hooks.frame(packet, this.id)
          break
        case 'notice':
          this.hooks.notice(packet.message)
          break
        case 'pong':
          this.latency = Math.max(0, Math.round(performance.now() - packet.time))
          break
        case 'failed':
          this.fail(packet.message)
          break
      }
    })
    ws.addEventListener('close', (e) => {
      clearTimeout(timeout)
      if (this.socket !== ws || this.stop) return
      clearInterval(this.ping)
      this.online = false
      this.loss ||= Date.now()
      if (
        e.code === 1000 ||
        e.code === 1008 ||
        !this.restore ||
        Date.now() - this.loss > holdSeconds * 1000
      ) {
        this.fail(
          e.code === 1000
            ? '联机已结束'
            : this.restore
              ? '重连超时，请重新加入'
              : '联机服务不可用，请确认房间服务器已启动',
        )
        return
      }
      this.hooks.waiting('连接中断 · 自动重连中')
      this.wake = window.setTimeout(
        () => {
          if (this.restore) this.open(this.restore)
        },
        Math.min(4200, 380 * 2 ** this.retry++),
      )
    })
    ws.addEventListener('error', () => {
      /* close supplies the reconnect status. */
    })
  }
  private beat() {
    this.post({ kind: 'ping', time: performance.now() })
  }
  post(msg: ClientMessage) {
    if (this.socket?.readyState === WebSocket.OPEN && !this.stop) this.socket.send(JSON.stringify(msg))
  }
  private fail(why: string) {
    this.leave(false)
    this.hooks.failed(why)
  }
  leave(notify = true) {
    if (this.stop) return
    if (notify) this.post({ kind: 'leave' })
    this.stop = true
    this.online = false
    this.restore = null
    remember(null)
    clearTimeout(this.wake)
    clearInterval(this.ping)
    this.socket?.close()
  }
}

// Presentation follows server snapshots. Local camera angles are immediate. Position and hits stay authoritative.
export class RemoteMatch {
  state: State
  offline: number[] = []
  private serial = -1
  private queued: GameEvent[] = []
  private pending: Controls = idle()
  private sample = 0
  private latest: State
  private lastFrame = performance.now()
  constructor(
    frame: Frame,
    private link: Connection,
  ) {
    this.state = frame.state
    this.latest = frame.state
    this.receive(frame)
  }
  receive(packet: Frame) {
    if (packet.serial <= this.serial) return
    const state = packet.state,
      old = this.state
    this.latest = state
    this.state = {
      ...state,
      actors: state.actors.map((a, i) => {
        const was = old.actors[i]
        if (
          !was ||
          old.round !== state.round ||
          a.hp === 0 ||
          was.hp === 0 ||
          Math.hypot(a.x - was.x, a.z - was.z) > 2.6
        )
          return { ...a }
        return { ...a, x: was.x, y: was.y, z: was.z, yaw: was.yaw, pitch: was.pitch }
      }),
    }
    this.serial = packet.serial
    this.offline = packet.offline
    this.lastFrame = performance.now()
    this.queued.push(...packet.events)
    if (this.queued.length > 96) this.queued = this.queued.slice(-96)
    if (state.phase !== 'active' || this.blocked || state.actors[this.link.id].hp <= 0) this.pending = idle()
  }
  get blocked() {
    return this.latest.options.mode === 'duel' && this.offline.length > 0
  }
  advance(inputs: ReadonlyMap<number, Controls>) {
    const id = this.link.id
    const commands = inputs.get(id)
    const s = this.state
    for (const a of s.actors) {
      const target = this.latest.actors[a.id]
      const k = a.id === id ? 0.59 : 0.34
      a.x = lerp(a.x, target.x, k)
      a.y = lerp(a.y, target.y, k)
      a.z = lerp(a.z, target.z, k)
      if (s.phase === 'active' && a.id === id && commands && a.hp > 0) {
        a.yaw = commands.yaw
        a.pitch = commands.pitch
      } else {
        a.yaw += wrap(target.yaw - a.yaw) * k
        a.pitch = lerp(a.pitch, target.pitch, k)
      }
    }
    if (
      !commands ||
      !this.link.online ||
      this.blocked ||
      s.phase !== 'active' ||
      s.actors[id].hp === 0 ||
      performance.now() - this.lastFrame > 950
    )
      return
    const last = this.pending
    this.pending = {
      ...commands,
      fire: commands.fire || last.fire,
      jump: commands.jump || last.jump,
      use: commands.use || last.use,
      heal: commands.heal || last.heal,
      reload: commands.reload || last.reload,
      slot: commands.slot < 0 ? last.slot : commands.slot,
    }
    if (++this.sample % 2 === 0) {
      this.link.post({ kind: 'input', seq: ++this.link.seq, input: this.pending })
      this.pending = idle()
    }
  }
  neutral() {
    const a = this.latest.actors[this.link.id]
    this.pending = idle()
    if (this.link.online && a)
      this.link.post({ kind: 'input', seq: ++this.link.seq, input: idle(a.yaw, a.pitch) })
  }
  drain() {
    return this.queued.splice(0)
  }
}

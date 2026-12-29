import { type Profile, unpack } from '../core/profile'
import type { Exclusive } from '../core/storage'
import { dayNumber } from '../core/career'

export type Box = { top: number; bottom: number; left: number; right: number }
export interface Container {
  safeArea: Box
  viewport: { width: number; height: number }
  orientation: 'landscape' | 'portrait'
  immersive: boolean
}
export type Layout = { orientation: 'auto' | 'portrait' | 'landscape'; immersive: boolean }
interface Score {
  board: number
  score: number
}
interface Query {
  board: number
  period: 'all' | 'day'
  limit: number
}
export interface Row {
  nickname: string
  score: number
  rank: number
}
export interface Listing {
  list: Row[]
  total?: number
  mine?: { ranked: boolean; rank: number; score: number }
}
export interface ToyApi {
  isSupport(name: string): Promise<boolean>
  getContainerState(): Promise<Container>
  onContainerChange(listener: (state: Container) => void): () => void
  setContainerMode(value: Layout): Promise<void>
  onPageClose(callback: () => void): () => void
  setCloudStorage(data: Record<string, string>): Promise<void>
  getCloudStorage(keys: string[]): Promise<Record<string, string>>
  submitScore(request: Score): Promise<{ score: number }>
  getRankInfo(query: Query): Promise<Listing>
  getRankList(query: Query): Promise<Row[]>
  getMyRank(query: Pick<Query, 'board' | 'period'>): Promise<NonNullable<Listing['mine']>>
}
declare global {
  interface Window {
    toy?: ToyApi
  }
}
export const cloudKey = 'windport_profile_1'
export const names = ['作战分', '竞技分', '每日挑战', '撤离估值', '靶场速度']
export function bests(p: Profile) {
  return [
    p.best,
    p.career.ranked ? p.career.elo : 0,
    p.career.day === dayNumber() ? p.career.dailyBest : 0,
    p.career.haulBest,
    p.career.rangeBest,
  ]
}
export function encode(p: Profile) {
  const text = JSON.stringify(p)
  if (new TextEncoder().encode(text).byteLength > 1024) throw Error('存档超过平台限制')
  return text
}
export function message(err: unknown) {
  const e = err as { type?: string; code?: number }
  if (e?.code === 307044) return '请求频繁，请稍后重试'
  if (e?.type === 'not_logged_in') return '请先在哔哩哔哩登录'
  if (e?.type === 'user_denied') return '未获授权，仍可本地游玩'
  if (e?.type === 'unsupported') return '当前环境暂不支持'
  if (e?.type === 'no_permission') return '当前版本未获得权限'
  if (e?.type === 'timeout') return '平台响应超时'
  if (e?.type === 'invalid_param') return '平台未接受当前参数'
  if (e?.type === 'not_found') return '尚未找到作品记录'
  const kind = typeof e?.type === 'string' && /^[a-z_]{2,32}$/.test(e.type) ? e.type : ''
  const number = typeof e?.code === 'number' ? String(e.code) : ''
  const detail = [kind, number].filter(Boolean).join(' / ')
  return '平台暂时不可用' + (detail ? '（' + detail + '）' : '')
}
export function deadline<T>(fn: () => Promise<T>, ms = 4800): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject({ type: 'timeout' }), ms)
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => clearTimeout(timer))
  })
}
export function safeInsets(c: Container): Box {
  const pair = (v: number, limit: number) =>
    Number.isFinite(v) && v > 0 ? Math.min(v, Math.max(0, limit) * 0.42) : 0
  const area = c.safeArea ?? {}
  const { width = 0, height = 0 } = c.viewport ?? {}
  return {
    top: pair(area.top, height),
    bottom: pair(area.bottom, height),
    left: pair(area.left, width),
    right: pair(area.right, width),
  }
}

export interface Hooks {
  profile: () => Profile
  adopt: (p: Profile) => boolean
  viewport: (c: Container) => void
  changed: () => void
  base?: () => number | undefined
  current?: () => boolean
  generation?: () => number
  exclusive?: Exclusive
  recordBase?: (stamp: number) => void
}
export class Toy {
  status = '等待 SDK'
  cloud = '本地存档'
  layout = '浏览器自适应'
  container?: Container
  ready = false
  storage = false
  writable = false
  canSubmit = false
  preview = false
  leaderboard = false
  modeSwitch = false
  conflict: Profile | null = null
  writes = 0
  reads = 0
  private off: (() => void)[] = []
  private epoch = 0
  private loaded = false
  private needsReload = false
  private delayed?: ReturnType<typeof setTimeout>
  private pending = false
  private reading?: Promise<void>
  private writer?: Promise<void>
  private ranks = new Map<number, { at: number; value: Listing }>()
  private submissions = new Map<string, number>()
  private querying = new Map<number, Promise<Listing>>()
  private cooldown = 0
  private api?: ToyApi
  private methods = new Set<string>()
  private base?: number
  constructor(private hooks: Hooks) {
    this.base = hooks.base?.()
  }
  private acknowledge(value: number) {
    this.base = value
    this.hooks.recordBase?.(value)
  }
  private baseRevision() {
    return this.hooks.base ? this.hooks.base() : this.base
  }
  private stale(generation = this.hooks.generation?.()) {
    if (this.hooks.current?.() !== false && this.hooks.generation?.() === generation) return false
    this.loaded = false
    this.needsReload = true
    this.cloud = '其他页面已更新进度 · 返回大厅后核对'
    return true
  }
  async resume() {
    if (!this.needsReload || this.conflict || this.hooks.current?.() === false) return
    this.needsReload = false
    // Never invoke hooks.changed() reentrantly while the sync panel is
    // being closed with Escape. Yield even when there is no in-flight I/O.
    await (this.writer ?? this.reading)
    await this.read()
  }
  private async restore(remote: Profile, revision: number) {
    const apply = () => {
      if (this.hooks.profile().saved !== revision || this.hooks.current?.() === false) return false
      return this.hooks.adopt(remote)
    }
    return this.hooks.exclusive ? this.hooks.exclusive(apply) : apply()
  }
  private async supported(k: keyof ToyApi) {
    if (typeof this.api?.[k] !== 'function') return false
    try {
      return await deadline(() => this.api!.isSupport(k), 1800)
    } catch {
      return false
    }
  }
  async attach(api: ToyApi, local = false, preview = false) {
    if (this.api === api) return
    this.api = api
    this.status = 'SDK 已加载'
    this.ready = true
    if (local) {
      this.cloud = '本机环境 · 仅本地保存'
      this.hooks.changed()
      return
    }
    const keys = [
      'getCloudStorage',
      'setCloudStorage',
      'getRankInfo',
      'getRankList',
      'getMyRank',
      'submitScore',
      'getContainerState',
      'onContainerChange',
      'setContainerMode',
      'onPageClose',
    ] as const
    await Promise.all(
      keys.map(async (k) => {
        if (await this.supported(k)) this.methods.add(k)
      }),
    )
    this.preview = preview
    this.storage = this.methods.has('getCloudStorage')
    this.writable = !preview && this.storage && this.methods.has('setCloudStorage')
    this.canSubmit = !preview && this.methods.has('submitScore')
    this.leaderboard = this.methods.has('getRankList') || this.methods.has('getRankInfo')
    this.modeSwitch = this.methods.has('setContainerMode')
    if (this.methods.has('onContainerChange')) {
      try {
        this.off.push(api.onContainerChange((s) => this.apply(s)))
      } catch {
        this.layout = '浏览器自适应'
      }
    }
    if (this.methods.has('getContainerState')) {
      const rev = this.epoch
      try {
        const state = await deadline(() => api.getContainerState(), 1800)
        if (this.epoch === rev) this.apply(state)
      } catch {
        if (!this.container) this.layout = '浏览器自适应'
      }
    }
    if (this.methods.has('onPageClose')) {
      try {
        this.off.push(api.onPageClose(() => void this.flush()))
      } catch {
        /* Optional notification. */
      }
    }
    this.hooks.changed()
    if (this.storage) await this.read()
    else {
      this.cloud = '平台存档不可用 · 已用本地'
      this.hooks.changed()
    }
  }
  private apply(state: Container) {
    if (!state || !state.safeArea || !state.viewport) return
    this.epoch++
    this.container = state
    this.layout =
      (state.orientation === 'landscape' ? '横屏' : '竖屏') + (state.immersive ? ' · 沉浸' : ' · 标准')
    this.hooks.viewport(state)
    this.hooks.changed()
  }
  async request(mode: Layout) {
    if (!this.api || !this.modeSwitch) return false
    const match = () =>
      this.container &&
      (mode.orientation === 'auto' || mode.orientation === this.container.orientation) &&
      mode.immersive === this.container.immersive
    const version = this.epoch
    await deadline(() => this.api!.setContainerMode(mode))
    if (this.epoch !== version && match()) return true
    if (this.methods.has('getContainerState')) {
      const v = this.epoch
      const update = await deadline(() => this.api!.getContainerState(), 1800)
      if (this.epoch === v) this.apply(update)
    }
    return Boolean(match())
  }
  async read() {
    if (this.reading) return this.reading
    try {
      this.reading = this.pull()
      await this.reading
    } finally {
      this.reading = undefined
    }
  }
  private async pull() {
    if (!this.api || !this.storage || this.writer) return
    this.needsReload = false
    this.loaded = false
    this.cloud = '正在读取云存档'
    this.hooks.changed()
    try {
      const data = await deadline(() => this.api!.getCloudStorage([cloudKey]))
      this.reads++
      const raw = data[cloudKey]
      if (!this.writable) {
        this.cloud = raw ? '已读取 · 预览不覆盖现有存档' : '云端暂无存档 · 仅本地保存'
        this.loaded = true
        return
      }
      const remote = unpack(raw)
      if (raw !== undefined && !remote) {
        this.cloud = '云端格式无法识别，保留两端原档'
        return
      }
      if (this.stale()) return
      const current = this.hooks.profile()
      // Timestamp ordering alone cannot distinguish two edits from a clean restore.
      if (!remote) {
        this.pending = current.saved > 0
      } else if (current.saved === remote.saved && JSON.stringify(current) === JSON.stringify(remote)) {
        this.acknowledge(current.saved)
        this.pending = false
      } else if (
        remote.saved === this.baseRevision() &&
        current.saved !== remote.saved &&
        current.saved > 0
      ) {
        this.pending = true
      } else if (
        (current.saved === 0 || current.saved === this.baseRevision()) &&
        (await this.restore(remote, current.saved))
      ) {
        this.acknowledge(remote.saved)
        this.pending = false
      } else {
        this.conflict = remote
        this.cloud = '两端进度不同，请选择存档'
        return
      }
      this.conflict = null
      this.loaded = true
      this.cloud = remote ? '云存档已读取' : '云端暂无存档'
      if (this.pending) await this.flush()
    } catch (e) {
      this.cloud = message(e) + ' · 本地已保留'
    } finally {
      this.hooks.changed()
    }
  }
  choose(remote: boolean) {
    if (!this.conflict) return false
    if (remote && !this.hooks.adopt(this.conflict)) return false
    this.acknowledge(this.conflict.saved)
    if (!remote) this.hooks.profile().saved = Math.max(this.hooks.profile().saved, this.conflict.saved + 1)
    this.conflict = null
    this.pending = !remote
    this.loaded = true
    this.cloud = remote ? '已使用云存档' : '等待同步'
    this.hooks.changed()
    return true
  }
  changed() {
    this.pending = true
    if (!this.writable || !this.loaded || this.conflict) return
    clearTimeout(this.delayed)
    this.delayed = setTimeout(() => void this.flush(), 660)
  }
  async flush(): Promise<void> {
    clearTimeout(this.delayed)
    if (!this.api || !this.writable || !this.loaded || this.conflict) return
    if (this.writer) return this.writer
    if (!this.pending) return
    this.writer = (async () => {
      this.cloud = '正在同步'
      this.hooks.changed()
      try {
        while (this.pending) {
          // A second device may have advanced since attach or the conflict dialog.
          // Check again even for autosaves and retries after an ambiguous timeout.
          const snapshot = await deadline(() => this.api!.getCloudStorage([cloudKey]))
          this.reads++
          if (this.stale()) return
          const raw = snapshot[cloudKey]
          if (raw !== undefined) {
            const remote = unpack(raw)
            if (!remote) {
              this.loaded = false
              this.cloud = '云端格式无法识别，保留两端原档'
              return
            }
            if (JSON.stringify(this.hooks.profile()) === JSON.stringify(remote)) {
              this.acknowledge(remote.saved)
              this.pending = false
              break
            }
            if (remote.saved !== this.baseRevision()) {
              this.conflict = remote
              this.loaded = false
              this.cloud = '云端已更新，请重新选择存档'
              return
            }
          }
          this.pending = false
          const revision = this.hooks.profile().saved
          const local = this.hooks.generation?.()
          const encoded = encode(this.hooks.profile())
          await deadline(() => this.api!.setCloudStorage({ [cloudKey]: encoded }))
          this.writes++
          if (this.stale(local)) return
          this.acknowledge(revision)
        }
        this.cloud = '云存档已同步'
      } catch (e) {
        this.loaded = false
        this.pending = true
        this.cloud = message(e) + ' · 本地已保留'
      }
    })()
    try {
      await this.writer
    } finally {
      this.writer = undefined
      this.hooks.changed()
    }
  }
  async sync() {
    if (!this.storage || this.conflict) return
    if (!this.writable) return this.read()
    if (this.writer) await this.writer
    const before = this.writes
    await this.read()
    if (this.writes > before && this.loaded) await this.read()
  }
  private validate(board: number) {
    if (!this.api || !this.leaderboard || !Number.isInteger(board) || board < 1 || board > 5)
      throw { type: 'unsupported' }
    if (Date.now() < this.cooldown) throw { code: 307044 }
  }
  async query(board: number, refresh = false): Promise<Listing> {
    this.validate(board)
    const cached = this.ranks.get(board)
    if (
      cached &&
      (board !== 3 || dayNumber(cached.at) === dayNumber()) &&
      Date.now() - cached.at < (refresh ? 4500 : 30000)
    )
      return cached.value
    const inflight = this.querying.get(board)
    if (inflight) return inflight
    const period = board === 3 ? 'day' : 'all'
    const req: Query = { board, period, limit: 20 }
    const task = (async () => {
      let listing: Listing | undefined
      if (this.methods.has('getRankInfo') && (!this.preview || !this.methods.has('getRankList'))) {
        try {
          listing = await deadline(() => this.api!.getRankInfo(req))
        } catch (e) {
          if ((e as { type?: string })?.type !== 'unsupported' || !this.methods.has('getRankList')) throw e
        }
      }
      if (!listing) listing = { list: await deadline(() => this.api!.getRankList(req)) }
      if (this.methods.has('getMyRank')) {
        try {
          listing.mine = await deadline(() => this.api!.getMyRank({ board, period }))
        } catch (e) {
          if ((e as { code?: number })?.code === 307044) this.cooldown = Date.now() + 15000
        }
      }
      this.ranks.set(board, { at: Date.now(), value: listing })
      return listing
    })()
    this.querying.set(board, task)
    try {
      return await task
    } catch (e) {
      if ((e as { code?: number })?.code === 307044) this.cooldown = Date.now() + 15000
      throw e
    } finally {
      this.querying.delete(board)
    }
  }
  async submit(board: number) {
    this.validate(board)
    const score = bests(this.hooks.profile())[board - 1]
    const key = board === 3 ? board + '-' + dayNumber() : String(board)
    if (!this.canSubmit || !Number.isSafeInteger(score) || score <= 0 || score > 16777215)
      throw { type: 'unsupported' }
    if ((this.submissions.get(key) ?? 0) >= score) return score
    try {
      const result = await deadline(() => this.api!.submitScore({ board, score }), 45000)
      this.submissions.set(key, score)
      this.ranks.delete(board)
      return result.score
    } catch (e) {
      if ((e as { code?: number })?.code === 307044) this.cooldown = Date.now() + 15000
      throw e
    }
  }
  dispose() {
    clearTimeout(this.delayed)
    for (const off of this.off.splice(0)) if (typeof off === 'function') off()
  }
}

export const isPreviewPath = (path: string) => /^\/toy\/preview(?:\/|$)/.test(path)
// The creator portal's phone mock-up overlays a status row and a capsule.
// It is still a Web preview, without native getContainerState support.
export function isPhoneMock(path: string, search: string) {
  return isPreviewPath(path) && new URLSearchParams(search).get('mobile') === '1'
}
export function connectToy(toy: Toy) {
  const sdk = document.querySelector<HTMLScriptElement>('script[src*="toy-sdk.js"]')
  const boot = () => {
    if (!window.toy) {
      toy.status = 'SDK 未连接'
      return
    }
    const isLocal =
      location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '[::1]'
    void toy.attach(window.toy, isLocal, isPreviewPath(location.pathname))
  }
  if (window.toy) boot()
  else {
    sdk?.addEventListener('load', boot, { once: true })
    sdk?.addEventListener(
      'error',
      () => {
        toy.status = 'SDK 未连接'
      },
      { once: true },
    )
    setTimeout(() => {
      if (!toy.ready) boot()
    }, 4200)
  }
}

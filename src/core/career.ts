import { modes, type State, type Mode } from './arena'
import { fields } from './maps'
import type { Profile } from './profile'
import { salvageGoods, valueOf } from './operations'
import { clamp } from './math'

export const chapters: { title: string; body: string; goal: string; mode: Mode; map: number }[] = [
  {
    title: '一封未寄出的信',
    body: '港口整夜停电，巡防队收到一段断续的求救声。先通过航校的靶标测试，拿回出勤资格。',
    goal: '完成海岸靶场',
    mode: 'range',
    map: 0,
  },
  {
    title: '退潮线',
    body: '一座浮桥在风暴中断裂。桥下的应急箱内装有修复电台所需的零件。搜到物资，赶在海水倒灌前离开。',
    goal: '从浮桥货场成功撤离',
    mode: 'salvage',
    map: 0,
  },
  {
    title: '峡谷回声',
    body: '电台恢复，信号却指向了早已停工的矿场。穿过风沙，赢下驿站的封锁战。',
    goal: '赢得红沙驿站双人协同',
    mode: 'pairs',
    map: 1,
  },
  {
    title: '极夜灯火',
    body: '失联船队被浮冰包围。夺回雷达站的信标，把它们引回安全航道。',
    goal: '赢得蓝冰雷达站信标争夺',
    mode: 'zone',
    map: 2,
  },
  {
    title: '回到风港',
    body: '最后一艘补给船即将靠岸。用特技掩护队友，守住港口，为失联的船员点亮归航灯。',
    goal: '赢得十七码头特遣对决',
    mode: 'skills',
    map: 0,
  },
]
export const upgrades = [
  { title: '扩容背包', body: '额外携带一件货物', cost: 55 },
  { title: '救护装备', body: '增加一份急救包和 10 点护甲', cost: 70 },
  { title: '防潮保管箱', body: '失利时额外保留一件物资', cost: 90 },
]
export function dayNumber(at = Date.now()) {
  return Math.floor((at + 8 * 3600000) / 86400000)
}
// Compact, nonidentifying summaries share the same 1024-byte cloud record.
export type Sortie = [
  mode: Mode,
  map: number,
  outcome: number,
  online: number,
  seconds: number,
  kills: number,
  deaths: number,
  accuracy: number,
  damage: number,
  score: number,
]
export function sortie(s: State, id: number, score: number, online: boolean): Sortie {
  const me = s.actors[id]
  return [
    s.options.mode,
    s.options.map,
    s.winner === -1 ? 2 : Number(s.winner === me.team),
    Number(online),
    Math.round(s.elapsed),
    me.kills,
    me.deaths,
    me.shots ? Math.round((100 * me.hits) / me.shots) : -1,
    me.dealt,
    score,
  ]
}
function isSortie(row: unknown): row is Sortie {
  if (!Array.isArray(row) || row.length !== 10 || typeof row[0] !== 'string' || !Object.hasOwn(modes, row[0]))
    return false
  return (
    row.slice(1).every((x, i) => Number.isSafeInteger(x) && x >= (i === 6 ? -1 : 0) && x <= 9999999) &&
    row[1] < fields.length &&
    row[2] <= 2 &&
    row[3] <= 1 &&
    row[7] <= 100
  )
}
export function careerStart() {
  return {
    trained: false,
    recent: [] as Sortie[],
    day: dayNumber(),
    chapter: 0,
    exits: 0,
    cups: 0,
    stash: [0, 0, 0, 0, 0, 0],
    upgrades: [0, 0, 0],
    skill: 0,
    claims: 0,
    daily: [0, 0, 0],
    elo: 1000,
    ranked: 0,
    dailyBest: 0,
    haulBest: 0,
    rangeBest: 0,
  }
}
export type Career = ReturnType<typeof careerStart>
export function loadCareer(data: unknown) {
  const c = careerStart()
  if (!data || typeof data !== 'object') return c
  const v = data as Career
  c.trained = v.trained === true
  if (Array.isArray(v.recent)) c.recent = v.recent.filter(isSortie).slice(0, 3)
  for (const k of [
    'day',
    'exits',
    'cups',
    'claims',
    'elo',
    'ranked',
    'dailyBest',
    'haulBest',
    'rangeBest',
  ] as const) {
    if (Number.isSafeInteger(v[k]) && v[k] >= 0) c[k] = v[k]
  }
  for (const k of ['chapter', 'skill'] as const)
    if (Number.isSafeInteger(v[k])) c[k] = clamp(v[k], 0, k === 'skill' ? 2 : chapters.length)
  for (const k of ['daily', 'stash', 'upgrades'] as const) {
    if (!Array.isArray(v[k])) continue
    for (let n = 0; n < c[k].length; n++)
      if (Number.isSafeInteger(v[k][n])) c[k][n] = clamp(v[k][n], 0, k === 'upgrades' ? 3 : 99999)
  }
  return c
}
export function rollover(c: Career, at = Date.now()) {
  const day = dayNumber(at)
  if (day !== c.day) {
    c.day = day
    c.claims = 0
    c.daily.fill(0)
    c.dailyBest = 0
  }
}
export function contracts(c: Career) {
  return [
    { label: '完成对局', goal: 2, pay: 35 },
    { label: '累计击倒', goal: 8, pay: 45 },
    { label: '完成每日挑战', goal: 1, pay: 60 },
  ].map((job, id) => ({
    ...job,
    progress: Math.min(c.daily[id], job.goal),
    claimed: !!(c.claims & (1 << id)),
  }))
}
export function claimDaily(p: Profile, id: number) {
  rollover(p.career)
  const job = contracts(p.career)[id]
  if (!job || job.claimed || job.progress < job.goal) return false
  p.career.claims |= 1 << id
  p.credits += job.pay
  return true
}
export function upgrade(p: Profile, id: number) {
  const def = upgrades[id],
    n = p.career.upgrades[id]
  if (!def || n >= 3 || p.credits < def.cost * (n + 1)) return false
  p.career.upgrades[id]++
  p.credits -= def.cost * (n + 1)
  return true
}
export function sell(p: Profile, id: number) {
  const count = p.career.stash[id]
  if (!salvageGoods[id] || !count) return 0
  const value = count * salvageGoods[id].value
  p.credits += value
  p.career.stash[id] = 0
  return value
}
export function secured(s: State) {
  const m = s.salvage
  if (!m) return []
  return m.safe || m.extracted ? m.bag : m.bag.slice(0, m.protectedSlots)
}
export function applyRating(c: Career, win: boolean) {
  const delta = win ? Math.min(20000 - c.elo, 23) : -Math.min(c.elo, 17)
  c.elo += delta
  c.ranked++
  return delta
}
export function settle(p: Profile, s: State, id: number, points: number, online = false) {
  const c = p.career,
    me = s.actors[id],
    win = s.winner === me.team
  rollover(c)
  if (!s.forfeit || s.actors.some((a) => a.dealt > 0)) {
    c.recent.unshift(sortie(s, id, points, online))
    c.recent.length = Math.min(3, c.recent.length)
  }
  c.daily[0]++
  c.daily[1] += me.kills
  if (s.options.daily && s.options.daily === c.day && win) {
    c.daily[2]++
    c.dailyBest = Math.max(c.dailyBest, points)
  }
  if (win && s.options.chapter === c.chapter && chapters[c.chapter]?.mode === s.options.mode) c.chapter++
  if (win && s.salvage) {
    c.exits++
    c.haulBest = Math.max(c.haulBest, valueOf(secured(s)))
  }
  if (win && s.options.mode === 'range')
    c.rangeBest = Math.max(c.rangeBest, Math.max(1, 120000 - Math.round(s.elapsed * 1000)))
  if (win && s.cup) c.cups++
  for (const i of secured(s)) c.stash[i]++
  let delta = 0
  if (online && s.options.ranked && s.winner >= 0 && (!s.forfeit || s.actors.some((a) => a.dealt > 0)))
    delta = applyRating(c, win)
  return { delta, value: valueOf(secured(s)) }
}
export const rankTitle = (elo: number) =>
  elo >= 1700 ? '舰长' : elo >= 1450 ? '领航员' : elo >= 1250 ? '舵手' : elo >= 1100 ? '水手长' : '水手'

import { withSaveLock, type Exclusive } from './storage'
import { careerStart, loadCareer, type Career } from './career'
import { defaultLook, type Preferences } from './settings'
import { guns, patterns, primary, secondaries, skins } from './gear'
import { type State, spreadScore, training } from './arena'
export interface Profile {
  version: 1
  saved: number
  credits: number
  xp: number
  matches: number
  wins: number
  kills: number
  best: number
  accuracy: number
  skin: number
  pattern: number
  ownedSkins: number
  ownedPaint: number
  weapon: number
  sidearm: number
  optic: number
  prefs: Preferences
  intro: boolean
  career: Career
}
export const initial = (): Profile => ({
  version: 1,
  saved: 0,
  credits: 100,
  xp: 0,
  matches: 0,
  wins: 0,
  kills: 0,
  best: 0,
  accuracy: 0,
  skin: 0,
  pattern: 0,
  ownedSkins: 1,
  ownedPaint: 1,
  weapon: 0,
  sidearm: 1,
  optic: 1,
  prefs: defaultLook(),
  intro: false,
  career: careerStart(),
})
export const storageKey = 'windport_v1'
export function unpack(raw: string | null): Profile | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw)
    if (data?.version !== 1 || !data.prefs || !Number.isSafeInteger(data.saved) || data.saved < 0) return null
    const profile = initial()
    for (const key of [
      'credits',
      'xp',
      'matches',
      'wins',
      'kills',
      'best',
      'accuracy',
      'ownedSkins',
      'ownedPaint',
      'saved',
    ] as const) {
      if (Number.isSafeInteger(data[key]) && data[key] >= 0) profile[key] = data[key]
    }
    profile.ownedSkins |= 1
    profile.ownedPaint |= 1
    profile.intro = data.intro === true
    profile.career = loadCareer(data.career)
    if (primary.includes(data.weapon)) profile.weapon = data.weapon
    if (secondaries.includes(data.sidearm)) profile.sidearm = data.sidearm
    if (Number.isInteger(data.optic) && data.optic >= 0 && data.optic <= 6) profile.optic = data.optic
    if (Number.isInteger(data.skin) && skins[data.skin] && profile.ownedSkins & (1 << data.skin))
      profile.skin = data.skin
    if (Number.isInteger(data.pattern) && patterns[data.pattern] && profile.ownedPaint & (1 << data.pattern))
      profile.pattern = data.pattern
    const p = profile.prefs
    for (const k of [
      'shake',
      'third',
      'muted',
      'music',
      'fps',
      'autoFire',
      'assist',
      'invert',
      'leftFire',
    ] as const)
      if (typeof data.prefs[k] === 'boolean') p[k] = data.prefs[k]
    for (const [k, min, max] of [
      ['fov', 55, 92],
      ['sensitivity', 0.3, 2.5],
      ['volume', 0, 1],
      ['musicVolume', 0, 1],
      ['reticle', 0, 3],
      ['touchSize', 0.85, 1.35],
    ] as const) {
      const v = data.prefs[k]
      if (typeof v === 'number' && v >= min && v <= max) p[k] = k === 'reticle' ? Math.round(v) : v
    }
    if (['low', 'high', 'auto'].includes(data.prefs.quality)) p.quality = data.prefs.quality
    if (['auto', 'touch', 'keys'].includes(data.prefs.input)) p.input = data.prefs.input
    return profile
  } catch {
    return null
  }
}
export function openProgress(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage,
  exclusive: Exclusive = withSaveLock,
) {
  let last: string | null = null
  let base: number | undefined
  let generation = 0
  let damaged = false
  const profile = initial()
  function install(value: Profile, stamp?: number) {
    // Controls, the renderer and the mixer hold the original references.
    const prefs = Object.assign(profile.prefs, value.prefs)
    Object.assign(profile, value, { prefs })
    base = stamp
  }
  function refresh() {
    try {
      const raw = getStorage().getItem(storageKey)
      if (raw === last) return false
      last = raw
      generation++
      damaged = false
      // A cleared storage area can be rebuilt on the next deliberate edit.
      if (!raw) return false
      const value = unpack(raw)
      if (!value) {
        damaged = true
        return false
      }
      const stamp = JSON.parse(raw).syncBase
      install(value, Number.isSafeInteger(stamp) && stamp >= 0 ? stamp : undefined)
      return true
    } catch {
      return false
    }
  }
  refresh()
  function current() {
    try {
      return getStorage().getItem(storageKey) === last
    } catch {
      // Local storage can be disabled while the SDK still works.
      return true
    }
  }
  function write(value: Profile) {
    try {
      if (!current()) return false
      const storage = getStorage()
      if (damaged && last) {
        // Keep the original bytes before restoring from the cloud or starting
        // a fresh save. An existing backup must not be silently replaced.
        const key = storageKey + '_backup'
        const first = storage.getItem(key)
        const backup = first === null || first === last ? key : key + '_' + Date.now()
        const old = storage.getItem(backup)
        if (old !== null && old !== last) return false
        if (old === null) storage.setItem(backup, last)
        if (storage.getItem(backup) !== last || !current()) return false
      }
      const serialized = JSON.stringify({ ...value, syncBase: base })
      storage.setItem(storageKey, serialized)
      damaged = false
      last = serialized
      return true
    } catch {
      return false
    }
  }
  return {
    profile,
    current,
    refresh,
    exclusive,
    base: () => base,
    generation: () => generation,
    recordBase(value: number) {
      if (!current()) return
      base = value
      const snapshot = last
      if (!snapshot || damaged) return
      // A late SDK response can update the base of the exact local snapshot
      // only. Never persist unrelated in-flight input, e.g. a live volume slider.
      void exclusive(() => {
        if (snapshot === last && base === value && current()) write(JSON.parse(snapshot))
      })
    },
    edit(apply: (p: Profile) => boolean | void) {
      return exclusive(() => {
        refresh()
        if (apply(profile) === false) return 'skipped' as const
        profile.saved = Math.max(Date.now(), profile.saved + 1)
        return write(profile) ? ('saved' as const) : ('memory' as const)
      })
    },
    adopt(remote: Profile) {
      if (!current()) return false
      install(remote, remote.saved)
      generation++
      write(profile)
      return true
    },
  }
}
export function award(p: Profile, s: State, id: number) {
  const a = s.actors[id],
    win = s.winner === a.team
  const points = spreadScore(s, id),
    credits = training(s.options.mode)
      ? 5 + Math.min(a.kills, 12)
      : 15 + (win ? 30 : 0) + Math.min(35, a.kills * 3)
  const xp = Math.ceil(points / 10)
  p.matches++
  if (win) p.wins++
  p.credits += credits
  p.xp += xp
  p.kills += a.kills
  p.accuracy = Math.round((100 * a.hits) / Math.max(1, a.shots))
  p.best = Math.max(p.best, points)
  return { win, credits, points, xp, gun: guns[a.gear[0].gun].name }
}
export function unlock(p: Profile, type: 'pattern' | 'skin', id: number) {
  const key = type === 'skin' ? 'ownedSkins' : 'ownedPaint'
  const opt = type === 'skin' ? skins[id] : patterns[id]
  if (!opt) return false
  const own = p[key] & (1 << id)
  if (!own) {
    if (p.credits < opt.cost) return false
    p.credits -= opt.cost
    p[key] |= 1 << id
  }
  p[type] = id
  return true
}
export const level = (p: Profile) => Math.floor(p.xp / 250) + 1

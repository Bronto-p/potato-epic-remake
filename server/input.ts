import type { ClientMessage, Loadout, Selection } from '../src/core/protocol'
import { roomModes } from '../src/core/protocol'
import { primary, secondaries, skins } from '../src/core/gear'
import { clamp, wrap } from '../src/core/math'
import { idle } from '../src/core/physics'

function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
function loadout(v: unknown): v is Loadout {
  return (
    record(v) &&
    primary.includes(v.weapon as number) &&
    secondaries.includes(v.sidearm as number) &&
    typeof v.skin === 'number' &&
    Number.isInteger(v.skin) &&
    v.skin >= 0 &&
    v.skin < skins.length &&
    (v.rating === undefined ||
      (typeof v.rating === 'number' &&
        Number.isSafeInteger(v.rating) &&
        v.rating >= 0 &&
        v.rating <= 20000)) &&
    (v.skill === undefined || v.skill === 0 || v.skill === 1 || v.skill === 2)
  )
}
function selection(v: unknown): v is Selection {
  return (
    record(v) &&
    typeof v.mode === 'string' &&
    roomModes.some((k) => k === v.mode) &&
    typeof v.map === 'number' &&
    Number.isInteger(v.map) &&
    v.map >= 0 &&
    (v.difficulty === undefined || v.difficulty === 0 || v.difficulty === 1 || v.difficulty === 2) &&
    v.map < (v.mode === 'salvage' ? 4 : 3)
  )
}
export function readMessage(text: string): ClientMessage | null {
  let m: unknown
  try {
    m = JSON.parse(text)
  } catch {
    return null
  }
  if (!record(m)) return null
  switch (m.kind) {
    case 'create':
    case 'find':
      return selection(m.game) && loadout(m.kit)
        ? {
            kind: m.kind,
            game: {
              mode: m.game.mode,
              map: m.game.map,
              difficulty: m.game.mode === 'salvage' ? (m.game.difficulty ?? 0) : 1,
              full: m.kind === 'find' && m.game.mode !== 'duel' && m.game.full === true,
              ranked:
                m.kind === 'find' &&
                m.game.ranked === true &&
                (m.game.mode === 'duel' || m.game.mode === 'pairs'),
            },
            kit: m.kit,
          }
        : null
    case 'join':
      return typeof m.code === 'string' && /^\d{6}$/.test(m.code) && loadout(m.kit)
        ? { kind: m.kind, code: m.code, kit: m.kit }
        : null
    case 'restore':
      return typeof m.code === 'string' &&
        /^\d{6}$/.test(m.code) &&
        typeof m.token === 'string' &&
        /^[0-9a-f]{48}$/.test(m.token)
        ? { kind: 'restore', code: m.code, token: m.token }
        : null
    case 'buy':
      return typeof m.sku === 'number' && Number.isInteger(m.sku) && m.sku >= 0 && m.sku < 6
        ? { kind: 'buy', sku: m.sku }
        : null
    case 'start':
    case 'leave':
      return { kind: m.kind }
    case 'ready':
      return typeof m.value === 'boolean' ? { kind: m.kind, value: m.value } : null
    case 'ping':
      return typeof m.time === 'number' && Number.isFinite(m.time) ? { kind: 'ping', time: m.time } : null
    case 'input': {
      const p = m.input
      if (!record(p) || typeof m.seq !== 'number' || !Number.isSafeInteger(m.seq) || m.seq < 0) return null
      const i = idle()
      for (const k of ['yaw', 'pitch', 'x', 'f', 'lean', 'slot'] as const) {
        const v = p[k]
        if (typeof v !== 'number' || !Number.isFinite(v)) return null
        i[k] = v
      }
      if (!Number.isInteger(i.slot) || i.slot < -1 || i.slot > 2) return null
      i.yaw = wrap(i.yaw)
      i.pitch = clamp(i.pitch, -1.43, 1.43)
      for (const k of ['x', 'f', 'lean'] as const) i[k] = clamp(i[k], -1, 1)
      for (const k of ['walk', 'jump', 'reload', 'crouch', 'fire', 'ads', 'use', 'heal'] as const)
        i[k] = p[k] === true
      return { kind: 'input', seq: m.seq, input: i }
    }
    default:
      return null
  }
}

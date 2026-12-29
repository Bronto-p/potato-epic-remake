import type { Controls } from './physics'
import type { GameEvent, Mode, State } from './arena'

export const roomModes = ['duel', 'pairs', 'rush', 'team', 'zone'] as const satisfies readonly Mode[]
export type RoomMode = (typeof roomModes)[number]
export type Loadout = { weapon: number; sidearm: number; skin: number }
export type Selection = { mode: RoomMode; map: number }
export type ClientMessage =
  | { kind: 'create' | 'find'; game: Selection; kit: Loadout }
  | { kind: 'join'; code: string; kit: Loadout }
  | { kind: 'restore'; code: string; token: string }
  | { kind: 'ready'; value: boolean }
  | { kind: 'start' | 'leave' }
  | { kind: 'input'; seq: number; input: Controls }
  | { kind: 'ping'; time: number }

export type Lobby = {
  kind: 'lobby'
  code: string
  game: Selection
  publicMatch: boolean
  members: { ready: boolean; online: boolean; skin: number }[]
}
export type Frame = { kind: 'frame'; serial: number; state: State; events: GameEvent[]; offline: number[] }
export type ServerMessage =
  | { kind: 'welcome'; code: string; token: string; id: number }
  | { kind: 'notice'; message: string }
  | { kind: 'failed'; message: string }
  | { kind: 'pong'; time: number }
  | Lobby
  | Frame
export const roomPort = 17827
export const holdSeconds = 25

import type { Actor } from './physics'
import type { Frame, ServerMessage } from './protocol'

export const frameProtocol = 'windport.frames.v1'

// A self-contained lossless row per actor. Schema order is part of v1.
// New actors always carry a full loadout, even on the first frame after reconnect.
const fields = [
  'id',
  'name',
  'team',
  'bot',
  'skin',
  'x',
  'y',
  'z',
  'vx',
  'vy',
  'vz',
  'yaw',
  'pitch',
  'lean',
  'low',
  'grounded',
  'slide',
  'slideDelay',
  'hp',
  'armor',
  'dead',
  'invuln',
  'slot',
  'reload',
  'switchTime',
  'cool',
  'ads',
  'kick',
  'using',
  'fireHeld',
  'jumpHeld',
  'crouchHeld',
  'shots',
  'hits',
  'kills',
  'deaths',
  'dealt',
  'score',
  'step',
] as const satisfies readonly (keyof Actor)[]
type Value = Actor[(typeof fields)[number]]
type Row = (Value | number[])[]
const gearSize = 9

function packActor(actor: Actor) {
  const row: Row = fields.map((k) => actor[k])
  const kit: number[] = []
  for (const mag of actor.gear) kit.push(mag.gun, mag.left, mag.stock)
  row.push(kit)
  return row
}
function unpackActor(row: Row, i: number): Actor {
  const kit = row[fields.length]
  if (
    !Array.isArray(row) ||
    row.length !== fields.length + 1 ||
    row[0] !== i ||
    !Array.isArray(kit) ||
    kit.length !== gearSize
  )
    throw Error('无效的联机快照')
  const data = {} as Record<(typeof fields)[number], Value>
  for (let n = 0; n < fields.length; n++) data[fields[n]] = row[n] as Value
  const gear = []
  for (let k = 0; k < kit.length; k += 3) gear.push({ gun: kit[k], left: kit[k + 1], stock: kit[k + 2] })
  return { ...(data as Pick<Actor, (typeof fields)[number]>), gear }
}

export function compactFrame(packet: Frame) {
  return JSON.stringify({
    ...packet,
    kind: 'actors.v1',
    state: { ...packet.state, actors: packet.state.actors.map(packActor) },
  })
}
export function parsePacket(text: string): ServerMessage {
  const packet = JSON.parse(text)
  if (packet.kind === 'actors.v1') {
    packet.kind = 'frame'
    packet.state.actors = packet.state.actors.map(unpackActor)
  }
  return packet
}

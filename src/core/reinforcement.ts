import { type Field, isSolid, point } from './maps'
import { type Actor } from './physics'
import { type Point, flat, wrap } from './math'
import { sight } from './nav'

// Round starts use the authored formation. For continuous play, select a
// clear route back into the fight instead of returning to the same crossfire.
export function returnPoint(
  field: Field,
  broken: number[],
  players: Actor[],
  player: Actor,
  freeForAll: boolean,
) {
  const sign = player.team === 0 ? 1 : -1
  const candidates: Point[] = field.spawns.filter((p) => freeForAll || sign * p.z > 0)
  if (freeForAll) {
    for (const side of [-1, 1]) {
      const x = side * (field.width * 0.5 - 3)
      candidates.push(point(x, 0), point(x, -field.length * 0.23), point(x, field.length * 0.23))
    }
  }
  for (const end of freeForAll ? [1, -1] : [sign]) {
    for (const side of [-1, 1]) {
      candidates.push(point(side * (field.width * 0.5 - 3.35), end * (field.length * 0.5 - 2.7)))
      candidates.push(point(side * (field.width * 0.5 - 7), end * (field.length * 0.5 - 4.45)))
    }
  }
  let best = candidates[0],
    bestRisk = Infinity
  for (const p of candidates) {
    if (isSolid(field, broken, p, 1.84, 0.57)) continue
    const probe = { ...player, ...p, low: 0, lean: 0 }
    let risk = Math.max(0, 7 - flat(player, p)) * 1.6
    let nearest = 22
    for (const other of players) {
      if (other.hp <= 0 || other.id === player.id) continue
      const distance = flat(other, p)
      if (distance < 1.5) risk += 200
      if (other.team === player.team) {
        risk += Math.max(0, 3.5 - distance) * 2.4
        continue
      }
      nearest = Math.min(nearest, distance)
      if (!sight(field, broken, other, probe)) continue
      const angle = Math.abs(wrap(Math.atan2(p.x - other.x, other.z - p.z) - other.yaw))
      risk += 6 + Math.max(0, 1 - angle / 0.38) * 24
    }
    risk += (22 - nearest) * 0.57
    if (freeForAll) risk += Math.max(0, 8 - nearest) * 8
    if (risk < bestRisk) {
      bestRisk = risk
      best = p
    }
  }
  return best
}

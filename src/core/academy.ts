import { flat } from './math'
import type { Actor } from './physics'
import { displayCode, type Device } from './bindings'

// The range remains a real match. The coach only observes completed actions.
// Checking all tasks each tick lets an experienced player do them in any order.
export class FlightSchool {
  private origin
  private rounds: number[]
  private maxRounds: number[]
  private achieved = [false, false, false, false, false]
  constructor(actor: Actor) {
    this.origin = { x: actor.x, y: actor.y, z: actor.z }
    this.rounds = actor.gear.map((m) => m.left)
    this.maxRounds = [...this.rounds]
  }
  get count() {
    return this.achieved.filter(Boolean).length
  }
  get complete() {
    return this.count === this.achieved.length
  }
  observe(a: Actor) {
    this.achieved[0] ||= flat(a, this.origin) >= 0.85
    this.achieved[1] ||= a.ads >= 0.78
    this.achieved[2] ||= a.hits > 0
    for (let i = 0; i < 2; i++) {
      this.achieved[3] ||= a.gear[i].left > this.rounds[i]
      this.rounds[i] = a.gear[i].left
    }
    this.achieved[4] ||= a.slot === 1 && a.switchTime <= 0
  }
  prompt(a: Actor, device: Device, touch: boolean) {
    const next = this.achieved.indexOf(false)
    if (next < 0) return '教学完成 · 击倒 12 个目标'
    const keys = device.keys
    const hint = [
      touch ? '推动左摇杆，移动一米' : displayCode(keys.KeyW) + ' 前进一米',
      touch ? '轻触准星键开镜' : '右键或 ' + displayCode(keys.KeyL) + ' 开镜',
      touch ? '瞄准并击中标靶' : '瞄准标靶，左键或 ' + displayCode(keys.KeyK) + ' 开火',
      a.reload > 0
        ? '等换弹完成'
        : a.slot === 2
          ? '切回主武器装填'
          : (a.gear[a.slot].left === this.maxRounds[a.slot] ? '先开火，' : '') +
            (touch ? '轻触换弹键' : '按 ' + displayCode(keys.KeyR) + ' 换弹'),
      touch ? '轻触底栏第二把武器' : '按 2 切换副武器',
    ][next]
    return '教学 ' + this.count + ' / 5　' + hint
  }
}

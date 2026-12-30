// Plays whole matches through real keyboard events. Not part of the build.
// Usage in dev/wall.html: (await import('/dev/play.js')).play(frames_, ['duel', 'zone', ...])
import { sight } from '/src/core/nav.ts'
import { fields } from '/src/core/maps.ts'
import { routeTarget } from '/src/ui/hud.ts'
import { wrap, flat } from '/src/core/math.ts'
import { eye } from '/src/core/physics.ts'

export const log = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export function play(frames, modes) {
  const queue = [...modes]
  return Promise.all(frames.map((f) => worker(f, queue)))
}
const parent = { rush: 'team', zone: 'team', breach: 'team', skills: 'duel', pairs: 'duel' }
// A hidden tab gets almost no animation frames. Feed 30 a second of game time,
// as fast as the machine can draw them.
export function hurry(w, live = false) {
  let queue = [],
    t = w.performance.now()
  const { port1, port2 } = new MessageChannel()
  w.requestAnimationFrame = (cb) => (queue.push(cb), queue.length)
  port1.onmessage = () => {
    if (live && w.performance.now() - t < 16) return setTimeout(() => port2.postMessage(0), 2)
    t = live ? w.performance.now() : t + 33
    const now = queue
    queue = []
    for (const cb of now)
      try {
        cb(t)
      } catch (e) {
        log.push('FRAME ' + e.stack.slice(0, 900))
      }
    port2.postMessage(0)
  }
  port2.postMessage(0)
}
async function worker(f, queue) {
  const w = f.contentWindow
  hurry(w)
  w.addEventListener('error', (e) => log.push('ERROR ' + e.message))
  w.addEventListener('unhandledrejection', (e) => log.push('REJECT ' + e.reason))
  const err = w.console.error
  w.console.error = (...a) => (log.push('CONSOLE ' + a.join(' ').slice(0, 200)), err(...a))
  while (queue.length) {
    const mode = queue.shift()
    log.push(await match(f, mode).catch((e) => mode + ' CRASH ' + e.stack.slice(0, 300)))
  }
}
async function match(f, mode) {
  const w = f.contentWindow,
    d = f.contentDocument
  const click = async (a) => {
    const el = d.querySelector(`[data-act="${a}"]`)
    if (!el) throw Error('no button ' + a)
    el.click()
    await sleep(250)
  }
  if (!d.querySelector('.home')) await click('home')
  if (parent[mode]) await click('mode-' + parent[mode])
  await click('mode-' + mode)
  await click('start')
  const held = new Set()
  const key = (code, on) => {
    if (on === held.has(code)) return
    held[on ? 'add' : 'delete'](code)
    w.dispatchEvent(new w.KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }))
  }
  const began = performance.now()
  let stuck = 0,
    last = { x: 0, z: 0 },
    jammed = 0,
    slowest = 0,
    count = 0
  for (;;) {
    const t0 = performance.now()
    await new Promise((r) => w.requestAnimationFrame(r))
    slowest = Math.max(slowest, performance.now() - t0)
    count++
    const game = w.match()
    if (!game || d.querySelector('.end')) break
    if (count > 20000) return mode + ' TIMEOUT'
    const s = game.state,
      me = s.actors[0]
    if (s.bomb && s.phase === 'count') d.querySelector('[data-act="buy-1"]:not(.owned)')?.click()
    if (me.hp <= 0 || s.phase !== 'active') {
      for (const k of [...held]) key(k, false)
      continue
    }
    const foes = s.actors.filter((a) => a.team !== me.team && a.hp > 0)
    const seen = foes
      .filter((a) => sight(game.field, s.broken, me, a))
      .sort((a, b) => flat(a, me) - flat(b, me))[0]
    let goal = routeTarget(s, me)
    let use = false
    if (s.bomb) {
      goal = s.bomb.planted ? s.bomb.device : s.bomb.sites[0]
      use = flat(goal, me) < 1.6
    } else if (s.salvage) use = !!goal && flat(goal, me) < 1.7
    else if (mode === 'skills') use = Math.sin(count / 40) > 0.95
    goal ??= foes.sort((a, b) => flat(a, me) - flat(b, me))[0]
    const next = mode === 'range' ? undefined : goal && game.nav.next(me, goal)
    const face = seen ?? next
    let off = 0
    if (face) {
      const o = eye(me)
      off = wrap(Math.atan2(face.x - me.x, me.z - face.z) - me.yaw)
      const tilt = seen ? Math.atan2(seen.y + 1.25 - o.y, flat(seen, me)) - me.pitch : -me.pitch
      key('ArrowLeft', off < -0.03)
      key('ArrowRight', off > 0.03)
      key('ArrowUp', tilt > 0.03)
      key('ArrowDown', tilt < -0.03)
    }
    key('KeyK', !!seen && Math.abs(off) < 0.09 && Math.floor(count / 5) % 3 > 0)
    key('KeyR', !seen && me.gear[me.slot].left < 8)
    const arrived = goal && flat(goal, me) < 1.3 && (s.salvage || s.bomb || mode === 'zone')
    key('KeyF', use)
    key('KeyW', !!next && !arrived && !seen && Math.abs(off) < 0.7)
    if (seen && mode !== 'range') key(count % 120 < 60 ? 'KeyA' : 'KeyD', true), key(count % 120 < 60 ? 'KeyD' : 'KeyA', false)
    else key('KeyA', false), key('KeyD', jammed > 0)
    jammed = Math.max(0, jammed - 1)
    if (held.has('KeyW') && Math.hypot(me.x - last.x, me.z - last.z) < 0.004) stuck++
    else stuck = Math.max(0, stuck - 2)
    if (stuck > 40) (jammed = 30), (stuck = 0)
    last = { x: me.x, z: me.z }
  }
  for (const k of [...held]) key(k, false)
  await sleep(600)
  const title = d.querySelector('.end h2')?.textContent ?? '?'
  const secs = Math.round((performance.now() - began) / 1000)
  return `${mode} ${f.width}x${f.height}: ${title} ${d.querySelector('.finish > strong')?.textContent} ${secs}s ${Math.round(count / 30)}s of play ${d.querySelector('.strip-stats')?.textContent}`
}

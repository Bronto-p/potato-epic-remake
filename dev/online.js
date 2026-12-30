// Two windows, one room on the local server, a whole duel. Not part of the build.
import { sight } from '/src/core/nav.ts'
import { wrap, flat } from '/src/core/math.ts'
import { fields } from '/src/core/maps.ts'
import { Navigator } from '/src/core/nav.ts'
export async function pair(a, b, log, mode = 'duel') {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const q = (f, s) => f.contentDocument.querySelector(s)
  const click = (f, act) => {
    const el = q(f, `[data-act="${act}"]`)
    if (!el || el.disabled) throw Error('cannot press ' + act + ' in ' + f.contentDocument.body.innerText.slice(0, 200))
    el.click()
  }
  const until = async (fn, what) => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return
      await sleep(60)
    }
    throw Error('never: ' + what)
  }
  for (const f of [a, b]) if (!q(f, '.home')) click(f, 'home')
  for (const f of [a, b]) click(f, 'friends')
  const sel = q(a, '#room-mode')
  sel.value = mode
  sel.dispatchEvent(new a.contentWindow.Event('change', { bubbles: true }))
  click(a, 'create')
  await until(() => q(a, '.invite-code'), 'room code')
  const code = q(a, '.invite-code').textContent
  q(b, '#room-code').value = code
  click(b, 'join')
  await until(() => q(b, '[data-act="ready"]'), 'joined')
  if (q(a, '[data-act="ready"]')) click(a, 'ready')
  click(b, 'ready')
  await until(() => q(a, '[data-act="launch"]:not([disabled])'), 'both ready')
  click(a, 'launch')
  await until(() => a.contentWindow.match() && b.contentWindow.match(), 'match')
  log.push('room ' + code + ' started ' + mode)
  const drive = async (f, id) => {
    const w = f.contentWindow,
      held = new Set()
    const key = (code, on) => {
      if (on === held.has(code)) return
      held[on ? 'add' : 'delete'](code)
      w.dispatchEvent(new w.KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }))
    }
    let nav
    for (let n = 0; !q(f, '.end') && n < 40000; n++) {
      await new Promise((r) => w.requestAnimationFrame(r))
      const s = w.match()?.state
      if (!s) continue
      const field = fields[s.options.map]
      nav ??= new Navigator(field)
      const me = s.actors[id],
        foe = s.actors.filter((x) => x.team !== me.team && x.hp > 0).sort((x, y) => flat(x, me) - flat(y, me))[0]
      if (s.phase !== 'active' || !foe || me.hp <= 0) {
        for (const k of [...held]) key(k, false)
        continue
      }
      const seen = sight(field, s.broken, me, foe)
      const to = seen ? foe : nav.next(me, foe)
      const off = wrap(Math.atan2(to.x - me.x, me.z - to.z) - me.yaw)
      key('ArrowLeft', off < -0.03)
      key('ArrowRight', off > 0.03)
      key('KeyK', seen && Math.abs(off) < 0.09 && n % 15 < 10)
      key('KeyW', !seen && Math.abs(off) < 0.7)
    }
    for (const k of [...held]) key(k, false)
    await sleep(400)
    return `${f.width}x${f.height} ${q(f, '.end h2')?.textContent} ${q(f, '.finish > strong')?.textContent} ${q(f, '.strip-stats')?.textContent}`
  }
  log.push(...(await Promise.all([drive(a, 0), drive(b, 1)])))
}

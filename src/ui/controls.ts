import { canonical, PadState, readPad, scopeFactor, type Device } from '../core/bindings'
import { guns, zoomOf } from '../core/gear'
import { clamp, flat, wrap } from '../core/math'
import { type State } from '../core/arena'
import { fields } from '../core/maps'
import { eye, idle, type Actor } from '../core/physics'
import { sight } from '../core/nav'
import type { Preferences } from '../core/settings'

type Contact = { kind: string; x: number; y: number; el: HTMLElement }
const moving = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
export class Input {
  private keys = new Set<string>()
  private floor = new Map<string, number>()
  private pointers = new Map<number, Contact>()
  private taps = new Set<string>()
  private stickX = 0
  private stickY = 0
  private mouseDown = false
  private mouseAim = false
  private rightClickAt = 0
  private crouching = false
  private aim = false
  private weapon = -1
  private firingAssist = false
  private hadLock = false
  private lockTime = 0
  private retryLockAt = 0
  private sense = 0.0023
  private magnification = 1
  private gamepad = new PadState()
  private padBlocked = false
  private padReady = false
  yaw = 0
  pitch = 0
  enabled = false
  get touch() {
    return (
      this.device.input === 'touch' ||
      (this.device.input === 'auto' &&
        (document.documentElement.classList.contains('phone-mock') ||
          matchMedia('(pointer: coarse)').matches))
    )
  }
  get showBoard() {
    return (this.padReady && !!this.gamepad.current?.board) || this.keys.has('Tab') || this.held('board')
  }
  get zoom() {
    return this.aim || this.mouseAim || (this.padReady && !!this.gamepad.current?.ads)
  }
  constructor(
    private canvas: HTMLCanvasElement,
    private prefs: Preferences,
    private device: Device,
    private map: () => void,
    public pause: () => void,
    private flip: () => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault()
      const code = canonical(this.device.keys, e.code)
      if (!code) return
      if (
        code === 'Tab' ||
        moving.includes(code) ||
        code === 'Space' ||
        code === 'F5' ||
        code === 'Escape' ||
        code === 'KeyP' ||
        code === 'Enter'
      )
        e.preventDefault()
      this.keys.add(code)
      if (e.repeat) return
      if (moving.includes(code)) this.floor.set(code, performance.now() + 76)
      if (code === 'KeyM') this.map()
      if (code === 'Escape' || code === 'KeyP') this.pause()
      if (code === 'KeyC') this.act('crouch')
      if (code === 'KeyL') this.act('ads')
      if (code === 'KeyK' || code === 'Enter') this.act('fire')
      if (code === 'Space') this.act('jump')
      if (code === 'KeyR') this.act('reload')
      if (code === 'KeyF') this.act('use')
      if (code === 'KeyH') this.act('heal')
      if (code === 'KeyV' || code === 'F5') this.flip()
      if (/^Digit[123]$/.test(code)) this.act('slot' + (Number(code.at(-1)) - 1))
    })
    window.addEventListener('keyup', (e) => this.keys.delete(canonical(this.device.keys, e.code)))
    window.addEventListener('contextmenu', (e) => {
      if (this.enabled) e.preventDefault()
    })
    window.addEventListener('pointerdown', (e) => this.down(e))
    window.addEventListener('pointermove', (e) => this.drag(e))
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      window.addEventListener(name, (e) => this.up(e))
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.enabled) this.act(e.deltaY < 0 ? 'slot0' : 'slot1')
      },
      { passive: true },
    )
    document.addEventListener('pointerlockerror', () => {
      this.retryLockAt = performance.now() + 950
    })
    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.hadLock
      this.hadLock = document.pointerLockElement === this.canvas
      if (this.hadLock) this.lockTime = performance.now()
      if (wasLocked && !this.hadLock && this.enabled) {
        // Some embedded browsers grant and revoke a request in the same event loop.
        if (performance.now() - this.lockTime < 70) this.retryLockAt = performance.now() + 950
        else this.pause()
      }
    })
    window.addEventListener('blur', () => this.clear())
  }
  get controllerStatus() {
    if (!this.device.gamepad) return '已关闭'
    if (this.padBlocked || !navigator.getGamepads) return '当前容器不支持'
    return this.gamepad.current ? '已连接' : '按手柄任意键连接'
  }
  poll(playing: boolean, paused: boolean, canAct: boolean, slot: number) {
    let next = null
    if (this.device.gamepad && !this.padBlocked && navigator.getGamepads && !document.hidden) {
      try {
        const pads = navigator.getGamepads()
        for (const p of pads) {
          next = readPad(p, this.device.deadzone / 100)
          if (next) break
        }
      } catch {
        this.padBlocked = true
      }
    }
    if (!next || this.gamepad.current?.index !== next.index) this.padReady = false
    if (next && !next.mask) this.padReady = true
    this.gamepad.update(next)
    if (!next || !this.padReady) return
    if ((playing || paused) && this.gamepad.edge(9)) {
      this.pause()
      return
    }
    if (!playing || !canAct) return
    const edge = (i: number, action: string) => {
      if (this.gamepad.edge(i)) this.act(action)
    }
    edge(0, 'jump')
    edge(1, 'crouch')
    edge(2, 'reload')
    edge(3, slot === 0 ? 'slot1' : 'slot0')
    edge(7, 'fire')
    edge(12, 'slot2')
    edge(13, 'heal')
    edge(15, 'use')
    if (this.gamepad.edge(11)) this.flip()
    if (this.gamepad.edge(14)) this.map()
  }
  private act(action: string) {
    if (action === 'crouch') this.crouching = !this.crouching
    if (action === 'ads') this.aim = !this.aim
    if (action.startsWith('slot')) {
      this.weapon = Number(action.slice(4))
      this.aim = false
    }
    this.taps.add(action)
  }
  // Additional mouse buttons generate pointermove while the first is still down.
  private buttons(e: PointerEvent) {
    const cancelled = e.type === 'pointercancel' || e.type === 'lostpointercapture'
    const left = !cancelled && Boolean(e.buttons & 1)
    const right = !cancelled && Boolean(e.buttons & 2)
    if (left && !this.mouseDown) this.act('fire')
    if (right && !this.mouseAim) this.rightClickAt = performance.now()
    if (!right && this.mouseAim)
      this.aim = !cancelled && performance.now() - this.rightClickAt < 220 && !this.aim
    this.mouseDown = left
    this.mouseAim = right
    if (cancelled) this.taps.delete('fire')
  }
  private down(e: PointerEvent) {
    const el = e.target
    if (!this.enabled || !(el instanceof Element)) return
    const control =
      el.closest<HTMLElement>('[data-control="stick"]') ?? el.closest<HTMLElement>('[data-control]')
    if (!control && el !== this.canvas) return
    const kind = control?.dataset.control ?? 'look'
    e.preventDefault()
    if (e.pointerType === 'mouse' && kind === 'look') {
      this.buttons(e)
      if (
        e.isTrusted &&
        !this.touch &&
        performance.now() > this.retryLockAt &&
        !document.pointerLockElement &&
        this.canvas.requestPointerLock
      ) {
        const denied = () => {
          this.retryLockAt = performance.now() + 950
        }
        try {
          this.canvas.requestPointerLock()?.catch(denied)
        } catch {
          denied()
        }
      }
      return
    }
    if (kind === 'stick' && this.held('stick')) return
    const elem = control ?? this.canvas
    if (elem.hasPointerCapture?.(e.pointerId) === false && e.isTrusted) {
      try {
        elem.setPointerCapture(e.pointerId)
      } catch {
        /* cancelled by the host */
      }
    }
    const point = { x: e.clientX, y: e.clientY, el: elem, kind }
    this.pointers.set(e.pointerId, point)
    if (kind === 'stick') {
      const box = elem.getBoundingClientRect()
      point.x = box.x + box.width / 2
      point.y = box.y + box.height / 2
      this.joystick(point, e)
    } else this.act(kind)
    elem.classList.add('pressed')
  }
  private joystick(p: Contact, e: PointerEvent) {
    const full = Math.max(25, p.el.clientWidth * 0.36)
    const dx = (e.clientX - p.x) / full,
      dy = (e.clientY - p.y) / full
    const scale = Math.max(1, Math.hypot(dx, dy))
    this.stickX = dx / scale
    this.stickY = -dy / scale
    p.el.style.setProperty('--mx', this.stickX * full + 'px')
    p.el.style.setProperty('--my', -this.stickY * full + 'px')
  }
  private drag(e: PointerEvent) {
    if (!this.enabled) return
    const p = this.pointers.get(e.pointerId)
    if (p) {
      if (p.kind === 'stick') {
        this.joystick(p, e)
        return
      }
      if (p.kind === 'look' || p.kind === 'fire') {
        this.look(e.clientX - p.x, e.clientY - p.y, 1.64)
        p.x = e.clientX
        p.y = e.clientY
      }
    } else if (
      e.pointerType === 'mouse' &&
      (document.pointerLockElement === this.canvas || this.mouseDown || this.mouseAim)
    ) {
      this.buttons(e)
      if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.look(e.movementX, e.movementY, 1)
    }
  }
  private look(dx: number, dy: number, scale: number) {
    const k =
      this.sense *
      this.prefs.sensitivity *
      scale *
      (this.zoom ? scopeFactor(this.device, this.magnification) : 1)
    this.yaw = wrap(this.yaw + dx * k)
    this.pitch = clamp(this.pitch + dy * k * (this.prefs.invert ? 1 : -1), -1.43, 1.43)
  }
  private release(p: Contact) {
    p.el.classList.remove('pressed')
    if (p.kind === 'stick') {
      p.el.style.removeProperty('--mx')
      p.el.style.removeProperty('--my')
      this.stickX = 0
      this.stickY = 0
    }
  }
  private up(e: PointerEvent) {
    if (e.pointerType === 'mouse' && (this.mouseDown || this.mouseAim)) this.buttons(e)
    const p = this.pointers.get(e.pointerId)
    if (!p) return
    this.release(p)
    this.pointers.delete(e.pointerId)
    if (e.type === 'pointercancel' || e.type === 'lostpointercapture') this.taps.delete(p.kind)
  }
  private held(action: string) {
    for (const p of this.pointers.values()) if (p.kind === action) return true
    return false
  }
  clear() {
    this.padReady = false
    this.mouseAim = false
    this.mouseDown = false
    this.firingAssist = false
    this.aim = false
    this.crouching = false
    this.weapon = -1
    this.taps.clear()
    this.keys.clear()
    this.floor.clear()
    for (const p of this.pointers.values()) this.release(p)
    this.pointers.clear()
  }
  freeCursor() {
    if (document.pointerLockElement !== this.canvas) return
    this.hadLock = false
    this.mouseDown = false
    this.mouseAim = false
    document.exitPointerLock()
  }
  suspend() {
    this.enabled = false
    this.clear()
    this.freeCursor()
  }
  sync(a: Actor) {
    this.taps.clear()
    this.weapon = -1
    this.aim = false
    this.crouching = false
    this.yaw = a.yaw
    this.pitch = a.pitch
  }
  private track(s: State, me: Actor, dt: number) {
    this.firingAssist = false
    // Keep manual controls intact in rated rooms without rewriting the
    // person's practice preferences or exposing the next target.
    if (s.options.ranked) return
    if (!this.prefs.autoFire && (!this.touch || !this.prefs.assist)) return
    let nearest = 0.155
    const o = eye(me)
    let correction: [number, number] | undefined
    for (const a of s.actors) {
      if (me.team === a.team || a.hp <= 0 || a.invuln > 0) continue
      const t = eye(a),
        d = flat(o, t)
      const dx = wrap(Math.atan2(t.x - o.x, o.z - t.z) - this.yaw)
      const dy = Math.atan2(t.y - 0.29 - o.y, d) - this.pitch
      const offset = Math.hypot(dx, dy * 0.68)
      if (offset >= nearest || !sight(fields[s.options.map], s.broken, me, a)) continue
      nearest = offset
      correction = [dx, dy]
      this.firingAssist =
        this.prefs.autoFire &&
        (guns[me.gear[me.slot].gun].auto || !me.fireHeld) &&
        Math.abs(dx) * d < 0.29 &&
        Math.abs(dy) * d < 0.48
    }
    if (
      correction &&
      this.touch &&
      this.prefs.assist &&
      (this.held('look') || this.held('fire') || this.zoom)
    ) {
      const fraction = 1 - Math.exp(-dt * 6.7)
      this.yaw += correction[0] * fraction
      this.pitch += correction[1] * fraction
    }
  }
  read(s: State, id: number, dt: number, optic: number) {
    const now = performance.now(),
      down = (key: string) => Number(this.keys.has(key) || (this.floor.get(key) ?? 0) > now)
    const me = s.actors[id]
    this.magnification = zoomOf(guns[me.gear[me.slot].gun], optic)
    const gamepad = this.padReady ? this.gamepad.current : null
    const gain = dt * (this.zoom ? scopeFactor(this.device, this.magnification) : 1)
    const speed = this.device.turn * 0.032
    if (gamepad) {
      this.yaw = wrap(this.yaw + gamepad.yaw * gain * speed)
      this.pitch = clamp(
        this.pitch + gamepad.pitch * gain * speed * 0.69 * (this.prefs.invert ? -1 : 1),
        -1.43,
        1.43,
      )
    }
    this.yaw = wrap(this.yaw + (down('ArrowRight') - down('ArrowLeft')) * gain * 2.13)
    this.pitch = clamp(this.pitch + (down('ArrowUp') - down('ArrowDown')) * gain * 1.49, -1.43, 1.43)
    this.track(s, me, dt)
    const next = idle(this.yaw, this.pitch)
    next.x = clamp((gamepad?.x ?? 0) + this.stickX + down('KeyD') - down('KeyA'), -1, 1)
    next.f = clamp((gamepad?.f ?? 0) + this.stickY + down('KeyW') - down('KeyS'), -1, 1)
    next.fire =
      !!gamepad?.fire ||
      this.mouseDown ||
      this.held('fire') ||
      this.taps.has('fire') ||
      this.keys.has('KeyK') ||
      this.firingAssist
    next.ads = this.zoom
    next.jump = this.taps.has('jump')
    next.reload = this.taps.has('reload')
    next.walk = this.keys.has('ShiftLeft') || !!gamepad?.walk
    next.crouch = this.crouching
    next.lean = clamp((gamepad?.lean ?? 0) + down('KeyE') - down('KeyQ'), -1, 1)
    next.slot = this.weapon
    next.heal = this.taps.has('heal')
    next.use = !!gamepad?.use || this.taps.has('use') || this.held('use') || this.keys.has('KeyF')
    this.weapon = -1
    this.taps.clear()
    return next
  }
}

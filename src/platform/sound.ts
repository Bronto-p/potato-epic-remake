import { type GameEvent, type State } from '../core/arena'
import { clamp, flat } from '../core/math'
import { guns } from '../core/gear'
import { type Preferences } from '../core/settings'

// Short original sound effects built at first gesture. No streamed assets.
export class Sound {
  private ctx?: AudioContext
  private out?: GainNode
  private noise?: AudioBuffer
  private lastStep = 0
  private musicGain?: GainNode
  private lobby = true
  private loading = false
  constructor(private prefs: Preferences) {}
  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.out = ctx.createGain()
      this.out.connect(ctx.destination)
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const channel = buf.getChannelData(0)
      for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      this.noise = buf
    }
    this.set()
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }
  private async loadTrack() {
    const ctx = this.ctx
    if (!ctx || !this.out || this.loading || this.musicGain) return
    this.loading = true
    try {
      const response = await fetch('./harbor.mp3')
      if (!response.ok) return
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      const track = ctx.createBufferSource()
      const gain = (this.musicGain = ctx.createGain())
      gain.gain.value = 0
      track.buffer = buffer
      track.loop = true
      track.connect(gain)
      gain.connect(this.out)
      track.start()
      this.set()
    } catch {
      /* Offline playback and silent browsers still support the game. */
    }
  }
  menu(on: boolean) {
    this.lobby = on
    this.set()
  }
  set() {
    if (this.prefs.music && !this.prefs.muted && this.lobby) void this.loadTrack()
    if (this.ctx && this.musicGain)
      this.musicGain.gain.setTargetAtTime(
        this.prefs.music && this.lobby && !document.hidden ? this.prefs.musicVolume : 0,
        this.ctx.currentTime,
        0.11,
      )
    if (this.out && this.ctx)
      this.out.gain.setTargetAtTime(
        this.prefs.muted ? 0 : this.prefs.volume * 0.6,
        this.ctx.currentTime,
        0.014,
      )
  }
  private note(hz: number, end: number, vol: number, duration: number, delay = 0, pan = 0, hiss = false) {
    const c = this.ctx
    if (!c || !this.out || !this.noise || this.prefs.muted || c.state !== 'running') return
    const when = c.currentTime + delay
    const amp = c.createGain()
    amp.gain.setValueAtTime(0.0001, when)
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.003)
    amp.gain.exponentialRampToValueAtTime(0.0001, when + duration)
    const p = c.createStereoPanner()
    p.pan.value = clamp(pan, -1, 1)
    amp.connect(p)
    p.connect(this.out)
    if (hiss) {
      const source = c.createBufferSource()
      source.buffer = this.noise
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(hz, when)
      filter.frequency.exponentialRampToValueAtTime(end, when + duration)
      source.connect(filter)
      filter.connect(amp)
      source.start(when, Math.random() * 0.25)
      source.stop(when + duration)
    } else {
      const tone = c.createOscillator()
      tone.type = 'triangle'
      tone.frequency.setValueAtTime(hz, when)
      tone.frequency.exponentialRampToValueAtTime(end, when + duration)
      tone.connect(amp)
      tone.start(when)
      tone.stop(when + duration)
    }
  }
  ui() {
    this.note(760, 360, 0.16, 0.064)
    this.note(4600, 1600, 0.15, 0.058, 0, 0, true)
  }
  step(s: State, id: number) {
    const a = s.actors[id]
    if (this.lastStep > a.step) this.lastStep = a.step
    if (a.grounded && a.hp && a.step - this.lastStep > 1.84) {
      this.lastStep = a.step
      this.note(288, 77, 0.19, 0.11, 0, 0, true)
      this.note(2200, 680, 0.07, 0.09, 0.013, 0, true)
    }
  }
  event(e: GameEvent, s: State, id: number) {
    if (e.type === 'shot') {
      const a = s.actors[id]
      const dir = (e.from.x - a.x) * Math.cos(a.yaw) + (e.from.z - a.z) * Math.sin(a.yaw)
      const own = e.by === id,
        v = own ? 1 : 0.58 / (1 + flat(a, e.from) * 0.085),
        pan = own ? 0 : dir / 8
      if (guns[e.gun].type === '近战') this.note(440, 2500, 0.36 * v, 0.14, 0, pan, true)
      else {
        const bass = guns[e.gun].damage > 46
        this.note(bass ? 150 : 244, 43, 0.75 * v, bass ? 0.35 : 0.18, 0, pan)
        this.note(3800, 300, 1.15 * v, 0.24, 0, pan, true)
        this.note(880, 144, 0.65 * v, bass ? 0.59 : 0.33, 0.035, pan, true)
        this.note(5800, 2210, 0.32 * v, 0.068, 0.053, pan, true)
      }
      if (e.hit === id) this.note(125, 44, 0.52, 0.22)
      if (e.hit >= 0 && own) this.note(e.down ? 1140 : 940, e.down ? 380 : 590, 0.23, 0.137, 0.04)
    } else if (e.type === 'reload' && e.by === id) {
      this.note(1760, 860, 0.45, 0.11, 0, 0, true)
      this.note(2860, 780, 0.68, 0.198, 0.38, 0, true)
      this.note(1800, 3260, 0.44, 0.123, 0.54, 0, true)
    } else if (e.type === 'switch' && e.by === id) this.note(1030, 3100, 0.3, 0.12, 0, 0, true)
    else if (e.type === 'result' || e.type === 'break')
      this.note(210, e.by === s.actors[id].team ? 725 : 85, 0.32, 0.48)
  }
}

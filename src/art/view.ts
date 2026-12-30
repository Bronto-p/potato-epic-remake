import { Impacts } from './effects'
import { reloadPose } from './motion'
import { Ejection } from './ejection'
import { Objectives } from './objectives'
import { SquadSignals, Standard } from './signals'
import * as T from 'three'
import { Blocks, clear, group } from './blocks'
import { makeAgent } from './agent'
import { makeWeapon } from './weapons'
import { Workbench, inspectionArea } from './workbench'
import { scenery } from './world'
import { Finish } from './post'
import { light } from './voxel'
import { type GameEvent, type State, training, trace, cameraActor } from '../core/arena'
import { eye, type Actor } from '../core/physics'
import { fields, obstacle } from '../core/maps'
import { guns, isIron, throughScope, zoomOf } from '../core/gear'
import { clamp, damp, fwd, lerp, PI } from '../core/math'

export type Quality = 'auto' | 'low' | 'high'
export interface Look {
  fov: number
  pattern: number
  optic: number
  quality: Quality
  third: boolean
  shake: boolean
}
type Pilot = ReturnType<typeof makeAgent>
type Weapon = ReturnType<typeof makeWeapon>
const v = new T.Vector3()
export class View {
  readonly renderer: T.WebGLRenderer
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(68, 1, 0.045, 165)
  readonly hudScene = new T.Scene()
  readonly hudCam = new T.PerspectiveCamera(56, 1, 0.009, 4)
  private markers?: Objectives
  private world: ReturnType<typeof scenery>
  private hero?: Pilot
  private bench?: Workbench
  private current = ''
  private targets: T.Group[] = []
  private agents = new Map<number, Pilot>()
  // When each soldier went down, and where the camera watches it from.
  private fallen = new Map<number, number>()
  private wake?: { yaw: number; reach: number }
  private weapon?: Weapon
  private weaponId = -1
  private shotTime = 0
  private cases = new Ejection(this.hudScene)
  private muzzle = new T.PointLight(0xffbe64, 0, 1.55, 1.5)
  private impacts = new Impacts(this.scene)
  private flag?: Standard
  private squad?: SquadSignals
  private aim = new T.Vector2()
  private offset = 0
  private rotation = 0
  private tilt = 0
  private scale = 1.5
  private lastQuality: Quality = 'auto'
  private avg = 1 / 60
  private slow = 0
  private fast = 0
  private width = 0
  private height = 0
  private lobbyBounds?: { top: number; bottom: number }
  private fitting?: ReturnType<typeof inspectionArea>
  private time = 0
  private lastMap = -1
  private arena = false
  private thirdVisible = false
  private reticleParent: HTMLElement
  private finish: Finish
  private handKey = new T.DirectionalLight(0xffffff, 2)
  private handRim = new T.DirectionalLight(0xffffff, 0.6)
  private sunny = 1
  private open = 1
  private level = 0
  private frame = 0
  private identity = new T.Matrix4()
  constructor(canvas: HTMLCanvasElement) {
    this.reticleParent = canvas.parentElement!
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.autoClear = false
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.finish = new Finish(this.renderer)
    this.world = scenery(this.scene, fields[0], true)
    this.handRim.position.set(1.6, 1.4, 1.2)
    this.hudScene.add(this.handKey, this.handKey.target, this.handRim, this.muzzle)
    this.resize()
  }
  get ratio() {
    return this.renderer.getPixelRatio()
  }
  resize() {
    const parent = this.renderer.domElement.parentElement!
    const width = parent.clientWidth,
      height = parent.clientHeight
    if (!width || !height) return
    this.width = width
    this.height = height
    this.frameLobby()
    this.camera.aspect = this.hudCam.aspect = width / height
    const budget = Math.sqrt(2250000 / (width * height))
    this.renderer.setPixelRatio(Math.min(budget, window.devicePixelRatio, this.scale))
    this.renderer.setSize(width, height, false)
    const canvas = this.renderer.domElement
    this.finish.resize(canvas.width, canvas.height, this.scale > 1 ? 4 : this.scale > 0.85 ? 2 : 0)
    this.camera.updateProjectionMatrix()
    this.hudCam.updateProjectionMatrix()
  }
  quality(q: Quality) {
    this.lastQuality = q
    this.scale = q === 'high' ? 2 : q === 'low' ? 1 : 1.5
    this.slow = 0
    this.fast = 0
    this.resize()
  }
  private adjust(dt: number) {
    if (this.lastQuality !== 'auto' || dt > 0.15 || dt <= 0) return
    this.avg = lerp(this.avg, dt, 0.052)
    this.slow = this.avg > 0.021 ? this.slow + dt : 0
    this.fast = this.avg < 0.0179 ? this.fast + dt : 0
    if (this.slow > 1.05 || this.fast > 4.5) {
      const desired = clamp(this.scale + (this.slow > 0 ? -0.18 : 0.1), 0.81, 1.65)
      if (this.scale !== desired) {
        this.scale = desired
        this.resize()
      }
      this.slow = 0
      this.fast = 0
    }
  }
  private reset(idx: number) {
    this.world.dispose()
    this.impacts.detach()
    clear(this.scene)
    this.impacts.attach(this.scene)
    this.agents.clear()
    this.fallen.clear()
    this.wake = undefined
    this.targets = []
    this.markers = undefined
    this.flag = undefined
    this.squad = undefined
    this.hero = undefined
    this.current = ''
    this.lastMap = idx
    this.arena = idx >= 0
    this.world = scenery(this.scene, fields[Math.max(0, idx)], !this.arena)
  }
  lobby(
    skin: number,
    gun: number,
    pattern: number,
    optic: number,
    kind: 'hero' | 'gear' | 'armory' = 'hero',
  ) {
    if (this.arena) this.reset(-1)
    const key = [skin, gun, pattern, optic, kind].join('.')
    if (key === this.current) return
    this.current = key
    if (this.hero) {
      clear(this.hero.root)
      this.hero.root.removeFromParent()
      this.hero = undefined
    }
    this.rotation = 0
    this.tilt = 0
    if (kind === 'armory') {
      this.bench ??= new Workbench()
      this.bench.equip(gun, pattern, optic)
    } else {
      this.hero = makeAgent(this.scene, skin, gun, 0, pattern, optic)
      this.hero.update(0, 0, 0, 0, 0, 0, true)
    }
  }
  spin(dx: number, dy: number) {
    this.rotation += dx * 0.013
    this.tilt = clamp(this.tilt + dy * 0.008, -0.65, 0.65)
  }
  frameLobby() {
    if (this.current.endsWith('armory')) this.bench?.frame(this.reticleParent)
    if (this.current.endsWith('gear')) this.fitting = inspectionArea(this.reticleParent)
    const head = this.reticleParent.querySelector('.home-head')
    const actions = this.reticleParent.querySelector('.home .hub')
    if (!head || !actions) return
    const top = this.reticleParent.getBoundingClientRect().top
    this.lobbyBounds = {
      top: head.getBoundingClientRect().bottom - top + 10,
      bottom: actions.getBoundingClientRect().top - top - 17,
    }
  }
  private menu() {
    if (this.current.endsWith('armory') && this.bench) {
      light.studio.value = 1
      this.finish.begin()
      this.bench.render(this.renderer, this.time, this.rotation, this.tilt)
      this.finish.end(1, this.time)
      light.studio.value = 0
      return
    }
    if (this.world.reflection) this.world.reflection.visible = this.scale > 0.85
    const t = this.time,
      aspect = this.width / this.height
    const stacked = this.current.endsWith('hero') && (this.width <= 590 || aspect <= 1.4)
    const portrait = stacked || aspect < 1 || this.width <= 590
    const gear = this.current.endsWith('gear') ? this.fitting : undefined
    const small = this.height < 580
    this.camera.fov = portrait ? 48 : 38
    let centerY = portrait ? (small ? 0.55 : 0.62) : small ? 0.88 : 0.962
    const distance = portrait ? (small ? 3.91 : 4.27) : small ? 4.24 : 4.04
    let scale = portrait ? (small ? 0.84 : 0.966) : 0.994
    if (gear || (stacked && this.lobbyBounds)) {
      // Frame the feet above the action bar and leave both ears below the
      // actual header. The scene still fills the viewport behind host chrome.
      const focal = this.height / (2 * Math.tan((this.camera.fov * PI) / 360))
      const bottom = gear ? gear.bottom - 14 : Math.min(this.height * 0.737, this.lobbyBounds!.bottom)
      const pitch = Math.atan((bottom - this.height / 2) / focal) - Math.atan(1.21 / distance)
      centerY = 1.21 + distance * Math.tan(pitch)
      const top = gear ? gear.top + 13 : this.lobbyBounds!.top
      const angle = pitch + Math.atan((this.height / 2 - top) / focal)
      scale = clamp((1.21 + distance * Math.tan(angle)) / 2.12, gear ? 0.37 : 0.53, 1.05)
      if (gear) scale = Math.min(scale, ((gear.right - gear.left) * distance) / (1.73 * focal))
    }
    this.camera.position.set(0.042 * Math.sin(t * 0.35), 1.21, distance)
    this.camera.lookAt(0, centerY, 0)
    this.camera.updateProjectionMatrix()
    const half = distance * Math.tan((this.camera.fov * PI) / 360) * aspect
    if (this.hero) {
      const horizontal = gear ? (gear.left + gear.right) / this.width - 1 : portrait ? 0 : -0.145
      this.hero.root.position.set(half * horizontal, 0, 0)
      this.hero.root.rotation.y = this.rotation + Math.sin(t * 0.51) * 0.045
      this.hero.root.scale.setScalar(scale)
      this.hero.update(t, 0, 0, 0, 0, 0, true)
    }
    this.world.update(t)
    this.renderer.shadowMap.autoUpdate = true
    this.finish.begin()
    this.renderer.render(this.scene, this.camera)
    this.finish.end(this.world.weather.exposure, t)
  }
  // The gun in hand has its own lens but not its own sun. Shade, lamplight
  // and the direction of the key all follow the player through the map.
  private lightHands(s: State, dt: number) {
    const { x, y, z } = this.camera.position,
      w = this.world.weather
    const blocked = obstacle(fields[s.options.map], s.broken, { x, y, z }, w.sun, 40).index >= 0
    this.sunny = damp(this.sunny, blocked ? 0 : 1, 11, dt)
    this.handKey.color.setHex(w.sunColor)
    this.handKey.intensity = w.sunPower * this.sunny
    v.copy(w.sun).applyQuaternion(this.camera.quaternion.clone().invert())
    this.handKey.position.copy(v)
    const [r, g, b, a] = this.world.sample(x, y, z)
    this.open = damp(this.open, a, 2.4, dt)
    this.level = damp(this.level, Math.max(r, g, b), 2.4, dt)
    this.handRim.color.setRGB(0.4 + r, 0.42 + g, 0.5 + b)
    this.handRim.intensity = 0.5 + this.open * 0.5
    // Eyes adjust. Rooms open up a little, daylight never clips.
    return w.exposure * clamp(1.42 - this.open * 0.42 - this.level * 0.16, 0.9, 1.5)
  }
  enter(s: State) {
    if (!this.arena || this.lastMap !== s.options.map || this.current !== s.options.mode)
      this.reset(s.options.map)
    this.current = s.options.mode
    this.markers ??= new Objectives(this.world.root)
    this.markers.build(s)
    this.weaponId = -1
    this.shotTime = 0
    this.cases.clear()
    if (s.options.mode === 'zone') this.flag ??= new Standard(this.scene)
    if (!training(s.options.mode) && s.actors.length > 2 && s.options.mode !== 'rush')
      this.squad ??= new SquadSignals(this.scene)
    if (training(s.options.mode) && !this.targets.length) {
      for (let i = 0; i < 5; i++) {
        const tgt = group(this.scene)
        const a = new Blocks()
        a.box(0, 0.05, 0, 0.96, 0.1, 0.78, 0x273848)
        a.box(0, 0.63, 0, 0.23, 1.16, 0.14, 0x768290)
        a.box(0, 0.89, 0, 0.74, 0.96, 0.22, 0xedf1df)
        a.box(0, 1.59, 0, 0.55, 0.52, 0.2, 0xf6ca52)
        for (let k = 0; k < 4; k++)
          a.box(
            0,
            1.015,
            0.124 + k * 0.014,
            0.56 - k * 0.134,
            0.56 - k * 0.134,
            0.022,
            k % 2 ? 0xf4edce : 0xcf4432,
          )
        a.box(0, 1.59, 0.124, 0.167, 0.161, 0.013, 0xe44729)
        a.mesh(tgt)
        this.targets.push(tgt)
      }
    }
  }
  event(event: GameEvent, id: number) {
    if (event.type !== 'shot') return
    const mine = event.by === id
    if (mine) {
      const weapon = this.weapon
      if (this.shotTime < 0.055 && weapon?.root.visible && !weapon.blade && this.weaponId === event.gun)
        this.cases.eject(weapon.root, guns[event.gun].type === '手枪')
      this.shotTime = 0.095
    }
    this.impacts.shot(event, mine, this.camera.quaternion)
  }
  private drawActor(a: Actor, show: boolean, ownTeam: number) {
    let pilot = this.agents.get(a.id)
    if (!show) {
      if (pilot) pilot.root.visible = false
      return
    }
    const gun = a.gear[a.slot].gun
    if (!pilot || pilot.gun !== gun || pilot.skin !== a.skin) {
      if (pilot) {
        clear(pilot.root)
        pilot.root.removeFromParent()
      }
      pilot = makeAgent(this.scene, a.skin, gun, a.team === ownTeam ? 0 : 1, 0, 1, true)
      this.agents.set(a.id, pilot)
    }
    const p = pilot.root
    p.visible = true
    p.position.set(a.x, a.y, a.z)
    p.rotation.set(0, PI - a.yaw, 0, 'YXZ')
    p.scale.y = 1
    const down = this.fallen.get(a.id)
    pilot.blob.visible = down === undefined
    if (down !== undefined) {
      // Tip over backwards, land flat, bounce once.
      const t = clamp((this.time - down) / 0.42, 0, 1)
      const settle = clamp((this.time - down - 0.42) / 0.2, 0, 1)
      p.rotation.x = -(PI / 2) * t * t + 0.13 * Math.sin(settle * PI)
      p.rotation.z = (a.id % 2 ? 0.16 : -0.2) * t
      p.position.y += 0.22 * t
    }
    pilot.update(this.time, a.step, Math.min(1, Math.hypot(a.vx, a.vz) * 0.22), a.low, a.pitch, a.kick * 6)
    pilot.upper.rotation.z -= a.lean * 0.18
    pilot.upper.position.x = -a.lean * 0.16
    if (a.reload > 0) pilot.upper.rotation.z += 0.34 * Math.sin((PI * a.reload) / guns[gun].reload)
  }
  private player(s: State, a: Actor, c: Look, dt: number) {
    const out = a.hp <= 0
    const pos = eye(a),
      third = c.third || out
    const gun = a.gear[a.slot].gun,
      g = guns[gun],
      ads = third ? 0 : a.ads
    const zoom = zoomOf(g, c.optic)
    const aspect = this.camera.aspect
    const hipFov = c.fov + (aspect < 0.9 ? 9 : 0)
    this.camera.fov = lerp(hipFov, (2 * Math.atan(Math.tan((hipFov * PI) / 360) / zoom) * 180) / PI, ads)
    this.camera.position.copy(pos)
    const bob = Math.min(1, Math.hypot(a.vx, a.vz) * 0.18) * (1 - ads)
    const step = a.step * 2.95
    if (c.shake) this.camera.position.y += bob * 0.017 * Math.sin(2 * step)
    this.camera.rotation.set(a.pitch + a.kick, -a.yaw, -a.lean * 0.108, 'YXZ')
    if (out) {
      const map = fields[s.options.map]
      // Stand back wherever there is most room, and keep that angle.
      this.wake ??= [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, PI]
        .map((d) => {
          const yaw = a.yaw + d
          return { yaw, reach: obstacle(map, s.broken, pos, fwd(yaw + PI, 0.5), 4.4).dist - 0.25 }
        })
        .reduce((best, w) => (w.reach > best.reach + 0.3 ? w : best))
      const back = fwd(this.wake.yaw + PI, 0.5)
      this.camera.position.addScaledVector(v.set(back.x, back.y, back.z), Math.max(0, this.wake.reach))
      this.camera.rotation.set(-0.62, -this.wake.yaw, 0, 'YXZ')
      this.thirdVisible = true
    } else if (third) {
      const rot = fwd(a.yaw, a.pitch - 0.16)
      const dir = new T.Vector3(
        -rot.x + 0.21 * Math.cos(a.yaw),
        -rot.y,
        -rot.z + 0.21 * Math.sin(a.yaw),
      ).normalize()
      const n = obstacle(fields[s.options.map], s.broken, pos, dir, 3.9)
      const distance = Math.max(0, n.dist - 0.2)
      this.camera.position.addScaledVector(v.copy(dir), distance)
      this.camera.position.y = Math.max(0.15, this.camera.position.y)
      this.thirdVisible = distance > 1.03
    }
    this.camera.updateProjectionMatrix()
    this.aim.set(0, 0)
    if (third) {
      this.camera.updateMatrixWorld()
      const impact = trace(fields[s.options.map], s, a, fwd(a.yaw, a.pitch + a.kick))
      v.copy(impact.to).project(this.camera)
      this.aim.set(v.x * this.width * 0.5, v.y * this.height * 0.5)
      this.reticleParent.style.setProperty('--aim-x', (v.x * this.width * 0.5).toFixed(1) + 'px')
      this.reticleParent.style.setProperty('--aim-y', (-v.y * this.height * 0.5).toFixed(1) + 'px')
    } else if (this.reticleParent.style.getPropertyValue('--aim-y')) {
      this.reticleParent.style.removeProperty('--aim-x')
      this.reticleParent.style.removeProperty('--aim-y')
    }
    if (this.weaponId !== gun) {
      if (this.weapon) {
        clear(this.weapon.root)
        this.weapon.root.removeFromParent()
      }
      this.weapon = makeWeapon(this.hudScene, gun, c.pattern, c.optic, true, a.skin)
      this.weaponId = gun
    }
    const w = this.weapon!
    w.root.visible = !third && a.hp > 0 && !throughScope(g, c.optic, ads, third)
    const reloading = a.reload > 0 ? reloadPose(1 - a.reload / g.reload, g.type === '霰弹枪') : undefined
    const r = reloading?.cant ?? 0
    const dip = Math.min(1, a.switchTime * 5)
    const lift = this.shotTime / 0.095
    const fit = clamp(aspect / 0.94, 0.68, 1)
    const cross = clamp(aspect / 1.2, 0.5, 1)
    const swayX = !c.shake ? 0 : Math.sin(step) * 0.017 * bob + Math.cos(this.time * 1.67) * 0.003
    const swayY = !c.shake ? 0 : Math.cos(step * 2) * 0.013 * bob + Math.sin(this.time * 2) * 0.003
    this.offset = damp(this.offset, dip, 31, dt)
    w.root.scale.setScalar(fit)
    w.root.position.set(
      (0.232 * cross + swayX) * (1 - ads) * fit + 0.137 * r * cross * fit,
      lerp(-0.282 + swayY, -(isIron(g, c.optic) ? 0.162 : 0.199), ads) * fit +
        0.116 * r * fit -
        0.24 * this.offset -
        0.031 * a.slide,
      (-0.505 - 0.216 * r + 0.055 * lift + 0.085 * ads) * fit,
    )
    w.root.rotation.set(
      -0.063 * (1 - ads) + lift * (w.blade ? 0.62 : 0.04) + r * 0.299 - this.offset * 0.34,
      0.081 * (1 - ads) + r * (0.713 * cross) + (w.blade ? -0.39 + lift * 0.61 : 0),
      r * 0.425 - a.lean * 0.065 + (w.blade ? -0.58 : 0),
      'YXZ',
    )
    const reach = reloading?.reach ?? 0
    const travel = reloading?.travel ?? 0
    const rack = reloading?.rack ?? 0
    w.magazine.position.y = -0.29 * travel
    w.magazine.position.x = -0.079 * travel
    w.magazine.rotation.z = -0.19 * travel
    if (w.support) {
      w.support.position.set(
        -0.018 * reach - 0.079 * travel,
        -0.093 * reach - 0.29 * travel,
        w.gripToMag * reach,
      )
      w.support.rotation.z = -0.24 * reach
    }
    if (w.slide) w.slide.position.z = 0.052 * Math.sin(lift * PI) + rack * 0.047
    this.muzzle.intensity = !w.blade && w.root.visible ? Math.max(0, lift - 0.37) * 0.84 : 0
    if (this.muzzle.intensity > 0) w.flash.getWorldPosition(this.muzzle.position)
    this.cases.step(dt)
    w.flash.visible = this.shotTime > 0.043
    w.flash.rotation.z = this.time * 18
  }
  draw(s: State | null, id: number, delta: number, look: Look) {
    if (!this.width || !this.height) return
    const dt = Math.min(0.08, delta)
    this.time += dt
    if (look.quality !== this.lastQuality) this.quality(look.quality)
    this.adjust(delta)
    if (!s) return this.menu()
    if (!this.arena || s.options.map !== this.lastMap) this.enter(s)
    this.world.update(this.time)
    for (const [i, m] of this.world.glass) m.visible = !s.broken.includes(i)
    const own = s.actors[id]
    const actor = cameraActor(s, id)
    for (const a of s.actors) {
      if (a.hp > 0) this.fallen.delete(a.id)
      else if (!this.fallen.has(a.id)) this.fallen.set(a.id, this.time)
    }
    if (actor.hp > 0) this.wake = undefined
    this.player(s, actor, look, dt)
    this.markers?.update(s, this.time, this.camera, id)
    this.flag?.update(s, id, this.time)
    this.squad?.update(s, id, this.width, this.height, this.aim)
    for (const p of s.actors) {
      if (training(s.options.mode) && p.id > 0) {
        const target = this.targets[p.id - 1]
        target.position.copy(p)
        target.rotation.x = damp(target.rotation.x, p.hp > 0 ? 0 : -PI * 0.5, 16, dt)
      } else {
        const lying = p.hp <= 0 && this.time - this.fallen.get(p.id)! < 4
        const self = p.id === actor.id && !((look.third || p.hp <= 0) && this.thirdVisible)
        this.drawActor(p, (p.hp > 0 || lying) && !self, own.team)
      }
    }
    this.impacts.step(dt)
    this.shotTime = Math.max(0, this.shotTime - dt)
    const exposure = this.lightHands(s, dt)
    // Moving shadows can lag a frame or two on a slow phone, the image cannot.
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate =
      this.frame++ % (this.scale > 1 ? 1 : this.scale > 0.85 ? 2 : 3) === 0
    this.finish.begin()
    this.renderer.render(this.scene, this.camera)
    this.renderer.shadowMap.needsUpdate = false
    this.renderer.clearDepth()
    this.camera.updateMatrixWorld()
    light.place.value.copy(this.camera.matrixWorld)
    this.renderer.render(this.hudScene, this.hudCam)
    light.place.value.copy(this.identity)
    this.finish.end(
      exposure,
      this.time,
      this.camera,
      this.world.weather.sun,
      this.world.weather.night ? 0.05 : 0.16,
    )
  }
}

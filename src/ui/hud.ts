import { scopeMarkup } from './lens'
import { gunArt } from './symbols'
import type { FlightSchool } from '../core/academy'
import { salvageGoods, skills, exitRadius } from '../core/operations'
import { bag, shop } from './career'
import { type GameEvent, type State, modes, training, roundBased, cameraActor, trace } from '../core/arena'
import { guns, throughScope, zoomOf } from '../core/gear'
import { fields, zoneRadius, zoneInterval, flagColor } from '../core/maps'
import { timeLabel, clamp, flat, wrap, fwd, type Point } from '../core/math'
import type { Actor } from '../core/physics'
import { Navigator } from '../core/nav'
import { type Preferences } from '../core/settings'
import { applyLayout, fingers, touchButtons } from './touch'
import { displayCode, type Device } from '../core/bindings'
import { icon } from './icons'
import { board, btn } from './screens'

const playerName = (s: State, id: number, me: number) =>
  id === me ? '你' : (s.actors[id]?.name ?? '队员').replace(/^队员 /, '#').replace(/^巡逻员 /, '巡逻')
function bearing(me: Actor, goal: Point) {
  const turn = wrap(Math.atan2(goal.x - me.x, me.z - goal.z) - me.yaw)
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round(turn / (Math.PI / 4)) + 8) % 8]
}
// Only static objectives and known loot can be path targets. No player
// coordinates or hidden shot information are passed to the navigator.
export function routeTarget(s: State, me: Actor) {
  if (me.hp <= 0) return
  if (s.options.mode === 'zone') return fields[s.options.map].flags[s.flag]
  const m = s.salvage
  if (!m) return
  const choices = m.bag.length >= m.required ? m.exits : m.caches.filter((c) => !c.open)
  return choices.reduce((near, p) => (flat(me, near) < flat(me, p) ? near : p), choices[0])
}
export class Hud {
  private el: HTMLElement
  private refs: Record<string, HTMLElement> = {}
  private damage = 0
  private bearing = 0
  private rangeUpdate = 0
  private hit = 0
  private notice = 0
  private logTime = 0
  private scores = ''
  private weapon = ''
  private lastHint = ''
  private feed: string[] = []
  private boardVisible = false
  private fps = 0
  private dt = 0
  private frames = 0
  private buyKey = ''
  private map: CanvasRenderingContext2D
  private nav?: Navigator
  toggleMap() {
    const open = this.refs.radar.classList.toggle('big-map')
    this.refs.radar.setAttribute('aria-label', open ? '关闭大地图' : '大地图')
  }
  resize() {
    if (this.el.isConnected && this.el.classList.contains('touch')) applyLayout(this.el, this.device)
  }
  constructor(
    parent: HTMLElement,
    s: State,
    p: Preferences,
    touch: boolean,
    private device: Device,
    private school?: FlightSchool,
  ) {
    const interaction = s.salvage ? '搜' : s.bomb ? '交互' : s.tactics ? '技' : ''
    const hands = fingers(device, p)
    const pad = touch ? touchButtons(hands, interaction, !!s.salvage) : ''
    parent.innerHTML = `<div class="hud ui ${touch ? 'touch layout' + hands : 'keys'}" style="--touch-scale:${p.touchSize}">
      ${scopeMarkup}
      <div class="bearing" id="bearing"><i></i></div>
      <div class="top-score" data-control="board"><strong id="blue"></strong><div><span id="clock"></span><small id="mode"></small></div><strong id="red"></strong></div>
      <div class="hud-tools">${btn('pause', '', 'pause', 'small', '暂停')}</div>
      <div id="armor"></div><div id="store"></div>
      <canvas data-act="radar" role="button" aria-label="大地图" id="radar" width="240" height="240"></canvas>
      <div id="numbers"></div><div id="feed"></div><span id="tip"></span>
      <div class="status"><div class="health">${icon('heart')}<b id="hp"></b><i><em id="life"></em></i></div>
      <div class="ammo"><span id="gun"></span><b id="rounds"></b><small id="stock"></small></div></div>
      <div class="slots" id="slots"></div>
      <div id="reticle" class="ret r${p.reticle}"><i></i><b></b></div>
      <div id="marker" class="ret">${icon('hit')}</div><div id="wound"></div>
      <div id="action"></div><div id="banner"></div><div id="table"></div>
      ${touch ? pad : ''}
    </div>`
    this.el = parent.firstElementChild as HTMLElement
    for (const e of this.el.querySelectorAll<HTMLElement>('[id]')) this.refs[e.id] = e
    this.map = (this.refs.radar as HTMLCanvasElement).getContext('2d')!
    this.el.classList.toggle('practice', training(s.options.mode))
    this.el.classList.toggle('teaching', Boolean(school))
    this.resize()
  }
  onEvent(e: GameEvent, s: State, id: number) {
    if (e.type !== 'shot') return
    if (e.hit === id) {
      this.damage = 0.56
      const me = s.actors[id]
      this.bearing = Math.atan2(e.from.x - me.x, me.z - e.from.z)
    }
    if (e.by === id && e.hit >= 0) {
      this.hit = 0.17
      this.refs.marker.style.color = e.down ? '#ff8546' : e.head ? '#ffd143' : 'white'
      this.notice = e.down ? 0.86 : 0.37
      this.refs.action.textContent = `${e.down ? '击倒  ' : ''}${e.head ? '爆头  ' : ''}+${e.damage}`
    }
    if (e.down) {
      this.logTime = 3.8
      this.feed.unshift(playerName(s, e.by, id) + '  ›  ' + playerName(s, e.hit, id))
      this.feed.length = Math.min(3, this.feed.length)
      this.refs.feed.textContent = this.feed.join('\n')
    }
  }
  private text(id: string, text: string) {
    const el = this.refs[id]
    if (el.textContent !== text) el.textContent = text
  }
  private radar(s: State, id: number) {
    const c = this.map
    const f = fields[s.options.map],
      me = s.actors[id]
    const large = c.canvas.classList.contains('big-map')
    const px = large ? 960 : 240
    if (c.canvas.width !== px) c.canvas.width = c.canvas.height = px
    c.setTransform(px / 240, 0, 0, px / 240, 0, 0)
    c.clearRect(0, 0, 240, 240)
    c.save()
    c.translate(120, 120)
    const unit = 212 / Math.max(f.width, f.length)
    c.scale(unit, unit)
    c.fillStyle = '#211d19ed'
    c.fillRect(-f.width / 2, -f.length / 2, f.width, f.length)
    if (large) {
      c.strokeStyle = '#ffeec427'
      c.lineWidth = 0.28
      for (let x = -f.width / 2; x < f.width / 2; x += 5)
        for (let z = -f.length / 2; z < f.length / 2; z += 5) c.strokeRect(x, z, 5, 5)
    }
    for (const [index, q] of f.blocks.entries()) {
      if (q.kind === 'glass' && s.broken.includes(index)) continue
      c.fillStyle = q.h > 1.3 ? '#bdb399' : '#706857'
      c.fillRect(q.x - q.w / 2, q.z - q.l / 2, q.w, q.l)
    }
    if (s.options.mode === 'zone') {
      const flag = f.flags[s.flag]
      const tint = '#' + flagColor(s.occupier, me.team).toString(16).padStart(6, '0')
      c.fillStyle = tint + '88'
      c.strokeStyle = tint
      c.lineWidth = 0.48
      c.beginPath()
      c.arc(flag.x, flag.z, zoneRadius, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      const left = zoneInterval - (s.elapsed % zoneInterval)
      if (left <= 7 && s.time > left) {
        const next = f.flags[(s.flag + 1) % f.flags.length]
        c.strokeStyle = '#fff5cf'
        c.lineWidth = 0.58
        c.beginPath()
        c.arc(next.x, next.z, zoneRadius, 0, 2 * Math.PI)
        c.stroke()
      }
    }
    if (s.salvage) {
      for (const p of s.salvage.caches)
        if (!p.open) {
          c.fillStyle = '#ffcc61'
          c.fillRect(p.x - 1, p.z - 1, 2, 2)
        }
      for (const p of s.salvage.exits) {
        c.fillStyle = '#55f9ae'
        c.beginPath()
        c.arc(p.x, p.z, exitRadius, 0, Math.PI * 2)
        c.fill()
      }
    }
    if (s.bomb) {
      c.font = 'bold 4px Arial'
      for (const [i, p] of s.bomb.sites.entries()) {
        c.fillStyle = i ? '#62fbef' : '#ffb033'
        c.fillText(i ? 'B' : 'A', p.x - 1, p.z + 1)
      }
      if (s.bomb.carrier < 0 || me.team === s.bomb.offense) {
        const p = s.bomb.device
        c.fillStyle = '#ff6b32'
        c.fillRect(p.x - 0.88, p.z - 0.88, 1.76, 1.76)
      }
    }
    const goal = large ? routeTarget(s, me) : undefined
    let route = false
    if (goal && flat(me, goal) > (s.salvage ? 2.8 : zoneRadius)) {
      this.nav ??= new Navigator(f)
      const line = this.nav.trail(me, goal)
      if (line.length) {
        route = true
        c.save()
        c.lineCap = 'round'
        c.lineJoin = 'round'
        c.beginPath()
        c.moveTo(me.x, me.z)
        for (const pos of line) c.lineTo(pos.x, pos.z)
        c.lineWidth = 1.3
        c.strokeStyle = '#160f0d'
        c.stroke()
        c.lineWidth = 0.66
        c.strokeStyle = '#ffe86b'
        c.setLineDash([0.94, 0.75])
        c.stroke()
        c.restore()
      }
    }
    for (const a of s.actors) {
      if (a.hp <= 0 || a.id === id) continue
      if (a.team !== me.team && !training(s.options.mode) && a.kick < 0.001 && !s.tactics?.reveal[id])
        continue
      c.fillStyle = a.team === me.team ? '#77adff' : '#ff5735'
      c.beginPath()
      c.arc(a.x, a.z, 1.08, 0, Math.PI * 2)
      c.fill()
    }
    if (large) {
      c.font = 'bold 9px sans-serif'
      c.fillStyle = '#e4fff5'
      c.textAlign = 'center'
      c.save()
      c.scale(1 / unit, 1 / unit)
      c.fillText('北  /  ' + f.name, 0, -110)
      c.fillText(
        route
          ? s.salvage
            ? '黄线为路线　绿色撤离点　橙色物资箱'
            : '黄线为路线　白圈为下一信标'
          : s.salvage
            ? '绿色撤离点　橙色物资箱'
            : s.bomb
              ? '橙色装置　A / B 目标区域'
              : '蓝色队友　红色枪声',
        0,
        115,
      )
      c.restore()
      if (s.salvage) {
        c.font = 'bold 2.5px sans-serif'
        c.fillStyle = '#142e35'
        s.salvage.exits.forEach((p, i) => c.fillText('E' + (i + 1), p.x, p.z + 0.8))
      }
    }
    c.translate(me.x, me.z)
    c.rotate(me.yaw)
    c.beginPath()
    c.moveTo(0, -2.5)
    c.lineTo(1.88, 1.96)
    c.lineTo(0, 1.15)
    c.lineTo(-1.88, 1.96)
    c.closePath()
    c.fillStyle = 'white'
    c.strokeStyle = '#12333c'
    c.lineWidth = 0.4
    c.stroke()
    c.fill()
    c.restore()
  }
  update(
    s: State,
    id: number,
    dt: number,
    prefs: Preferences,
    showBoard: boolean,
    ratio: number,
    showHelp: boolean,
    optic: number,
    latency?: number,
  ) {
    const me = s.actors[id],
      mode = s.options.mode,
      rule = modes[mode],
      mag = me.gear[me.slot],
      g = guns[mag.gun]
    this.dt += dt
    this.frames++
    if (this.dt >= 0.5) {
      this.fps = Math.round(this.frames / this.dt)
      this.dt = 0
      this.frames = 0
    }
    if (this.frames % 4 === 1) this.radar(s, id)
    this.text(
      'numbers',
      prefs.fps
        ? this.fps + ' FPS\n' + (latency === undefined ? ratio.toFixed(2) + '×' : latency + ' ms')
        : '',
    )
    const self = me.team,
      enemy = Math.max(...s.scores.filter((_, n) => n !== self))
    this.text('blue', String(Math.floor(s.scores[self])))
    this.text('red', String(training(mode) ? rule.target : Math.floor(enemy)))
    this.text('clock', timeLabel(s.time))
    this.text(
      'mode',
      roundBased(mode)
        ? s.options.ranked
          ? '排位 第' + s.round + '局'
          : '第 ' + s.round + ' 回合'
        : mode === 'zone'
          ? s.occupier === -2
            ? '争夺中'
            : s.occupier < 0
              ? '占领信标'
              : s.occupier === self
                ? '我方占领'
                : '敌方占领'
          : rule.title,
    )
    this.text('hp', String(me.hp))
    this.refs.life.style.transform = 'scaleX(' + clamp(me.hp / 100, 0, 1) + ')'
    this.text('gun', g.name)
    this.text('rounds', me.slot === 2 ? '—' : String(mag.left))
    this.text('stock', me.slot === 2 ? '近战' : training(mode) ? '/ ∞' : '/ ' + mag.stock)
    const wep = me.slot + '-' + me.gear.map((v) => v.gun).join('.')
    if (this.weapon !== wep) {
      this.weapon = wep
      this.refs.slots.innerHTML = me.gear
        .map(
          ({ gun }, i) =>
            `<button data-control="slot${i}" aria-label="切换${guns[gun].name}" class="${me.slot === i ? 'equipped' : ''}"><small>${i + 1}</small>${gunArt(gun)}<b>${guns[gun].name}</b></button>`,
        )
        .join('')
    }
    const spectator = cameraActor(s, id)
    const weapon = guns[spectator.gear[spectator.slot].gun]
    const magnified = throughScope(weapon, optic, spectator.ads, prefs.third)
    this.el.classList.toggle('scoped', magnified)
    if (magnified) {
      this.rangeUpdate -= dt
      if (this.rangeUpdate <= 0) {
        this.rangeUpdate = 0.095
        this.text('optic-name', zoomOf(weapon, optic) + '×')
        const { dist } = trace(
          fields[s.options.map],
          s,
          spectator,
          fwd(spectator.yaw, spectator.pitch + spectator.kick),
        )
        this.text('range-meter', dist >= weapon.range ? '— m' : Math.max(1, Math.round(dist)) + ' m')
      }
    } else this.rangeUpdate = 0
    this.refs.bearing.style.opacity = String(clamp(this.damage / 0.23, 0, 1))
    if (this.damage > 0) this.refs.bearing.style.transform = 'rotate(' + wrap(this.bearing - me.yaw) + 'rad)'
    let banner = ''
    if (s.phase === 'count') banner = fields[s.options.map].name + '　' + Math.ceil(s.time)
    else if (s.phase === 'break')
      banner = s.winner === -1 ? '本轮战平' : s.winner === self ? '拿下本轮' : '本轮失利'
    else if (me.hp <= 0) banner = roundBased(mode) ? '观战队友' : '重新部署　' + Math.ceil(me.dead)

    this.refs.marker.style.opacity = String(clamp(this.hit / 0.12, 0, 1))
    this.refs.wound.style.opacity = String(clamp(this.damage / 0.35, 0, 1))
    if (this.notice <= 0)
      this.text(
        'action',
        me.reload > 0
          ? '换弹中  ' + me.reload.toFixed(1) + 's'
          : mag.left === 0 && !mag.stock
            ? '弹药耗尽 · 切换武器'
            : '',
      )
    this.hit -= dt
    this.notice -= dt
    this.damage -= dt
    this.logTime -= dt
    if (this.logTime <= 0 && this.feed.length) {
      this.feed = []
      this.text('feed', '')
    }
    const touch = this.el.classList.contains('touch')
    const keys = this.device.keys
    const useKey = displayCode(keys.KeyF)
    let tip = ''
    if (this.school && s.phase === 'active') {
      tip = this.school.prompt(me, this.device, touch)
    } else if (showHelp && s.phase === 'active' && s.elapsed < 8 && me.shots < 3) {
      tip = touch
        ? '左侧移动 · 右侧滑动瞄准 · 按住开火'
        : [keys.KeyW, keys.KeyA, keys.KeyS, keys.KeyD].map(displayCode).join('') +
          ' 移动 · 点击开火 · ' +
          displayCode(keys.KeyR) +
          ' 换弹'
    } else if (training(mode) && me.kills < 2) {
      tip = '对准移动靶　·　爆头奖励额外分数'
    }
    if (mode === 'zone' && s.phase === 'active' && me.hp > 0 && !tip) {
      const flags = fields[s.options.map].flags
      const goal = flags[s.flag],
        d = flat(me, goal),
        left = zoneInterval - (s.elapsed % zoneInterval)
      const location =
        d < zoneRadius
          ? '守住 ' + (s.flag + 1) + ' 号'
          : bearing(me, goal) + ' ' + (s.flag + 1) + ' 号 · ' + Math.ceil(d) + ' m'
      tip =
        location +
        (s.time <= left
          ? ' · 最后据点'
          : left <= 7
            ? ' · ' + Math.ceil(left) + ' 秒后 ' + bearing(me, flags[(s.flag + 1) % flags.length])
            : '')
    }
    if (s.salvage) {
      const m = s.salvage
      this.text('red', String(m.required))
      this.text('blue', String(m.bag.length))
      this.text('mode', m.bag.length >= m.required ? '前往撤离' : '搜集物资')
      this.text('armor', '甲 ' + me.armor + ' · 药 ' + (m.kits[id] ?? 0))
      const target = m.targets[id]
      const goal = routeTarget(s, me)
      if (goal) {
        const arrow = bearing(me, goal)
        tip =
          arrow +
          ' ' +
          (m.bag.length >= m.required ? '撤离点' : '物资箱') +
          ' ' +
          Math.ceil(flat(me, goal)) +
          ' m'
      }
      const progress = Math.floor(m.progress[id] * 100)
      if (target >= 0)
        tip =
          '按住' +
          (touch ? '搜索键' : ' ' + useKey + ' ') +
          ' · ' +
          salvageGoods[m.caches[target].item].name +
          ' ' +
          progress +
          '%'
      else if (target < -1) tip = '正在撤离 · ' + progress + '%'
      if (me.hp <= 0) banner = '等待小队撤离'
    }
    if (s.tactics) {
      const t = s.tactics
      const wait = Math.ceil(t.wait[id])
      const action = skills[t.abilities[id]]
      this.text(
        'armor',
        action.name +
          ' · ' +
          (wait ? wait + 's' : touch ? '就绪' : useKey) +
          (me.armor ? ' · 甲 ' + me.armor : ''),
      )
      if (t.reveal[id] > 0) tip = '声呐定位 · ' + Math.ceil(t.reveal[id]) + 's'
      else if (t.pulse[id] > 0) tip = action.name
    }
    if (s.cup) {
      this.text('mode', ['八强', '半决赛', '决赛'][s.round - 1] ?? '决赛')
      if (s.phase === 'count') banner = '对手 ' + s.actors[1].name + '　' + Math.ceil(s.time)
      else if (s.phase === 'break') banner = '晋级' + (s.round === 1 ? '半决赛' : '决赛')
    }
    if (s.bomb) {
      const b = s.bomb,
        attack = me.team === b.offense
      const use = touch ? '按住交互' : '按住 ' + useKey
      this.text('mode', b.planted ? '装置启动' : (attack ? '进攻' : '防守') + ' · 第 ' + s.round + ' 局')
      this.text('armor', '甲 ' + me.armor + ' · ' + b.cash[id] + ' 点')
      if (s.phase === 'count') {
        banner = ''
        tip = ''
        const stamp = [s.round, Math.ceil(s.time), b.cash[id], b.orders[id].join('.')].join('~')
        if (this.buyKey !== stamp) {
          this.refs.store.innerHTML = shop(s, id)
          this.buyKey = stamp
        }
      } else {
        if (this.buyKey) {
          this.buyKey = ''
          this.refs.store.replaceChildren()
        }
        if (b.operator >= 0) tip = (b.planted ? '解除' : '安装') + '中 ' + Math.floor(b.progress * 100) + '%'
        else if (b.planted) tip = (b.armed ? 'B' : 'A') + ' 点 · ' + (attack ? '保护装置' : use + ' 解除')
        else if (attack && b.carrier === id) tip = '携带装置 · 进 A / B 区' + use
        else if (b.carrier === -1) tip = attack ? '前往橙点拾取装置' : '防守 A / B 区'
        else tip = attack ? '掩护携带者' : '防守 A / B 区'
      }
    }
    this.text('banner', banner)

    if (tip !== this.lastHint) {
      this.text('tip', tip)
      this.lastHint = tip
    }
    if (showBoard) {
      const key = s.salvage
        ? [s.salvage.kits[id], ...s.salvage.bag].join('.')
        : s.actors.map((a) => [a.bot, a.kills, a.deaths, a.dealt].join('.')).join(',')
      if (key !== this.scores || !this.boardVisible)
        this.refs.table.innerHTML = s.salvage ? bag(s, id) : board(s, id)
      this.scores = key
    } else if (this.boardVisible) this.refs.table.replaceChildren()
    this.boardVisible = showBoard
  }
}

import { type GameEvent, type State, modes, training, roundBased } from '../core/arena'
import { guns, opticsZoom } from '../core/gear'
import { fields } from '../core/maps'
import { timeLabel, clamp } from '../core/math'
import { type Preferences } from '../core/settings'
import { icon, type Icon } from './icons'
import { board, btn } from './screens'

const ctrl = (k: string, name: string, glyph: Icon, cls = '') =>
  `<button data-control="${k}" aria-label="${name}" class="control ${cls}">${icon(glyph)}</button>`
const playerName = (s: State, id: number, me: number) => (id === me ? '你' : (s.actors[id]?.name ?? '队员'))
export class Hud {
  private el: HTMLElement
  private refs: Record<string, HTMLElement> = {}
  private damage = 0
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
  private map: CanvasRenderingContext2D
  constructor(parent: HTMLElement, s: State, p: Preferences, touch: boolean) {
    const pad = `<div class="thumbpad">
      <div data-control="stick" class="stick"><div class="arrows">
      ${ctrl('forward', '向前', 'jump')}${ctrl('back', '后退', 'down')}${ctrl('left', '向左', 'back')}${ctrl('right', '向右', 'go')}</div><i></i></div>
      ${ctrl('fire', '开火', 'fire', 'fire')}${ctrl('ads', '瞄准', 'aim', 'ads')}
      ${ctrl('reload', '换弹', 'reload', 'load')}${ctrl('jump', '跳跃', 'jump', 'jump')}
      ${ctrl('crouch', '蹲伏或滑铲', 'down', 'crouch')}${p.leftFire ? ctrl('fire', '左手开火', 'fire', 'alt-fire') : ''}
    </div>`
    parent.innerHTML = `<div class="hud ui ${touch ? 'touch' : 'keys'}" style="--touch-scale:${p.touchSize}">
      <div class="top-score" data-control="board"><strong id="blue"></strong><div><span id="clock"></span><small id="mode"></small></div><strong id="red"></strong></div>
      <div class="hud-tools">${btn('pause', '', 'pause', 'small', '暂停')}</div>
      <canvas id="radar" width="240" height="240"></canvas>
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
  }
  onEvent(e: GameEvent, s: State, id: number) {
    if (e.type !== 'shot') return
    if (e.hit === id) this.damage = 0.35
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
    c.clearRect(0, 0, 240, 240)
    c.save()
    c.translate(120, 120)
    const unit = 212 / Math.max(f.width, f.length)
    c.scale(unit, unit)
    c.fillStyle = '#172d3cd9'
    c.fillRect(-f.width / 2, -f.length / 2, f.width, f.length)
    for (const q of f.blocks) {
      c.fillStyle = q.h > 1.3 ? '#9eb1b5' : '#506d78'
      c.fillRect(q.x - q.w / 2, q.z - q.l / 2, q.w, q.l)
    }
    if (s.options.mode === 'zone') {
      const flag = f.flags[s.flag]
      c.fillStyle = '#ffbf3e88'
      c.beginPath()
      c.arc(flag.x, flag.z, 4.2, 0, Math.PI * 2)
      c.fill()
    }
    for (const a of s.actors) {
      if (a.hp <= 0 || a.id === id) continue
      if (a.team !== me.team && !training(s.options.mode) && a.kick < 0.001) continue
      c.fillStyle = a.team === me.team ? '#74ffdf' : '#ff6b52'
      c.beginPath()
      c.arc(a.x, a.z, 1.08, 0, Math.PI * 2)
      c.fill()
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
        ? this.fps + ' FPS  ·  ' + (latency === undefined ? ratio.toFixed(2) + '×' : latency + ' ms')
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
        ? '第 ' + s.round + ' 回合'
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
            `<button data-control="slot${i}" aria-label="切换${guns[gun].name}" class="${me.slot === i ? 'equipped' : ''}"><small>${i + 1}</small>${guns[gun].name}</button>`,
        )
        .join('')
    }
    this.el.classList.toggle(
      'scoped',
      me.ads > 0.85 && !prefs.third && (optic === 1 ? g.zoom : opticsZoom[optic]) > 2.4,
    )
    let banner = ''
    if (s.phase === 'count') banner = fields[s.options.map].name + '　' + Math.ceil(s.time)
    else if (s.phase === 'break')
      banner = s.winner === -1 ? '本轮战平' : s.winner === self ? '拿下本轮' : '本轮失利'
    else if (me.hp <= 0) banner = roundBased(mode) ? '观战队友' : '重新部署　' + Math.ceil(me.dead)
    this.text('banner', banner)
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
    let tip = ''
    if (showHelp && s.phase === 'active' && s.elapsed < 8 && me.shots < 3) {
      tip = touch ? '左侧移动 · 右侧滑动瞄准 · 按住开火' : 'WASD 移动 · 点击开火 · 右键开镜 · R 换弹'
    } else if (training(mode) && me.kills < 2) {
      tip = '对准移动靶　·　爆头奖励额外分数'
    }
    if (tip !== this.lastHint) {
      this.text('tip', tip)
      this.lastHint = tip
    }
    if (showBoard) {
      const key = s.actors.map((a) => [a.kills, a.deaths, a.dealt].join('.')).join(',')
      if (key !== this.scores || !this.boardVisible) this.refs.table.innerHTML = board(s, id)
      this.scores = key
    } else if (this.boardVisible) this.refs.table.replaceChildren()
    this.boardVisible = showBoard
  }
}

import { lettering, insignia, stamp, illustration, gunArt, sightArt } from './symbols'
import { displayCode, type Binding, type Device } from '../core/bindings'
import { type Icon, icon } from './icons'
import { level, type Profile } from '../core/profile'
import { guns, primary, secondaries, patterns, skins, optics } from '../core/gear'
import { modes, type Options, type Mode, type State } from '../core/arena'
import { fields } from '../core/maps'
import { type Preferences } from '../core/settings'
import { timeLabel } from '../core/math'
import { sortie, type Sortie } from '../core/career'

export const btn = (action: string, txt: string, ico?: Icon, cls = '', hint = txt) =>
  `<button type="button" data-act="${action}" class="${cls}" aria-label="${hint}">${ico ? icon(ico) : ''}${txt ? '<span>' + txt + '</span>' : ''}</button>`
const small = (action: string, label: string, ico: Icon) => btn(action, '', ico, 'small', label)
const coin = (p: Profile) => `<span class="coin">${icon('coins')}${p.credits.toLocaleString('zh-CN')}</span>`
export const difficulties = ['新手', '标准', '精英']
const brief: Record<Mode, string> = {
  duel: '1 VS 1',
  pairs: '2 VS 2',
  team: '5 VS 5',
  rush: '6 人',
  zone: '5 VS 5',
  range: '12 靶',
  salvage: '搜集',
  breach: '5 VS 5',
  skills: '2 VS 2',
  cup: '8 人',
}

const actionButton = (action: Parameters<typeof stamp>[0], label: string) =>
  `<button data-act="${action}" aria-label="${label}">${stamp(action)}<strong>${label}</strong></button>`
function poster(mode: Mode, gun = 0) {
  return `<div class="artwork art-${mode}" aria-hidden="true">${illustration(mode, gun)}</div>`
}
export function home(p: Profile, o: Options) {
  const mode = modes[o.mode]
  const map = o.mode === 'range' ? 3 : o.mode === 'salvage' ? 4 + o.map : o.map
  const difficulty =
    o.mode === 'range'
      ? '移动靶'
      : o.mode === 'salvage'
        ? ['安全区', '警戒区', '高危区'][o.difficulty]
        : difficulties[o.difficulty]
  return `<div class="home ui">
    <header class="home-head">
      <div class="logo"><h1 aria-label="风港行动">${lettering()}</h1><b>BREAKWATER</b></div>
      <div class="tools">${coin(p)}${small('sound', '声音', p.prefs.muted ? 'mute' : 'sound')}${small('settings', '设置', 'settings')}</div>
    </header>
    <button class="identity" data-act="records" aria-label="个人战绩">
      ${insignia()}<span>赤狐小队</span><b>Lv.${level(p)}</b>
      <i><em style="width:${(p.xp % 250) / 2.5}%"></em></i>
    </button>
    <nav class="missions">${actionButton('command', '指挥部')}${actionButton('salvage', '搜打撤')}</nav>
    <div class="hub">
      <button data-act="modes" class="current-mode" aria-label="${mode.title} · 切换模式">
        ${poster(o.mode, p.weapon)}
        <span class="mode-copy"><small>${brief[o.mode]}　${o.mode === 'range' ? '训练' : o.mode === 'salvage' ? '单人' : '人机'}</small><b>${mode.title}</b></span>
        <em>切换模式 ${icon('next')}</em>
      </button>
      <div class="params">
        <button data-act="maps" class="map-select">${stamp('map')}<span>${fields[map].name}</span></button>
        <button data-act="difficulty" class="difficulty"><i class="slope s${o.difficulty}" aria-hidden="true"><u></u><u></u><u></u></i>${difficulty}</button>
      </div>
      <button class="deploy" data-act="start"><span>${o.mode === 'range' ? '进入靶场' : '开始行动'}</span>${stamp('chevrons')}</button>
    </div>
    <nav class="dock">
      ${actionButton('loadout', '军械库')}${actionButton('wardrobe', '外观')}${actionButton('records', '战绩')}${actionButton('guide', '训练')}${actionButton('online', '联机')}
    </nav>
  </div>`
}
export function panel(title: string, inside: string, back = 'home', cls = '') {
  return `<div class="ui overlay ${cls}"><article class="sheet">
    <header class="sub-head">${small(back, '返回', 'back')}<h2>${title}</h2></header>
    <div class="content">${inside}</div>
  </article></div>`
}

export function modesScreen(o: Options) {
  return panel(
    '选择行动',
    `<div class="grid mode-grid">${(Object.keys(modes) as Mode[])
      .map(
        (k) =>
          `<button class="choice ${o.mode === k ? 'active' : ''}" aria-pressed="${o.mode === k}" data-act="mode-${k}"><div class="mode-cover">${poster(k)}<small>${brief[k]}</small></div>
   <b>${modes[k].title}</b><span>${modes[k].note}</span></button>`,
      )
      .join('')}</div>`,
    'home',
    'mode-selector',
  )
}
export function mapsScreen(o: Options) {
  const maps = o.mode === 'salvage' ? fields.slice(4) : fields.slice(0, 3)
  return panel(
    '选择战区',
    `<div class="grid maps">${maps
      .map(
        (f, i) => `<button class="choice ${i === o.map ? 'active' : ''}" data-act="map-${i}">
    <svg viewBox="${-f.width / 2 - 1} ${-f.length / 2 - 1} ${f.width + 2} ${f.length + 2}" class="minimap" aria-hidden="true">
    <rect x="${-f.width / 2}" y="${-f.length / 2}" width="${f.width}" height="${f.length}" fill="#2d2b27" stroke="#938c75" stroke-width=".4"/>
    ${f.blocks.map((q) => `<rect x="${q.x - q.w / 2}" y="${q.z - q.l / 2}" width="${q.w}" height="${q.l}" fill="${q.h > 1.5 ? '#d7c9aa' : '#897f65'}"/>`).join('')}
    ${f.spawns.map((p, j) => `<circle cx="${p.x}" cy="${p.z}" r="${j === 0 ? 1.5 : 0.88}" fill="${j >= 5 ? '#ff673d' : '#7eafff'}"/>`).join('')}</svg>
    <b>${f.name}</b><span>${f.title}</span></button>`,
      )
      .join('')}</div>`,
  )
}
export function guide(d: Device, trained = false) {
  const k = (key: Binding) => displayCode(d.keys[key])
  return panel(
    '训练手册',
    `<div class="brief"><div class="flight-school"><div>${icon('range')}<h3>${trained ? '航校合格' : '航校基础训练'}</h3></div>
    <p>边打边学移动、开镜、命中、装填和换枪。自由练习可直接挑战 12 个移动靶。</p>
    <div class="room-buttons">${btn('academy', trained ? '重温引导' : '开始引导', 'guide', 'primary')}${btn('range', '进入靶场', 'range', 'secondary')}</div></div>
    <h3>键盘和鼠标</h3><dl>
    <dt>移动 / 静步</dt><dd>${k('KeyW')}${k('KeyA')}${k('KeyS')}${k('KeyD')} · ${k('ShiftLeft')}</dd><dt>跳跃 / 滑铲</dt><dd>${k('Space')} · 跑动时 ${k('KeyC')}</dd>
    <dt>开火 / 开镜</dt><dd>左键或 ${k('KeyK')} · 右键或 ${k('KeyL')}</dd><dt>换弹 / 切换武器</dt><dd>${k('KeyR')} · 1 / 2 / 3</dd>
    <dt>探头 / 转向</dt><dd>${k('KeyQ')} / ${k('KeyE')} · 方向键</dd><dt>计分板 / 暂停</dt><dd>${k('Tab')} · Esc</dd></dl>
    <h3>行动规则</h3><p>撤离需靠近箱子按住 ${k('KeyF')} 搜索，在绿色撤离圈内停留。${k('KeyH')} 使用急救包。按 ${k('KeyM')} 查看大地图，${k('Tab')} 查看背包。安全区阵亡会保留物资，警戒和高危区只保留保险格物资。</p><p>双点攻防在准备期点选采购。进攻方把干扰器带到 A 或 B 区，按住 ${k('KeyF')} 安装。防守方到装置旁按住 ${k('KeyF')} 解除。每四轮交换一次攻守，先赢五局获胜。</p><p>特遣对决按 ${k('KeyF')} 使用所选技能。淘汰杯连续赢下三局夺冠，超时平分由守方晋级。</p><h3>双指操作</h3><p>左侧摇杆移动。右侧滑动瞄准，按住开火键也能拖动准星。设置可增大按键，启用左手开火或辅助射击。</p>
    </div>`,
  )
}
const tint = (v: number) => '#' + v.toString(16).padStart(6, '0')
export type ArmTab = 'primary' | 'secondary' | 'optic' | 'paint' | 'skin'
export function locker(p: Profile, tab: ArmTab, sample: number) {
  const cosmetic = tab === 'skin' || tab === 'paint'
  const selected =
    tab === 'skin'
      ? p.skin
      : tab === 'paint'
        ? p.pattern
        : tab === 'optic'
          ? p.optic
          : tab === 'secondary'
            ? p.sidearm
            : p.weapon
  const group = tab === 'skin' ? skins : patterns
  const mask = tab === 'skin' ? p.ownedSkins : p.ownedPaint
  const gear = guns[tab === 'secondary' ? p.sidearm : p.weapon]
  const buttons = cosmetic
    ? group
        .map(
          (x, i) =>
            `<button data-act="sample-${i}" class="swatch ${i === sample ? 'active' : ''}"><i style="background:${tint('tint' in x ? x.tint || gear.tint : x.body)}"></i><b>${x.name}</b><small>${selected === i ? '使用中' : mask & (1 << i) ? '已拥有' : x.cost + ' 券'}</small></button>`,
        )
        .join('')
    : tab === 'optic'
      ? optics
          .map(
            (x, i) =>
              `<button data-act="optic-${i}" class="gear-piece ${selected === i ? 'active' : ''}" aria-pressed="${selected === i}">${sightArt(i)}<b>${x}</b></button>`,
          )
          .join('')
      : (tab === 'secondary' ? secondaries : primary)
          .map(
            (i) =>
              `<button data-act="gun-${i}" aria-pressed="${i === selected}" class="gear-piece ${i === selected ? 'active' : ''}">${gunArt(i)}<span><b>${guns[i].name}</b><small>${guns[i].code}</small></span></button>`,
          )
          .join('')
  return `<div class="ui locker ${tab === 'skin' ? 'clothing' : ''}"><header class="sub-head">${small('home', '返回', 'back')}<h2>${tab === 'skin' ? '作战外观' : '军械库'}</h2>${coin(p)}</header>
    <div class="locker-main sheet">
    ${
      tab === 'skin'
        ? ''
        : `<nav class="tabs">${['主武器', '副武器', '瞄具', '涂装']
            .map((x, i) => {
              const t = ['primary', 'secondary', 'optic', 'paint'][i]
              return btn('tab-' + t, x, undefined, t === tab ? 'active' : '')
            })
            .join('')}</nav>`
    }
    <div class="content"><div class="items">${buttons}</div></div>
    <footer>${
      cosmetic
        ? btn(
            'equip',
            selected === sample
              ? '装备中'
              : mask & (1 << sample)
                ? '装备'
                : '解锁并装备 · ' + group[sample].cost + ' 券',
            selected === sample ? 'check' : 'coat',
            'primary',
          )
        : `<h3>${gear.code}　${gear.type}</h3><div class="stats"><span>伤害 <b>${gear.damage}${gear.pellets > 1 ? ' × ' + gear.pellets : ''}</b></span><span>弹匣 <b>${gear.mag}</b></span><span>射速 <b>${gear.rpm}</b></span></div>`
    }</footer>
    </div></div>`
}

export function settings(p: Preferences, back: string, ranked = false) {
  const slider = (k: keyof Preferences, title: string, lo: number, hi: number, step: number) =>
    `<label class="setting">${title}<input aria-label="${title}" type="range" min="${lo}" max="${hi}" step="${step}" value="${p[k]}" data-pref="${k}"><output>${p[k]}</output></label>`
  const toggle = (k: keyof Preferences, title: string, label?: string) =>
    ranked && (k === 'autoFire' || k === 'assist')
      ? `<div class="setting"><span>${title}</span><button class="toggle" type="button" disabled>排位禁用</button></div>`
      : `<div class="setting"><span>${title}</span>${btn('set-' + k, label ?? (p[k] ? '开启' : '关闭'), undefined, p[k] ? 'toggle enabled' : 'toggle')}</div>`
  return panel(
    '设置',
    `<div class="settings">
    <div class="setting"><span>平台与存档</span>${btn('platform', '查看', 'box', 'toggle')}</div>
    <div class="setting"><span>键位、触控与手柄</span>${btn('config-0', '操作校准', 'aim', 'toggle')}</div>
    ${toggle('quality', '画质', { low: '省电', auto: '自适应', high: '精细' }[p.quality])}
    ${toggle('input', '操作方式', { keys: '键鼠', auto: '自动识别', touch: '触屏' }[p.input])}
    ${slider('sensitivity', '瞄准灵敏度', 0.3, 2.5, 0.1)}
    ${slider('fov', '视场角', 55, 92, 1)}
    ${slider('touchSize', '触控按钮大小', 0.85, 1.35, 0.05)}
    ${toggle('third', '第三人称')}
    ${toggle('reticle', '准星', ['十字', '圆点', '圆环', '青色'][p.reticle])}
    ${toggle('assist', '触控辅助瞄准')}
    ${toggle('autoFire', '对准目标自动开火')}
    ${toggle('invert', '反转纵向')}
    ${toggle('shake', '镜头律动')}
    ${toggle('fps', '性能显示')}
    ${toggle('muted', '静音')}
    ${toggle('music', '大厅配乐')}
    ${slider('musicVolume', '音乐音量', 0, 1, 0.05)}
    ${slider('volume', '音量', 0, 1, 0.05)}
  </div>`,
    back,
  )
}
function reviewLine(row: Sortie) {
  const [mode, map, outcome, online, elapsed, kills, deaths, accuracy, damage, score] = row
  return `<details class="sortie"><summary>
    <b class="outcome-${outcome}">${['失利', '胜利', '平局'][outcome]}</b>
    <div>${modes[mode].title}<small>${fields[map].name} · ${online ? '联机' : '单人'} · ${timeLabel(elapsed)}</small></div>
    <strong>${score} 分</strong>${icon('next')}</summary>
    <div>击倒 ${kills}　阵亡 ${deaths}　命中率 ${accuracy < 0 ? '—' : accuracy + '%'}　伤害 ${damage}</div></details>`
}
export function records(p: Profile) {
  return panel(
    '作战记录',
    `<div class="brief"><div class="record-buttons">${btn('board-1', '排行榜', 'award', 'primary')}${btn('platform', '存档', 'box', 'secondary')}</div><h3>赤狐小队 · Lv.${level(p)}${p.career.trained ? '　·　航校合格' : ''}</h3><p>距下一级还差 ${250 - (p.xp % 250)} 经验</p>
    ${p.career.recent.length ? '<h3>最近行动</h3>' + p.career.recent.map(reviewLine).join('') : ''}
    <dl><dt>行动次数</dt><dd>${p.matches}</dd><dt>胜利</dt><dd>${p.wins}</dd><dt>击倒</dt><dd>${p.kills}</dd><dt>最近命中率</dt><dd>${p.accuracy}%</dd><dt>最高作战分</dt><dd>${p.best}</dd><dt>补给券</dt><dd>${p.credits}</dd></dl></div>`,
  )
}
export function board(s: State, id: number) {
  return `<div class="score-sheet"><header>队员 <i></i><span>击倒</span><span>阵亡</span><span>伤害</span></header>${s.actors
    .filter((a) => a.id === 0 || s.options.mode !== 'range')
    .slice()
    .sort((a, b) => b.kills - a.kills || b.dealt - a.dealt)
    .map(
      (a) =>
        `<div class="${a.team === s.actors[id].team ? 'friend' : 'enemy'}">${a.id === id ? '你' : a.name}${a.bot ? '<small>AI</small>' : ''}<i></i><span>${a.kills}</span><span>${a.deaths}</span><span>${a.dealt}</span></div>`,
    )
    .join('')}</div>`
}
export function pause(online = false) {
  return panel(
    online ? '联机菜单' : '已暂停',
    `<nav class="pause-menu">${online ? '<p class="paused-online">对局仍在继续。单挑中主动退出将判负。</p>' : ''}${btn('resume', '继续行动', 'play', 'primary')}${btn('settings', '设置', 'settings')}${online ? '' : btn('restart', '重新开始', 'reload')}${btn('exit', '退出到大厅', 'home')}</nav>`,
    'resume',
    'narrow',
  )
}
export function result(
  s: State,
  id: number,
  points: number,
  credits: number,
  xp: number,
  online = false,
  extra = '',
) {
  const winner = s.winner
  const win = winner === s.actors[id].team
  const own = s.actors[id].team
  const [, , , , time, kills, deaths, accuracy, damage] = sortie(s, id, points, online)
  const displayed = [s.scores[own], Math.max(...s.scores.filter((_, team) => team !== own))]
  return `<div class="ui overlay end"><article class="sheet">
    <header class="finish ${win ? 'victory' : ''}">${insignia()}<div><span>${modes[s.options.mode].title}　/　${fields[s.options.map].name}</span><h2>${s.forfeit ? '对手离场 · 判胜' : winner === -1 ? '平局' : win ? '行动成功' : '行动失利'}</h2></div><strong>${s.forfeit ? '—' : s.salvage ? s.salvage.bag.length + ' 件' : s.options.mode === 'range' ? s.scores[0] + ' / ' + modes.range.target : displayed.map((n) => Math.floor(n)).join(' : ')}</strong></header>
    <div class="content"><div class="performance">
    <div>击倒 / 阵亡<b>${kills} / ${deaths}</b></div><div>命中率<b>${accuracy < 0 ? '—' : accuracy + '%'}</b></div>
    <div>伤害<b>${damage}</b></div><div>战斗用时<b>${timeLabel(time)}</b></div></div>
    <div class="earn"><span>作战分 <b>${points}</b></span><span>补给券 <b>+${credits}</b></span><span>经验 <b>+${xp}</b></span></div>
    ${extra}
    ${s.options.mode === 'range' ? '' : `<details class="team-details"><summary>${icon('squad')} 全员战况 ${icon('next')}</summary>${board(s, id)}</details>`}
    </div>
    <footer>${btn('home', '返回大厅', 'home')}${online ? btn('online', '联机大厅', 'squad', 'primary') : btn('restart', '再来一局', 'reload', 'primary')}</footer>
  </article></div>`
}

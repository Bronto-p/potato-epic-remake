import { gunArt, heroArt, insignia, lettering, mapArt, modeArt, sightArt } from './symbols'
import { title } from './identity'
import { displayCode, type Binding, type Device } from '../core/bindings'
import { type Icon, icon } from './icons'
import { level, type Profile } from '../core/profile'
import { guns, primary, secondaries, patterns, skins, optics } from '../core/gear'
import { modes, training, type Options, type Mode, type State } from '../core/arena'
import { fields, planBlocks } from '../core/maps'
import { type Preferences } from '../core/settings'
import { clamp, timeLabel } from '../core/math'
import { contracts, rankTitle, sortie, type Sortie } from '../core/career'
import { skills } from '../core/operations'

export const btn = (action: string, txt: string, ico?: Icon, cls = '', hint = txt) =>
  `<button type="button" data-act="${action}" class="${cls}" aria-label="${hint}">${ico ? icon(ico) : ''}${txt ? '<span>' + txt + '</span>' : ''}</button>`
const small = (action: string, label: string, ico: Icon, cls = '') =>
  btn(action, '', ico, 'small ' + cls, label)
const coin = (p: Profile) => `<span class="coin">${icon('coins')}${p.credits.toLocaleString('zh-CN')}</span>`
export const difficulties = ['新手', '标准', '精英']
const danger = ['安全区', '警戒区', '高危区']

// Each mode owns a number, a colour and a one-word tag. They follow it from
// the lobby wall to the setup screen, the match intro and the results.
export const signs: Record<Mode, { tag: string; hue: string; size: string; short: string }> = {
  duel: { tag: 'DUEL', hue: 'orange', size: '1V1', short: '单挑' },
  pairs: { tag: 'DUOS', hue: 'orange', size: '2V2', short: '双人' },
  skills: { tag: 'SKILLS', hue: 'red', size: '2V2', short: '技能' },
  salvage: { tag: 'EXTRACT', hue: 'yellow', size: '1-3 人', short: '搜打撤' },
  team: { tag: 'TEAM', hue: 'blue', size: '5V5', short: '团队' },
  breach: { tag: 'BOMB', hue: 'blue', size: '5V5', short: '爆破' },
  zone: { tag: 'ZONE', hue: 'blue', size: '5V5', short: '据点' },
  rush: { tag: 'RUSH', hue: 'blue', size: '6 人', short: '混战' },
  cup: { tag: 'CUP', hue: 'red', size: '8 人', short: '淘汰杯' },
  range: { tag: 'RANGE', hue: 'pink', size: '12 靶', short: '靶场' },
}
const families: Mode[][] = [
  ['duel', 'pairs', 'skills'],
  ['salvage'],
  ['team', 'breach', 'zone', 'rush'],
  ['cup'],
  ['range'],
]
const mapOf = (o: Options) => (o.mode === 'range' ? 3 : o.mode === 'salvage' ? 4 + o.map : o.map)
const levelOf = (o: Options) =>
  o.mode === 'range' ? '移动靶' : (o.mode === 'salvage' ? danger : difficulties)[o.difficulty]
const tag = (n: string, word: string) => `<i class="tag"><u></u><em>${n}</em> ${word}</i>`
const go = '<i class="go">GO<b>&gt;</b></i>'

type Card = {
  n: string
  word: string
  name: string
  hue: string
  act: string
  chip?: string
  note: string
  foot: string
  art: string
}
const card = (c: Card) =>
  `<button class="card ${c.hue}" data-act="${c.act}" aria-label="${c.name} · ${c.note}">
    ${c.art}<span class="face">${tag(c.n, c.word)}<strong>${c.name}${c.chip ? `<small>${c.chip}</small>` : ''}</strong><span>${c.note}</span></span>
    <span class="foot">${c.foot}${go}</span></button>`

export function home(p: Profile, o: Options) {
  const c = p.career
  const ready = contracts(c).filter((r) => !r.claimed && r.progress >= r.goal).length
  return `<div class="home ui">
    <header class="home-head"><h1 aria-label="${title}">${lettering()}</h1></header>
    <nav class="side">
      <button class="strip orange" data-act="start" aria-label="立即开战"><i>${icon('play')}</i><span><b>立即开战</b><small>${signs[o.mode].short} · ${fields[mapOf(o)].name} · ${levelOf(o)}</small></span><em>&gt;</em></button>
      <button class="strip dark" data-act="command" aria-label="指挥部"><i>${icon('flag')}</i><span><b>指挥部</b><small>${ready ? ready + ' 份委托可领奖' : '剧情 ' + Math.min(5, c.chapter + 1) + ' / 5 · 每日委托'}</small></span>${ready ? `<sup>${ready}</sup>` : ''}<em>&gt;</em></button>
    </nav>
    <button class="identity" data-act="records" aria-label="个人战绩">
      <i class="mug">${heroArt(p.skin)}</i><span><b>${skins[p.skin].name}</b><small>${rankTitle(c.elo)} · ${c.elo} 分</small></span><u>LV ${level(p)}</u>
      <i class="bar"><em style="width:${(p.xp % 250) / 2.5}%"></em></i>
    </button>
    <button class="hint" data-act="wardrobe" aria-label="换装"><u></u>点人物 · 衣柜换装</button>
    <div class="hub">
      <div class="card orange duel">${modeArt('duel')}
        <button class="face" data-act="mode-duel" aria-label="对枪 · 选择地图">${tag('01', 'DUEL')}<strong>对枪<small>1V1 · 2V2</small></strong><span>每局换枪，先赢三局</span></button>
        <span class="trio">${(['skills', 'duel', 'pairs'] as const)
          .map(
            (m, i) =>
              `<button class="${['red', 'orange', 'cyan'][i]}" data-act="mode-${m}" aria-label="${modes[m].title}"><b>${signs[m].short}</b><small>${signs[m].size}</small></button>`,
          )
          .join('')}</span></div>
      ${card({ n: '02', word: 'EXTRACT', name: '搜打撤', hue: 'yellow', act: 'mode-salvage', note: '搜刮 · 交火 · 带着物资离开', foot: '进场', art: modeArt('salvage') })}
      ${card({ n: '03', word: 'TEAM', name: '5V5', hue: 'blue', act: 'mode-team', chip: '合集', note: '团队 · 爆破 · 据点 · 混战', foot: '选择模式', art: modeArt('team') })}
      ${card({ n: '04', word: 'CUP', name: '淘汰杯', hue: 'red', act: 'mode-cup', chip: '8 人', note: '单败淘汰，连赢三场夺冠', foot: '报名', art: modeArt('cup') })}
      ${card({ n: '05', word: 'TRAINING', name: '训练', hue: 'pink', act: 'mode-range', note: '新手教学 · 移动靶', foot: '进靶场', art: modeArt('range') })}
      <div class="pair">
        <button class="strip cyan" data-act="online"><span><b>联机</b><small>匹配 · 排位</small></span><em>&gt;</em></button>
        <button class="strip green" data-act="friends"><span><b>组队</b><small>六位房间码</small></span><em>&gt;</em></button>
      </div>
      <button class="card wide purple" data-act="wardrobe" aria-label="衣柜"><span class="face">${tag('07', 'WARDROBE')}<strong>衣柜</strong></span><i class="fan">${heroArt((p.skin + 1) % 6)}${heroArt((p.skin + 3) % 6)}</i>${go}</button>
      <button class="card wide steel" data-act="loadout" aria-label="枪械"><span class="face">${tag('08', 'GUNS')}<strong>枪械</strong></span><i class="fan">${gunArt(p.weapon)}</i>${go}</button>
    </div>
    <nav class="dock">
      ${small('guide', '操作说明', 'guide')}${small('board-1', '排行榜', 'award')}${small('warehouse', '仓库', 'box')}
      ${coin(p)}${small('sound', '声音', p.prefs.muted ? 'mute' : 'sound')}${small('fullscreen', '全屏', 'expand')}${small('settings', '设置', 'settings')}
    </nav>
  </div>`
}

export function panel(name: string, inside: string, back = 'home', cls = '', word = 'MENU') {
  return `<div class="ui overlay ${cls}"><article class="sheet">
    <header class="sub-head">${small(back, '返回', 'back')}<i class="plaque">${word}</i><h2>${name}</h2></header>
    <div class="content">${inside}</div>
  </article></div>`
}

const plan = (n: number) => {
  const f = fields[n]
  return `<svg viewBox="${-f.width / 2 - 1} ${-f.length / 2 - 1} ${f.width + 2} ${f.length + 2}" class="minimap" aria-hidden="true">
    <rect x="${-f.width / 2}" y="${-f.length / 2}" width="${f.width}" height="${f.length}" fill="#14151bd9"/>
    ${planBlocks(f)
      .map(
        (q) =>
          `<rect x="${q.x - q.w / 2}" y="${q.z - q.l / 2}" width="${q.w}" height="${q.l}" fill="${q.h > 1.3 ? '#f4f0e6' : '#9c988d'}"/>`,
      )
      .join('')}
    ${f.spawns.map((s, j) => `<circle cx="${s.x}" cy="${s.z}" r="1.1" fill="${j >= 5 ? '#f0504a' : '#5b8cff'}"/>`).join('')}</svg>`
}
export function setup(o: Options, p: Profile) {
  const sign = signs[o.mode],
    rule = modes[o.mode]
  const family = families.find((f) => f.includes(o.mode))!
  const range = o.mode === 'range'
  const maps = range ? [3] : o.mode === 'salvage' ? [4, 5, 6, 7] : [0, 1, 2]
  const now = mapOf(o)
  return `<div class="ui overlay setup ${sign.hue}">
    <header class="big-head">${small('home', '返回', 'back')}<h2><i>${sign.tag}</i><small>${sign.size}</small><b>${rule.title}</b></h2><p>${rule.note}</p>${coin(p)}</header>
    ${
      family.length > 1
        ? `<nav class="tabs">${family
            .map(
              (m, i) =>
                `<button data-act="mode-${m}" class="tab ${m === o.mode ? 'active' : ''}" aria-pressed="${m === o.mode}">${tag('0' + (i + 1), signs[m].tag)}<b>${signs[m].short}</b><small>${signs[m].size}</small></button>`,
            )
            .join('')}</nav>`
        : ''
    }
    <section class="stage">${mapArt(now)}<div class="legend">${plan(now)}</div>
      <div class="caption"><b>${fields[now].name}</b><small>${fields[now].title}</small></div></section>
    <aside class="brief-card">
      <div class="picks">${maps
        .map(
          (n, i) =>
            `<button data-act="map-${i}" class="pick ${n === now ? 'active' : ''}" aria-pressed="${n === now}">${mapArt(n)}<b>${fields[n].name}</b></button>`,
        )
        .join('')}</div>
      ${
        range
          ? `<div class="row"><span>项目</span><div class="seg">${btn('academy', p.career.trained ? '重温教学' : '新手教学', 'guide')}</div></div>`
          : `<div class="row"><span>${o.mode === 'salvage' ? '区域' : '人机'}</span><div class="seg">${(o.mode ===
            'salvage'
              ? danger
              : difficulties
            )
              .map(
                (d, i) =>
                  `<button data-act="difficulty-${i}" class="${i === o.difficulty ? 'active' : ''}" aria-pressed="${i === o.difficulty}">${d}</button>`,
              )
              .join('')}</div></div>`
      }
      ${
        o.mode === 'skills'
          ? `<div class="row"><span>特技</span><div class="seg">${skills
              .map(
                (s, i) =>
                  `<button data-act="pickskill-${i}" class="${p.career.skill === i ? 'active' : ''}" aria-pressed="${p.career.skill === i}">${s.name}</button>`,
              )
              .join(
                '',
              )}</div></div><p>${skills[p.career.skill].brief}，冷却 ${skills[p.career.skill].cd} 秒</p>`
          : ''
      }
      <button class="kit" data-act="loadout" aria-label="更换武器">${gunArt(p.weapon)}<span><small>主武器</small><b>${guns[p.weapon].name}</b></span>${gunArt(p.sidearm)}<em>更换 &gt;</em></button>
      ${o.mode === 'salvage' ? `<p>${o.difficulty ? '倒下只能带走保险格里的东西' : '倒下也不丢东西，适合熟悉地图'}</p>` : ''}
    </aside>
    <button class="launch" data-act="start"><strong>${range ? '进入靶场' : '开始'}</strong><span>${fields[now].name} · ${levelOf(o)}</span>${go}</button>
  </div>`
}

export function guide(d: Device, trained = false) {
  const k = (key: Binding) => `<kbd>${displayCode(d.keys[key])}</kbd>`
  return panel(
    '操作说明',
    `<div class="brief"><div class="flight-school"><h3>${trained ? '教学已完成' : '新手教学'}</h3>
    <p>两分钟，边打边学移动、开镜、命中、换弹和换枪。</p>
    <div class="room-buttons">${btn('academy', trained ? '重温教学' : '开始教学', 'guide', 'primary')}${btn('range', '自由练枪', 'range', 'secondary')}</div></div>
    <h3>键盘和鼠标</h3><dl>
    <dt>移动 / 静步</dt><dd>${k('KeyW')}${k('KeyA')}${k('KeyS')}${k('KeyD')} ${k('ShiftLeft')}</dd><dt>跳跃 / 滑铲</dt><dd>${k('Space')} 跑动时 ${k('KeyC')}</dd>
    <dt>开火 / 开镜</dt><dd>左键或 ${k('KeyK')}　右键或 ${k('KeyL')}</dd><dt>换弹 / 换枪</dt><dd>${k('KeyR')} <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd></dd>
    <dt>探头 / 转向</dt><dd>${k('KeyQ')}${k('KeyE')} 方向键</dd><dt>计分板 / 暂停</dt><dd>${k('Tab')} <kbd>Esc</kbd></dd></dl>
    <h3>规则</h3><p>搜打撤：靠近箱子按住 ${k('KeyF')} 搜索，再到绿圈里停留撤离。${k('KeyH')} 用急救包，${k('KeyM')} 看大地图，${k('Tab')} 看背包。安全区倒下不丢物资，警戒区和高危区只保留保险格。</p><p>爆破：准备期买枪。进攻方把土豆包带到 A 或 B 点，按住 ${k('KeyF')} 安装，防守方按住 ${k('KeyF')} 拆除。每四局换边，先赢五局。</p><p>技能对决：按 ${k('KeyF')} 放特技。淘汰杯：连赢三局夺冠，超时平分算守方晋级。</p><h3>触屏</h3><p>左边摇杆移动，右边滑动瞄准，按住开火键也能拖准星。设置里可以调大按键、打开左手开火和辅助瞄准。</p>
    </div>`,
    'home',
    '',
    'GUIDE',
  )
}
const tint = (v: number) => '#' + v.toString(16).padStart(6, '0')
export type ArmTab = 'primary' | 'secondary' | 'optic' | 'paint' | 'skin'
const drawers: [ArmTab, string, string][] = [
  ['skin', 'SKIN', '皮肤'],
  ['primary', 'GUNS', '主武器'],
  ['secondary', 'SIDEARM', '副武器'],
  ['optic', 'SIGHT', '瞄具'],
  ['paint', 'PAINT', '涂装'],
]
const bits = (n: number) => n.toString(2).replaceAll('0', '').length
export function locker(p: Profile, tab: ArmTab, sample: number) {
  const cosmetic = tab === 'skin' || tab === 'paint'
  const selected = {
    skin: p.skin,
    paint: p.pattern,
    optic: p.optic,
    secondary: p.sidearm,
    primary: p.weapon,
  }[tab]
  const group = tab === 'skin' ? skins : patterns
  const mask = tab === 'skin' ? p.ownedSkins : p.ownedPaint
  const gear = guns[tab === 'secondary' ? p.sidearm : p.weapon]
  const tile = (act: string, art: string, name: string, on: boolean, note = '', cls = '') =>
    `<button data-act="${act}" class="tile ${on ? 'active' : ''} ${cls}" aria-pressed="${on}"><i>${art}</i><b>${name}</b>${note ? `<small>${note}</small>` : ''}</button>`
  const owns = (i: number) => (mask & (1 << i)) > 0
  const items = cosmetic
    ? group.map((x, i) =>
        tile(
          'sample-' + i,
          tab === 'skin'
            ? heroArt(i)
            : `<u style="background:${tint((x as (typeof patterns)[number]).tint || gear.tint)}"></u>`,
          x.name,
          i === sample,
          selected === i ? '使用中' : owns(i) ? '' : x.cost + ' 券',
          owns(i) ? '' : 'locked',
        ),
      )
    : tab === 'optic'
      ? optics.map((x, i) =>
          tile('optic-' + i, sightArt(i), x, selected === i, selected === i ? '使用中' : ''),
        )
      : (tab === 'secondary' ? secondaries : primary).map((i) =>
          tile('gun-' + i, gunArt(i), guns[i].name, i === selected, i === selected ? '使用中' : ''),
        )
  const meter = (name: string, v: number, text: string) =>
    `<span>${name}<i><em style="width:${clamp(v, 0.06, 1) * 100}%"></em></i><b>${text}</b></span>`
  const counts: Record<ArmTab, string> = {
    skin: bits(p.ownedSkins) + ' / ' + skins.length,
    paint: bits(p.ownedPaint) + ' / ' + patterns.length,
    primary: guns[p.weapon].code,
    secondary: guns[p.sidearm].code,
    optic: optics[p.optic],
  }
  return `<div class="ui locker ${tab === 'skin' ? 'clothing' : ''}">
    <header class="sub-head">${small('home', '返回', 'back')}<i class="plaque">${tab === 'skin' ? 'WARDROBE' : 'GUNSMITH'}</i><h2>${tab === 'skin' ? '衣柜' : '枪械'}</h2>${coin(p)}</header>
    <div class="locker-main">
      <nav class="tabs">${drawers
        .map(
          ([id, word, name], i) =>
            `<button data-act="tab-${id}" class="tab ${id === tab ? 'active' : ''}" aria-pressed="${id === tab}">${tag('0' + (i + 1), word)}<b>${name}</b><small>${counts[id]}</small></button>`,
        )
        .join('')}</nav>
      <div class="content"><div class="items kind-${tab}">${items.join('')}</div></div>
      <footer>${
        cosmetic
          ? `<div><small>${selected === sample ? '使用中' : owns(sample) ? '已拥有' : '未解锁'}</small><h3>${group[sample].name}</h3></div>` +
            btn(
              'equip',
              selected === sample ? '已装备' : owns(sample) ? '装备' : '解锁 · ' + group[sample].cost + ' 券',
              undefined,
              'primary' + (selected === sample ? ' done' : ''),
            )
          : `<div><small>${gear.code} · ${gear.type}</small><h3>${gear.name}</h3></div><div class="stats">${meter('伤害', (gear.damage * gear.pellets) / 100, gear.damage + (gear.pellets > 1 ? '×' + gear.pellets : ''))}${meter('射速', gear.rpm / 900, String(gear.rpm))}${meter('弹匣', gear.mag / 60, String(gear.mag))}${meter('机动', (gear.move - 0.7) / 0.5, Math.round(gear.move * 100) + '%')}</div>`
      }</footer>
    </div></div>`
}

export type SettingTab = 'video' | 'controls' | 'sound'
export function settings(p: Preferences, back: string, ranked = false, tab: SettingTab = 'video') {
  const slider = (k: keyof Preferences, name: string, lo: number, hi: number, step: number) =>
    `<label class="setting">${name}<input aria-label="${name}" type="range" min="${lo}" max="${hi}" step="${step}" value="${p[k]}" data-pref="${k}"><output>${p[k]}</output></label>`
  const toggle = (k: keyof Preferences, name: string, label?: string) =>
    ranked && (k === 'autoFire' || k === 'assist')
      ? `<div class="setting"><span>${name}</span><button class="toggle" type="button" disabled>排位禁用</button></div>`
      : `<div class="setting"><span>${name}</span>${btn('set-' + k, label ?? (p[k] ? '开启' : '关闭'), undefined, p[k] ? 'toggle enabled' : 'toggle', name + ' ' + (label ?? (p[k] ? '开启' : '关闭')))}</div>`
  const pages: Record<SettingTab, string> = {
    video: `${toggle('quality', '画质', { low: '省电', auto: '自适应', high: '精细' }[p.quality])}
    ${slider('fov', '视场角', 55, 92, 1)}
    ${toggle('third', '第三人称')}
    ${toggle('reticle', '准星', ['十字', '圆点', '圆环', '青色'][p.reticle])}
    ${toggle('shake', '镜头晃动')}
    ${toggle('fps', '显示帧率')}`,
    controls: `<div class="setting"><span>键位、触控布局、手柄</span>${btn('config-0', '打开', undefined, 'toggle')}</div>
    ${toggle('input', '操作方式', { keys: '键鼠', auto: '自动识别', touch: '触屏' }[p.input])}
    ${slider('sensitivity', '瞄准灵敏度', 0.3, 2.5, 0.1)}
    ${slider('touchSize', '触控按键大小', 0.85, 1.35, 0.05)}
    ${toggle('assist', '触屏辅助瞄准')}
    ${toggle('autoFire', '对准目标自动开火')}
    ${toggle('invert', '反转纵向')}`,
    sound: `${toggle('muted', '静音')}
    ${slider('volume', '音量', 0, 1, 0.05)}
    ${toggle('music', '大厅音乐')}
    ${slider('musicVolume', '音乐音量', 0, 1, 0.05)}
    <div class="setting"><span>平台与存档</span>${btn('platform', '查看', undefined, 'toggle')}</div>`,
  }
  return panel(
    '设置',
    `<nav class="tabs flat">${(
      [
        ['video', 'VIDEO', '画面'],
        ['controls', 'CONTROLS', '操作'],
        ['sound', 'SOUND', '声音与存档'],
      ] as const
    )
      .map(
        ([id, word, name], i) =>
          `<button data-act="settings-${id}" class="tab ${id === tab ? 'active' : ''}" aria-pressed="${id === tab}">${tag('0' + (i + 1), word)}<b>${name}</b></button>`,
      )
      .join('')}</nav><div class="settings">${pages[tab]}</div>`,
    back,
    '',
    'SETTINGS',
  )
}
function reviewLine(row: Sortie) {
  const [mode, map, outcome, online, elapsed, kills, deaths, accuracy, damage, score] = row
  return `<details class="sortie"><summary>
    <b class="outcome-${outcome}">${['失败', '胜利', '平局'][outcome]}</b>
    <div>${modes[mode].title}<small>${fields[map].name} · ${online ? '联机' : '单人'} · ${timeLabel(elapsed)}</small></div>
    <strong>${score} 分</strong>${icon('next')}</summary>
    <div>击倒 ${kills}　阵亡 ${deaths}　命中率 ${accuracy < 0 ? '—' : accuracy + '%'}　伤害 ${damage}</div></details>`
}
export function records(p: Profile) {
  const cell = (name: string, v: string | number) => `<div>${name}<b>${v}</b></div>`
  return panel(
    '战绩',
    `<div class="brief"><div class="performance six">${cell('等级', 'LV ' + level(p))}${cell('场次', p.matches)}${cell('胜利', p.wins)}${cell('击倒', p.kills)}${cell('命中率', p.accuracy + '%')}${cell('最高分', p.best)}</div>
    <p>段位 ${rankTitle(p.career.elo)}，${p.career.elo} 分。再得 ${250 - (p.xp % 250)} 经验升级。</p>
    <div class="record-buttons">${btn('board-1', '排行榜', 'award', 'primary')}${btn('platform', '存档', 'box', 'secondary')}</div>
    ${p.career.recent.length ? '<h3>最近三场</h3>' + p.career.recent.map(reviewLine).join('') : '<p>打完第一场，这里会留下记录。</p>'}</div>`,
    'home',
    '',
    'RECORDS',
  )
}
export function board(s: State, id: number) {
  return `<div class="score-sheet"><header>玩家 <i></i><span>击倒</span><span>阵亡</span><span>伤害</span></header>${s.actors
    .filter((a) => a.id === 0 || s.options.mode !== 'range')
    .slice()
    .sort((a, b) => b.kills - a.kills || b.dealt - a.dealt)
    .map(
      (a) =>
        `<div class="${a.id === id ? 'own ' : ''}${a.team === s.actors[id].team ? 'friend' : 'enemy'}">${a.id === id ? '你' : a.name}${a.bot ? '<small>AI</small>' : ''}<i></i><span>${a.kills}</span><span>${a.deaths}</span><span>${a.dealt}</span></div>`,
    )
    .join('')}</div>`
}
export function pause(s: State, p: Preferences, online = false) {
  const block = (act: string, n: string, word: string, name: string, note: string, cls = '') =>
    `<button class="block ${cls}" data-act="${act}" aria-label="${name}">${tag(n, word)}<strong>${name}</strong>${note ? `<small>${note}</small>` : ''}<em>&gt;</em></button>`
  return `<div class="ui overlay paused"><nav class="pause-menu">
    <header><h2 class="plaque">PAUSED</h2><span>${online ? '对局还在继续' : '游戏暂停'} · ${modes[s.options.mode].title} · ${fields[s.options.map].name}</span></header>
    ${block('resume', '01', 'RESUME', '回到游戏', '', 'orange')}
    ${block('settings-video', '02', 'VIDEO', '画面', '画质 · 准星 · 帧率', 'b')}
    ${block('settings-controls', '03', 'CONTROLS', '操作与键位', '灵敏度 · 按键', 'g')}
    ${block('settings-sound', '04', 'SOUND', '声音', '音量 · 音乐', 'v')}
    ${online ? '' : block('restart', '05', 'RESTART', '重新开始', '同一张图再来', 'y')}
    <label class="fov">视场角<input aria-label="视场角" type="range" min="55" max="92" step="1" value="${p.fov}" data-pref="fov"><output>${p.fov}</output></label>
    ${block('exit', '06', 'LOBBY', '离开对局，回大厅', online && s.options.mode === 'duel' ? '单挑中途离开算输' : '', 'dark')}
  </nav></div>`
}
// The letter grade weighs what the player did, not only who won.
export function grade(s: State, id: number) {
  const me = s.actors[id]
  const aim = me.shots ? me.hits / me.shots : 0
  const score = Math.round(
    clamp(
      (s.winner === me.team ? 34 : 6) +
        24 * clamp(me.kills / Math.max(2, me.deaths * 1.4 + 1), 0, 1) +
        24 * clamp(aim / 0.5, 0, 1) +
        18 * clamp(me.dealt / 320, 0, 1),
      0,
      100,
    ),
  )
  return {
    score,
    letter: score >= 88 ? 'S' : score >= 72 ? 'A' : score >= 52 ? 'B' : score >= 30 ? 'C' : 'D',
  }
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
  const me = s.actors[id],
    own = me.team
  const draw = s.winner === -1
  const win = s.winner === own
  const [, , , , time, kills, deaths, accuracy, damage] = sortie(s, id, points, online)
  const mode = s.options.mode
  const solo = training(mode) || !!s.salvage
  const { letter, score } = grade(s, id)
  const others = s.actors.filter((a) => a.team !== own)
  const rival = others.length
    ? others.reduce((best, a) =>
        a.kills > best.kills || (a.kills === best.kills && a.dealt > best.dealt) ? a : best,
      )
    : undefined
  const line = s.forfeit
    ? '—'
    : s.salvage
      ? s.salvage.bag.length + ' 件'
      : training(mode)
        ? s.scores[0] + '/' + modes.range.target
        : [s.scores[own], Math.max(...s.scores.filter((_, team) => team !== own))]
            .map((n) => Math.floor(n))
            .join(':')
  const word = draw ? 'DRAW' : solo && win ? 'CLEAR' : win ? 'VICTORY' : 'DEFEAT'
  const name = s.forfeit ? '对手离场，判胜' : draw ? '平局' : win ? '胜利' : '失败'
  const bar = (label: string, v: number, text: string) =>
    `<div>${label}<i><em style="width:${clamp(v, 0, 1) * 100}%"></em></i><b>${text}</b></div>`
  const stat = (label: string, v: string | number, hue: string) =>
    `<div class="${hue}">${label}<b>${v}</b></div>`
  const stand = (skin: number, label: string, cls: string) =>
    `<figure class="${cls}">${heroArt(skin)}<figcaption>${label}</figcaption></figure>`
  return `<div class="ui overlay end ${win ? 'victory' : draw ? 'draw' : 'defeat'}">
    <div class="split" aria-hidden="true"></div>
    <header class="finish"><div><h2 aria-label="${name}">${word}</h2><span><b>${name}</b>${modes[mode].title} · ${fields[s.options.map].name}</span></div><strong>${line}</strong></header>
    <div class="content">
      ${stand(me.skin, '你', 'me')}
      <section class="rating"><header>本场评分</header><div class="letter ${letter.toLowerCase()}"><b>${letter}</b><span><strong>${score}</strong> / 100</span></div>
        ${bar('命中率', accuracy / 60, accuracy < 0 ? '—' : accuracy + '%')}${bar('击倒 / 阵亡', kills / Math.max(3, kills + deaths), kills + ' / ' + deaths)}${bar('伤害', damage / 400, String(damage))}
        ${extra ? `<div class="extra">${extra}</div>` : ''}</section>
      ${rival && !solo ? stand(rival.skin, rival.name, 'rival') : solo ? `<figure class="rival still">${mapArt(s.options.map)}<figcaption>${fields[s.options.map].name}</figcaption></figure>` : ''}
      <div class="strip-stats">${stat('击倒', kills, 'orange')}${stat('伤害', damage, 'red')}${stat('命中率', accuracy < 0 ? '—' : accuracy + '%', 'green')}${stat('用时', timeLabel(time), 'yellow')}${stat('作战分', points, 'blue')}${stat('经验', '+' + xp, 'purple')}</div>
      ${training(mode) ? '' : `<details class="team-details"><summary>${icon('squad')} 全员数据 ${icon('next')}</summary>${board(s, id)}</details>`}
    </div>
    <footer><span class="earned">${insignia()}<b>+${credits}</b> 补给券</span>${online ? btn('online', '联机大厅', undefined, 'primary') : btn('restart', '再来一局', undefined, 'primary')}${btn('home', '返回大厅', undefined, 'secondary')}</footer>
  </div>`
}

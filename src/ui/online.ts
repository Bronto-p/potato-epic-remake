import { type Selection, roomModes, type Lobby } from '../core/protocol'
import { modes } from '../core/arena'
import { fields } from '../core/maps'
import { skins } from '../core/gear'
import { btn, panel } from './screens'

export function roomOptions(config: Selection, enabled: boolean, friends = false) {
  const join = `<div class="join-code"><input maxlength="6" inputmode="numeric" enterkeyhint="go" id="room-code" placeholder="6 位房间码" autocomplete="off" aria-label="房间码">
    ${btn('join', '加入', 'go', 'secondary')}</div>`
  return panel(
    friends ? '组队' : '联机大厅',
    `<div class="connect">
    ${enabled ? '' : `<p class="unavailable">这个版本还没有接上联机服务器。人机对战、搜打撤和训练都能正常玩。</p>`}
    <label>规则<select id="room-mode" aria-label="联机规则">${roomModes.map((k) => `<option value="${k}" ${config.mode === k ? 'selected' : ''}>${modes[k].title} · ${modes[k].size} 人</option>`).join('')}</select></label>
    <label>地图<select id="room-map" aria-label="联机地图">${(config.mode === 'salvage'
      ? fields.slice(4)
      : fields.slice(0, 3)
    )
      .map((f, i) => `<option value="${i}" ${config.map === i ? 'selected' : ''}>${f.name}</option>`)
      .join('')}</select></label>
    ${config.mode === 'salvage' ? '<label>难度<select id="room-difficulty" aria-label="撤离难度"><option value="0">安全区 · 保留物资</option><option value="1">警戒区 · 保险格</option><option value="2">高危区 · 保险格</option></select></label>' : ''}
    ${
      friends
        ? `<p>${config.mode === 'salvage' ? '货袋共享，一人撤出，全队入库。' : '好友进房间后由房主开局，空位由电脑补齐。'}</p>
    ${btn('create', '创建房间', 'squad', 'primary')}<h3>好友已经开好房间？</h3>${join}`
        : `<p>${config.mode === 'salvage' ? '快速匹配两人出发，货袋共享。一人撤出，全队入库。' : '快速匹配两人开局，剩余位置由电脑补齐。'}</p>
    <div class="room-buttons">${btn('find', '快速匹配', 'bolt', 'primary')}${btn('create', '创建房间', 'squad', 'secondary')}</div>
    ${config.mode === 'duel' ? '' : btn('full', '全员匹配 · 等齐 ' + modes[config.mode].size + ' 人', 'squad', 'secondary')}
    ${config.mode === 'duel' || config.mode === 'pairs' ? btn('rank', '排位匹配 · 手动瞄准开火', 'medal', 'secondary') + '<p>排位计入竞技分，关闭辅助瞄准和自动开火。</p>' : ''}
    ${join}`
    }
  </div>`,
    'home',
    'matchmaker',
    'ONLINE',
  )
}
export function lobby(snapshot: Lobby, id: number) {
  const { members, publicMatch, game, code } = snapshot
  const wait = publicMatch
    ? game.ranked
      ? '排位匹配中'
      : game.full
        ? '全员匹配中'
        : '匹配中'
    : id === 0
      ? '好友房 · 房主'
      : '好友房'
  const size = modes[game.mode].size
  const need = size - members.length
  const online = members.filter((m) => m.online).length
  const waiting =
    need > 0
      ? '还差 ' + need + ' 人，满员自动开局'
      : online === size
        ? '全员到齐，正在进场'
        : '等待离线队员重连'
  const ready = members.every((m) => m.ready && m.online) && members.length > 1
  return panel(
    wait,
    `<div class="connect">
    <h3>${modes[game.mode].title}　/　${fields[game.mode === 'salvage' ? 4 + game.map : game.map].name}</h3>
    ${publicMatch ? `<p>${game.full ? waiting : game.mode === 'salvage' ? '正在寻找协作队员。' : game.ranked ? '正在寻找对手。排位须手动瞄准、开火。' : '正在寻找对手，匹配成功后自动开局。'}</p>` : `<div class="line"><span>房间码</span><b class="invite-code">${code}</b>${btn('copy', '复制', undefined, 'secondary')}</div>`}
    <div class="roster ${size >= 6 ? 'large-roster' : ''}">${members
      .map(
        (
          m,
          i,
        ) => `<div class="line"><i style="--shirt:#${skins[m.skin].body.toString(16).padStart(6, '0')}"></i>
      <span>${i === id ? '你' : '队员 ' + (i + 1)} ${i === 0 && !publicMatch ? '· 房主' : ''}</span>
      <b>${!m.online ? '重连中' : m.ready ? '已准备' : '等待准备'}</b></div>`,
      )
      .join('')}</div>
    <p>在线 ${online} / ${publicMatch && !game.full ? 2 : size}${online < members.length ? ' · 保留 ' + (members.length - online) + ' 席' : ''}${need && !publicMatch && game.mode !== 'salvage' ? ' · 开局时剩余席位由电脑补齐' : ''}</p>
    <div class="room-buttons">${btn('leave', publicMatch ? '取消匹配' : '离开房间', 'back', 'secondary')}
    ${publicMatch ? '' : id === 0 ? `<button class="primary" data-act="launch" ${ready ? '' : 'disabled'}>${ready ? '开始对战' : '等待队员'}</button>` : btn('ready', members[id].ready ? '取消准备' : '准备', 'check', 'primary')}</div>
  </div>`,
    'leave',
    'matchmaker',
    'ONLINE',
  )
}
export function linking(message: string) {
  return panel(
    '实时对战',
    `<div class="connect"><h3>${message}</h3>${btn('leave', '取消连接', 'back', 'secondary')}</div>`,
    'leave',
    'matchmaker',
    'ONLINE',
  )
}

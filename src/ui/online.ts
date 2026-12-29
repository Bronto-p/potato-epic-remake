import { type Selection, roomModes, type Lobby } from '../core/protocol'
import { modes } from '../core/arena'
import { fields } from '../core/maps'
import { skins } from '../core/gear'
import { btn, panel } from './screens'

export function roomOptions(config: Selection, enabled: boolean) {
  return panel(
    '联机大厅',
    `<div class="connect">
    ${enabled ? '' : `<p class="unavailable">此版本未配置获批的联机服务器。可返回大厅进行人机对战和训练。</p>`}
    <label>规则<select id="room-mode" aria-label="联机规则">${roomModes.map((k) => `<option value="${k}" ${config.mode === k ? 'selected' : ''}>${modes[k].title} · ${modes[k].size} 人</option>`).join('')}</select></label>
    <label>战区<select id="room-map" aria-label="联机战区">${fields
      .slice(0, 3)
      .map((f, i) => `<option value="${i}" ${config.map === i ? 'selected' : ''}>${f.name}</option>`)
      .join('')}</select></label>
    <p>匹配相同战区与规则的玩家。两名真人到齐即开局，空位由电脑补齐。</p>
    <div class="room-buttons">${btn('find', '快速匹配', 'bolt', 'primary')}${btn('create', '创建房间', 'squad', 'secondary')}</div>
    <div class="join-code"><input maxlength="6" inputmode="numeric" enterkeyhint="go" id="room-code" placeholder="6 位房间码" autocomplete="off" aria-label="房间码">
    ${btn('join', '加入', 'go', 'secondary')}</div>
  </div>`,
    'home',
    'matchmaker',
  )
}
export function lobby(snapshot: Lobby, id: number) {
  const { members, publicMatch, game, code } = snapshot
  const wait = publicMatch ? '匹配中' : id === 0 ? '好友房 · 房主' : '好友房'
  const need = modes[game.mode].size - members.length
  const ready = members.every((m) => m.ready && m.online) && members.length > 1
  return panel(
    wait,
    `<div class="connect">
    <h3>${modes[game.mode].title}　/　${fields[game.map].name}</h3>
    ${publicMatch ? `<p>正在寻找对手，匹配成功后自动开局。</p>` : `<div class="line"><span>房间码</span><b class="invite-code">${code}</b>${btn('copy', '复制', undefined, 'secondary')}</div>`}
    <div class="roster">${members
      .map(
        (
          m,
          i,
        ) => `<div class="line"><i style="--shirt:#${skins[m.skin].body.toString(16).padStart(6, '0')}"></i>
      <span>${i === id ? '你' : '队员 ' + (i + 1)} ${i === 0 && !publicMatch ? '· 房主' : ''}</span>
      <b>${!m.online ? '重连中' : m.ready ? '已准备' : '等待准备'}</b></div>`,
      )
      .join('')}</div>
    <p>真人 ${members.length} / ${modes[game.mode].size}${need && !publicMatch ? ' · 开局时剩余席位由电脑补齐' : ''}</p>
    <div class="room-buttons">${btn('leave', publicMatch ? '取消匹配' : '离开房间', 'back', 'secondary')}
    ${publicMatch ? '' : id === 0 ? `<button class="primary" data-act="launch" ${ready ? '' : 'disabled'}>${ready ? '开始对战' : '等待队员'}</button>` : btn('ready', members[id].ready ? '取消准备' : '准备', 'check', 'primary')}</div>
  </div>`,
    'leave',
    'matchmaker',
  )
}
export function linking(message: string) {
  return panel(
    '实时对战',
    `<div class="connect"><h3>${message}</h3>${btn('leave', '取消连接', 'back', 'secondary')}</div>`,
    'leave',
    'matchmaker',
  )
}

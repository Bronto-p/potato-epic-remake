import { actions, bindings, displayCode, groups, type Device, type Binding } from '../core/bindings'
import { type Preferences } from '../core/settings'
import { btn, panel } from './screens'
import { fingers } from './touch'

const views = ['触控', '键鼠', '瞄准', '手柄']
const range = (id: string, label: string, value: number, min: number, max: number) =>
  `<label class="setting">${label}<input aria-label="${label}" type="range" min="${min}" max="${max}" step="1" value="${value}" data-axis="${id}"><output>${value}%</output></label>`
export function calibrate(
  d: Device,
  p: Preferences,
  tab: number,
  gamepadStatus: string,
  waiting: Binding | null,
) {
  let body = ''
  switch (tab) {
    case 1:
      body = `<p class="keynote">${waiting ? '按下要绑定的键，Esc 取消。' : '点击动作后按字母、空格、Shift 或 Tab，重名键会互换。P 留给暂停。'}</p>
      <div class="edit-keys">${actions.map((k) => `<button data-act="remap-${k}" class="${waiting === k ? 'listening' : ''}" aria-label="${bindings[k]}"><span>${bindings[k]}</span><kbd>${waiting === k ? '按键…' : displayCode(d.keys[k])}</kbd></button>`).join('')}</div>
      <p>鼠标左右键仍可开火、开镜。方向键转向，数字键 1 / 2 / 3 换武器，Esc 或 P 暂停。</p>
      ${btn('resetkeys', '还原键位', 'reload', 'secondary')}`
      break
    case 2:
      body = `<p>按实际放大倍率调整开镜速度。100% 与腰射转速相同。高倍镜选较低数值更利于微调。</p>
      ${groups.map((name, i) => range('optic' + i, name, d.zoom[i], 5, 120)).join('')}
      ${btn('resetzoom', '还原灵敏度', 'reload', 'secondary')}`
      break
    case 3:
      body = `<div class="mission-row"><div>标准手柄<small id="controller-status">${gamepadStatus}</small></div>${btn('gamepad', d.gamepad ? '开启' : '关闭', undefined, 'toggle ' + (d.gamepad ? 'enabled' : ''))}</div>
      ${range('turn', '转向速度', d.turn, 30, 220)}${range('deadzone', '摇杆死区', d.deadzone, 5, 35)}
      <dl><dt>移动 / 视角</dt><dd>左 / 右摇杆</dd><dt>开镜 / 开火</dt><dd>LT / RT</dd><dt>跳跃 / 蹲伏</dt><dd>A / B</dd>
      <dt>换弹 / 换枪</dt><dd>X / Y</dd><dt>探头</dt><dd>LB / RB</dd><dt>静步 / 视角切换</dt><dd>按左 / 右摇杆</dd><dt>近战 / 急救</dt><dd>十字键 ↑ / ↓</dd>
      <dt>地图 / 交互</dt><dd>十字键 ← / →</dd><dt>战况 / 暂停</dt><dd>View / Menu</dd></dl>
      <p>仅作战时生效。大厅和采购仍使用鼠标、键盘或触控。</p>`
      break
    default: {
      const selected = fingers(d, p)
      body = `<div class="preset-choices">${['双指', '三指', '四指'].map((label, i) => `<button class="${i + 2 === selected ? 'chosen' : ''}" data-act="fingers-${i + 2}"><span class="pad-diagram count${i + 2}"><i></i><i></i><i></i><i></i></span>${label}</button>`).join('')}</div>
      <p>${['左手移动，右手瞄准、射击。按住开火也可拖动瞄准。', '增加左上开火，右手拇指可以专心跟枪。', '增加左上开火和右上开镜。拇指移动和瞄准，食指射击和开镜。'][selected - 2]}</p>
      ${btn('editpad', '拖动调整位置', 'expand', 'primary')}
      <p>竖屏、横屏、半屏分别保存。HUD 尺寸变化导致按键重叠时会暂用默认位置。选择预设后启用触屏，切回键鼠可在设置里更改操作方式。</p>`
    }
  }
  return panel(
    '操作校准',
    `<div class="input-config brief"><nav class="input-tabs">${views.map((label, i) => btn('config-' + i, label, undefined, i === tab ? 'selected' : '')).join('')}</nav>${body}<small>校准参数仅保存在本设备。</small></div>`,
    'settings',
  )
}

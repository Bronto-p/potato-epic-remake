import { bests, names, type Toy, type Listing } from '../platform/toy'
import { level, type Profile } from '../core/profile'
import { btn, panel } from './screens'

const escape = (name: string) =>
  String(name).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function syncScreen(p: Profile, t: Toy, canChange: boolean, back: string) {
  const remote = t.conflict
  const details = t.container
  const box = details?.safeArea
  const mode = details
    ? details.viewport.width + ' × ' + details.viewport.height + ' · ' + t.layout
    : '网页 · 随窗口变化'
  return panel(
    '平台与存档',
    `<div class="operations" id="platform-panel" data-back="${back}">
 <div class="mission-row"><div>哔哩哔哩 Toy<small>${escape(t.status)}</small></div><b>${t.leaderboard ? (t.canSubmit ? '平台榜单' : '榜单只读') : '本地战绩'}</b></div>
 ${t.preview ? '<p>平台预览只允许读取，进度保存在当前浏览器。</p>' : ''}
 <div class="mission-row"><div>${t.storage ? '云存档' : '存档状态'}<small>${escape(t.cloud)}</small></div>
 ${t.storage && !remote ? btn('sync', t.writable ? '同步并回读' : '重新读取', 'reload', 'secondary') : ''}</div>
 <div class="brief"><p>本机等级 ${level(p)} · ${p.matches} 场 · ${p.credits} 补给券</p>
 ${t.storage ? `<p>本次会话云端读取 ${t.reads} 次，写入 ${t.writes} 次</p>` : ''}</div>
 ${remote ? (canChange ? `<div class="dispatch"><p>云端等级 ${level(remote)} · ${remote.matches} 场 · ${remote.credits} 补给券。选定后另一份进度会被覆盖。</p><div class="room-buttons">${btn('adopt', '使用云端', undefined, 'primary')}${btn('keep', '保留本机', undefined, 'secondary')}</div></div>` : '<p>返回大厅后选择要保留的存档。</p>') : ''}
 <h3>容器与方向</h3>
 <p>${mode}${box ? ' · 安全区 ' + [box.top, box.right, box.bottom, box.left].join(' / ') : ''}</p>
 ${t.modeSwitch ? `<div class="room-buttons">${btn('layout-portrait', '竖屏', undefined, 'secondary')}${btn('layout-landscape', '横屏', undefined, 'secondary')}${btn('layout-auto', '跟随系统', undefined, 'secondary')}</div>` : '<p>横竖屏和沉浸切换由哔哩哔哩 App 提供。</p>'}
 </div>`,
    back,
    '',
    'ACCOUNT',
  )
}
function fmt(board: number, v: number) {
  if (board === 5) return ((120000 - v) / 1000).toFixed(2) + ' 秒'
  return v.toLocaleString('zh-CN')
}
export function leaderboard(p: Profile, t: Toy, board: number) {
  const score = bests(p)[board - 1]
  const disabled = score <= 0 || !t.leaderboard || !t.canSubmit
  return panel(
    '排行榜',
    `<div class="operations" data-board="${board}">
  <div class="board-picker">${names.map((x, i) => btn('board-' + (i + 1), x, undefined, board === i + 1 ? 'picked' : '')).join('')}</div>
  <div class="mission-row"><div>个人纪录<small>${score > 0 ? fmt(board, score) : '暂无成绩'}</small></div><button data-act="uploadscore-${board}" class="primary" ${disabled ? 'disabled' : ''}>${t.preview ? '预览只读' : '加入榜单'}</button></div>
  <p>${['单场最高作战分', '本机当前竞技分，平台保留提交过的最高分', '今日挑战最高分，按北京时间每日重置', '单局成功撤出的最高物资估值', '击倒 12 个靶标的最短用时'][board - 1]}</p>
  <div id="board-rows">${t.leaderboard ? '正在读取平台榜单…' : '本机可查看个人纪录，平台榜单需在哔哩哔哩中打开。'}</div>
  ${t.leaderboard ? btn('refresh-' + board, '刷新榜单', 'reload', 'secondary') : ''}
  </div>`,
    'records',
    '',
    'RANKING',
  )
}
export function rankRows(board: number, ranking: Listing) {
  const self = ranking.mine?.ranked ? '我的排名　#' + ranking.mine.rank : ''
  const total = typeof ranking.total === 'number' ? '参与 ' + ranking.total + ' 人' : ''
  const content = ranking.list
    .slice(0, 20)
    .map(
      (row) =>
        `<div><b>${Number(row.rank)}</b><span>${escape(row.nickname || '玩家')}</span><strong>${fmt(board, Number(row.score))}</strong></div>`,
    )
    .join('')
  return `<p>${self}　${total}</p>${content ? '<div class="rank-list">' + content + '</div>' : '<p>暂时没有上榜成绩。</p>'}`
}

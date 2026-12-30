import { btn, panel } from './screens'
import { type Profile } from '../core/profile'
import { type State } from '../core/arena'
import { gearShop, gunLabel, salvageGoods, skills, valueOf } from '../core/operations'
import { chapters, contracts, upgrades, rankTitle, secured } from '../core/career'
import { icon } from './icons'
import { modeArt, supplyPrint } from './symbols'
import { displayCode, type Device } from '../core/bindings'

export function commandCenter(p: Profile) {
  const c = p.career,
    step = chapters[c.chapter]
  return panel(
    '指挥部',
    `<div class="operations">
    <section class="dispatch route-story">
      ${modeArt(step?.mode ?? 'team')}
      <div><b>前线故事 ${Math.min(5, c.chapter + 1)} / 5</b><h3>${step?.title ?? '前线守住了'}</h3>
      <p>${step?.body ?? '五段故事全部完成。去打排位，或者叫上朋友组队。'}</p></div>
      ${step ? btn('chapter', step.goal, 'go', 'primary') : btn('mode-duel', '再打一场', 'go', 'primary')}
    </section>
    <nav class="command-actions">${btn('daily', '每日挑战', 'flag', 'secondary')}${btn('warehouse', '仓库与工坊', 'box', 'secondary')}${btn('abilities', '特技', 'bolt', 'secondary')}</nav>
    <h3>今日委托　<small>北京时间零点刷新</small></h3>
    ${contracts(c)
      .map(
        (
          r,
          i,
        ) => `<div class="mission-row"><div>${r.label}<small>${r.progress} / ${r.goal}　·　${r.pay} 补给券</small><i class="duty"><i style="width:${(100 * r.progress) / r.goal}%"></i></i></div>
    <button data-act="claim-${i}" class="secondary" ${r.claimed || r.progress < r.goal ? 'disabled' : ''}>${r.claimed ? '已领取' : r.progress < r.goal ? '进行中' : '领取'}</button></div>`,
      )
      .join('')}
    <p>竞技分 ${c.elo} · ${rankTitle(c.elo)}　/　撤离 ${c.exits} 次　/　夺冠 ${c.cups} 次</p></div>`,
    'home',
    '',
    'COMMAND',
  )
}
export function depot(p: Profile) {
  const c = p.career
  return panel(
    '仓库与工坊',
    `<div class="operations">
   <div class="depot-summary"><b>${icon('coins')} ${p.credits} 补给券</b><span>成功撤离 ${c.exits} 次</span></div>
   <div class="storage">${salvageGoods
     .map(
       (
         good,
         i,
       ) => `<div>${supplyPrint(i)}<b>${good.name}　×${c.stash[i]}</b><small>单价 ${good.value} 券</small>
     <button class="secondary" data-act="sell-${i}" ${!c.stash[i] ? 'disabled' : ''}>${c.stash[i] ? '售出全部 +' + good.value * c.stash[i] : '暂无库存'}</button></div>`,
     )
     .join('')}</div>
   <h3>单人撤离装备</h3><p>强化在后续单人撤离中永久生效。联机组队使用统一配置。</p>
   ${upgrades.map((u, i) => `<div class="mission-row"><div>${u.title}　Lv.${c.upgrades[i]}<small>${u.body}</small></div><button class="secondary" data-act="upgrade-${i}" ${c.upgrades[i] >= 3 ? 'disabled' : ''}>${c.upgrades[i] >= 3 ? '满级' : '升级 · ' + u.cost * (c.upgrades[i] + 1)}</button></div>`).join('')}
   ${btn('salvage', '前往撤离区', 'go', 'primary')}
 </div>`,
    'command',
    '',
    'DEPOT',
  )
}
export function abilityPicker(p: Profile, d: Device) {
  return panel(
    '特技',
    `<div class="operations"><p>在特遣对决中，按 ${displayCode(d.keys.KeyF)} 或触屏技能键使用。联机时沿用所选特技。</p>
 <div class="grid skills-grid">${skills.map((skill, i) => `<button class="choice ${p.career.skill === i ? 'active' : ''}" data-act="skill-${i}">${icon((['bolt', 'aim', 'heart'] as const)[i])}<small>${skill.cd}s</small><b>${skill.name}</b><span>${skill.brief}</span></button>`).join('')}</div>
 ${btn('special', '前往特遣对决', 'go', 'primary')}</div>`,
    'command',
    '',
    'SKILLS',
  )
}
export function shop(s: State, id: number) {
  const b = s.bomb!
  return `<div class="shopping"><header><b>${s.actors[id].team === b.offense ? '进攻方' : '防守方'}　·　准备 ${Math.ceil(s.time)}</b><em>${b.cash[id]} 作战点</em></header>
 <div>${gearShop
   .map((item, i) => {
     const owned = b.orders[id].includes(i)
     return `<button data-act="buy-${i}" class="purchase ${owned ? 'owned' : ''}"><span>${i + 1}　${item.name}</span><small>${gunLabel(i)}</small><b>${owned ? '退回' : item.cost}</b></button>`
   })
   .join('')}</div>
 <footer>每类限一件，重选自动退款。开局后关闭。</footer></div>`
}
export function bag(s: State, id: number) {
  const m = s.salvage!
  return `<div class="score-sheet"><h3>小队货袋　${m.bag.length} / ${m.capacity}</h3>
 ${m.bag.map((g, i) => `<div>${salvageGoods[g].name} ${m.safe || i < m.protectedSlots ? ' · 已保护' : ''}<i></i>${salvageGoods[g].value} 券</div>`).join('')}
 <div>估值 ${valueOf(m.bag)} 券 <i></i>急救包 ×${m.kits[id]}</div></div>`
}
export function summary(s: State) {
  if (s.salvage) {
    const items = secured(s)
    return `<h3>${s.salvage.extracted ? '撤离成功' : '撤离失败'}　·　入库 ${items.length} 件</h3><p>${items.map((i) => salvageGoods[i].name).join(' · ') || '未能带回物资'}　/　估值 ${valueOf(items)} 券</p>`
  }
  if (s.cup)
    return `<h3>${s.winner === 0 ? '夺冠' : '止步' + ['八强', '四强', '决赛'][s.round - 1]}</h3>
 <p>${s.cup.history.map((x, i) => ['八强', '四强', '决赛'][i] + ' · 对阵 ' + x[1]).join('　/　')}</p>`
  return ''
}

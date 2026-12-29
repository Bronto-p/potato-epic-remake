import { type Device, type Positions, type Layout, layoutFor } from '../core/bindings'
import { type Preferences } from '../core/settings'
import { clamp } from '../core/math'
import { type Icon, icon } from './icons'
import { btn } from './screens'

const ctrl = (k: string, name: string, glyph: Icon, cls = '') =>
  `<button data-control="${k}" aria-label="${name}" class="control ${cls}">${icon(glyph)}</button>`
export const fingers = (d: Device, p: Preferences) => d.hands || (p.leftFire ? 3 : 2)
export function touchButtons(hands: number, interaction: string, medical: boolean) {
  return `<div class="thumbpad">
      <div data-control="stick" class="stick" aria-label="移动摇杆"><div class="arrows">
      ${ctrl('forward', '向前', 'jump')}${ctrl('back', '后退', 'down')}${ctrl('left', '向左', 'back')}${ctrl('right', '向右', 'go')}</div><i></i></div>
      ${ctrl('fire', '开火', 'fire', 'fire')}${ctrl('ads', '瞄准', 'aim', 'ads')}
      ${ctrl('reload', '换弹', 'reload', 'load')}${ctrl('jump', '跳跃', 'jump', 'jump')}
      ${ctrl('crouch', '蹲伏或滑铲', 'down', 'crouch')}
      ${hands >= 3 ? ctrl('fire', '左手开火', 'fire', 'alt-fire') : ''}
      ${hands === 4 ? ctrl('ads', '上方瞄准', 'aim', 'alt-ads') : ''}
      ${interaction ? '<button data-control="use" aria-label="交互" class="control use">' + interaction + '</button>' : ''}
      ${medical ? ctrl('heal', '使用急救包', 'plus', 'heal') : ''}
    </div>`
}

function editorLayout(surface: HTMLElement) {
  return layoutFor(surface.clientWidth, surface.clientHeight)
}
function controls(surface: HTMLElement) {
  return [...surface.querySelectorAll<HTMLElement>('.thumbpad > [data-control]')]
}
function kind(el: HTMLElement) {
  return el.classList.item(el.classList.contains('control') ? 1 : 0)!
}
function move(surface: HTMLElement, el: HTMLElement, x: number, y: number) {
  const pad = el.dataset.control === 'stick' ? 13 : 2
  const { width, height } = el.getBoundingClientRect()
  const left = clamp(x - width / 2, pad, surface.clientWidth - width - pad)
  const top = clamp(y - height / 2, pad, surface.clientHeight - height - pad)
  el.style.inset = top + 'px auto auto ' + left + 'px'
}

function blocked(surface: HTMLElement, el: HTMLElement) {
  const r = el.getBoundingClientRect(),
    box = surface.getBoundingClientRect()
  const padding = el.dataset.control === 'stick' ? 12 : 0
  const intersects = (left: number, top: number, w: number, h: number, margin = 0) =>
    r.left < left + w + margin + padding &&
    r.top < top + h + margin + padding &&
    r.right > left - margin - padding &&
    r.bottom > top - margin - padding
  // Reserve status, weapon selection and aiming areas across all game modes.
  const narrow = box.width <= 600 || box.width / box.height < 0.9
  const status = narrow ? 88 : 66
  if (intersects(box.left, box.top, box.width, status)) return true
  if (intersects(box.left + box.width / 2 - 20, box.top + box.height / 2 - 20, 40, 40)) return true
  const rack = surface.querySelector('.slots,.slot-guide')?.getBoundingClientRect()
  const width = Math.max(narrow ? 210 : 314, rack?.width ?? 0)
  const height = Math.max(narrow ? 54 : 115, rack?.height ? box.bottom - rack.top : 0)
  if (intersects(box.left + (box.width - width) / 2, box.bottom - height, width, height, 2)) return true
  if (
    !narrow &&
    intersects(
      box.left,
      box.top,
      Math.min(150, box.height * 0.17 + 24),
      Math.min(181, box.height * 0.17 + 48),
    )
  )
    return true
  return controls(surface).some((other) => {
    if (el === other) return false
    const b = other.getBoundingClientRect()
    return intersects(
      b.left,
      b.top,
      b.width,
      b.height,
      other.dataset.control === 'stick' ? 12 : padding ? 0 : 1,
    )
  })
}
export function applyLayout(surface: HTMLElement, d: Device) {
  const positions = d.layouts[editorLayout(surface)]
  const buttons = controls(surface)
  for (const el of buttons) {
    el.style.removeProperty('inset')
    const point = positions[kind(el)]
    if (point) move(surface, el, point[0] * surface.clientWidth, point[1] * surface.clientHeight)
  }
  // A layout can be valid at one resolution yet collide after a resize.
  if (buttons.some((el) => positions[kind(el)] && blocked(surface, el))) {
    for (const el of buttons) el.style.removeProperty('inset')
    return false
  }
  return true
}
export function editorMarkup(p: Preferences, d: Device) {
  return `<div class="ui hud touch calibrate" style="--touch-scale:${p.touchSize}">
    <header>${btn('controlpad', '完成', 'check', 'primary')}<b id="layout-name"></b>${btn('resetpad', '还原', 'reload', 'secondary')}</header>
    <p>拖动按键 · 红色位置无法放置</p>
    <div class="ret r0" id="reticle"><i></i><b></b></div>
    ${touchButtons(fingers(d, p), '搜', true)}
    <span class="slot-guide">切换武器</span></div>`
}
export function editLayout(surface: HTMLElement, d: Device, save: (layout: Layout, kind?: string) => void) {
  let drag: { el: HTMLElement; id: number; x: number; y: number; before: string } | null = null
  let layout = editorLayout(surface)
  let valid = true
  const title = surface.querySelector('#layout-name')!
  function describe() {
    layout = editorLayout(surface)
    title.textContent = { compact: '半屏布局', wide: '横屏布局', tall: '竖屏布局' }[layout]
  }
  function restore() {
    if (drag) {
      drag.el.classList.remove('dragging', 'blocked')
      drag.el.style.inset = drag.before
      drag = null
    }
  }
  function resetResize() {
    restore()
    describe()
    valid = applyLayout(surface, d)
    surface.querySelector('p')!.textContent = valid
      ? '拖动按键 · 红色位置无法放置'
      : '布局有冲突，拖动后按当前布局保存'
  }
  resetResize()
  surface.addEventListener('pointerdown', (e) => {
    if (drag || !(e.target instanceof Element)) return
    const el = e.target.closest<HTMLElement>('.thumbpad > [data-control]')
    if (!el) return
    e.preventDefault()
    if (e.isTrusted) {
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        return
      }
    }
    const r = el.getBoundingClientRect()
    drag = {
      el,
      id: e.pointerId,
      x: r.left + r.width / 2 - e.clientX,
      y: r.top + r.height / 2 - e.clientY,
      before: el.style.inset,
    }
    el.classList.add('dragging')
  })
  surface.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const parent = surface.getBoundingClientRect()
    move(surface, drag.el, e.clientX + drag.x - parent.left, e.clientY + drag.y - parent.top)
    drag.el.classList.toggle('blocked', blocked(surface, drag.el))
  })
  for (const event of ['lostpointercapture', 'pointercancel', 'pointerup'] as const)
    surface.addEventListener(event, (e) => {
      if (!drag || drag.id !== e.pointerId) return
      const el = drag.el
      if (event !== 'pointerup' || !el.style.inset || blocked(surface, el)) {
        restore()
        return
      }
      const r = el.getBoundingClientRect(),
        box = surface.getBoundingClientRect()
      const previous = d.layouts[layout]
      const points: Positions = valid ? { ...previous } : {}
      points[kind(el)] = [(r.x - box.x + r.width / 2) / box.width, (r.y - box.y + r.height / 2) / box.height]
      el.classList.remove('dragging', 'blocked')
      drag = null
      d.layouts[layout] = points
      if (applyLayout(surface, d)) save(layout, valid ? kind(el) : undefined)
      else d.layouts[layout] = previous
      resetResize()
    })
  return {
    reset() {
      d.layouts[layout] = {}
      save(layout)
      resetResize()
    },
    resize: resetResize,
  }
}

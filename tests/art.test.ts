import assert from 'node:assert/strict'
import test from 'node:test'
import { stencils } from '../src/art/stencils'
import { Arena, defaults, modes, type Mode } from '../src/core/arena'
import { initial } from '../src/core/profile'
import { home, locker, records, result, setup, signs } from '../src/ui/screens'
import { commandCenter, depot } from '../src/ui/career'
import { guns, optics } from '../src/core/gear'
import { gunArt, sightArt } from '../src/ui/symbols'
import { icon, symbols, type Icon } from '../src/ui/icons'
import { scopeMarkup } from '../src/ui/lens'

test('each mode, weapon, sight, player and supply graphic resolves to one local SVG definition', () => {
  const data = stencils()
  const all = Array.from(data.matchAll(/<symbol id="([^"]+)"/g), (m) => m[1])
  const available = new Set(all)
  assert.equal(all.length, available.size)
  assert.doesNotMatch(data, /undefined|\bNaN\b|<script|<foreignObject|https?:\/\//i)
  const p = initial()
  const screens = [
    setup(defaults(), p),
    records(p),
    result(new Arena(defaults()).state, 0, 0, 0, 0),
    commandCenter(p),
    depot(p),
  ]
  screens.push(scopeMarkup, ...(Object.keys(symbols) as Icon[]).map(icon))
  for (const mode of Object.keys(modes) as Mode[]) screens.push(home(p, { ...defaults(), mode }))
  for (const tab of ['primary', 'secondary', 'optic', 'paint', 'skin'] as const)
    screens.push(locker(p, tab, 0))
  for (const i of guns.keys()) screens.push(gunArt(i))
  for (const i of optics.keys()) screens.push(sightArt(i))
  const used = new Set(
    screens.flatMap((markup) => Array.from(markup.matchAll(/<use href="#([^"]+)"/g), (m) => m[1])),
  )
  assert.deepEqual(used, available)
})
test('the display lettering keeps an accessible title, mode name, direct actions and rebindable controls', () => {
  const p = initial()
  for (const mode of Object.keys(modes) as Mode[]) {
    const page = home(p, { ...defaults(), mode })
    assert.match(page, /h1 aria-label="土豆前线"/)
    assert.ok(page.includes(signs[mode].short))
    for (const action of [
      'start',
      'mode-duel',
      'mode-team',
      'mode-salvage',
      'mode-cup',
      'mode-range',
      'wardrobe',
      'loadout',
      'command',
      'guide',
      'settings',
      'online',
      'friends',
      'records',
    ])
      assert.ok(page.includes('data-act="' + action + '"'), action)
  }
})

test('lens and icons leave the negative origin inside the source symbol, never in both nested viewports', () => {
  const art = stencils()
  assert.match(art, /<symbol id="wp-reticle" viewBox="-220 -220 440 440">/)
  assert.match(scopeMarkup, /<svg viewBox="0 0 440 440"><use href="#wp-reticle"/)
  for (const id of Object.keys(symbols) as Icon[]) {
    assert.ok(art.includes('id="wp-icon-' + id + '" viewBox="-1 -1 26 26"'))
    assert.ok(icon(id).includes('viewBox="0 0 26 26"'))
  }
})

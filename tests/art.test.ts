import assert from 'node:assert/strict'
import test from 'node:test'
import { stencils } from '../src/art/stencils'
import { defaults, modes, type Mode } from '../src/core/arena'
import { initial } from '../src/core/profile'
import { home, locker, modesScreen } from '../src/ui/screens'
import { commandCenter, depot } from '../src/ui/career'
import { guns, optics } from '../src/core/gear'
import { gunArt, sightArt } from '../src/ui/symbols'

test('each mode, weapon, sight, player and supply graphic resolves to one local SVG definition', () => {
  const data = stencils()
  const all = Array.from(data.matchAll(/<symbol id="([^"]+)"/g), (m) => m[1])
  const available = new Set(all)
  assert.equal(all.length, available.size)
  assert.doesNotMatch(data, /undefined|\bNaN\b|<script|<foreignObject|https?:\/\//i)
  const p = initial()
  const screens = [modesScreen(defaults()), commandCenter(p), depot(p)]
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
    assert.match(page, /h1 aria-label="风港行动"/)
    assert.ok(page.includes(modes[mode].title))
    for (const action of [
      'start',
      'modes',
      'maps',
      'difficulty',
      'wardrobe',
      'command',
      'guide',
      'settings',
      'online',
      'loadout',
      'records',
    ])
      assert.ok(page.includes('data-act="' + action + '"'), action)
  }
})

import { guns, optics } from '../core/gear.ts'
import { signs, posters } from '../ui/symbols.ts'
import { lettering, insignia, stamp } from '../ui/identity.ts'
import { gunArt, sightArt, illustration } from '../ui/posters.ts'
import { signalTower, supplyPrint, supplyArt } from '../ui/portmarks.ts'
import { symbols } from '../ui/icons.ts'
import { reticle } from './reticle.ts'

// Convert the source drawings once when assembling the document. HUD updates
// and menu transitions can then reference the same paths with SVG <use>.
export function stencils() {
  const entries: Record<string, string> = { title: lettering(), insignia: insignia(), tower: signalTower() }
  entries.reticle = reticle()
  for (const [name, path] of Object.entries(symbols))
    entries['icon-' + name] = '<svg viewBox="-1 -1 26 26"><path d="' + path + '"/></svg>'
  for (const key of signs) entries['nav-' + key] = stamp(key)
  for (const key of posters) entries['poster-' + key] = illustration(key)
  for (const i of guns.keys()) entries['gun-' + i] = gunArt(i)
  for (const i of optics.keys()) entries['sight-' + i] = sightArt(i)
  for (const i of supplyArt.keys()) entries['goods-' + i] = supplyPrint(i)
  return Object.entries(entries)
    .map(([id, value]) => {
      const match = /^<svg [^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>$/.exec(value)
      if (!match || !match[2] || match[2].includes('undefined')) throw Error('Invalid illustration ' + id)
      return `<symbol id="wp-${id}" viewBox="${match[1]}">${match[2]}</symbol>`
    })
    .join('')
}

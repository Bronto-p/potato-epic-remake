import type { Mode } from '../core/arena.ts'

function print(id: string, cls: string, view: string) {
  return `<svg aria-hidden="true" focusable="false" class="${cls}" viewBox="${view}" fill="currentColor"><use href="#wp-${id}"/></svg>`
}
export const lettering = () => print('title', 'letter-art', '0 0 430 182')
export const insignia = () => print('insignia', 'insignia', '-8 -8 96 96')
export const sightArt = (id: number) => print('sight-' + id, 'optic-art', '0 0 82 54')
export const supplyPrint = (id: number) => print('goods-' + id, 'supply-print', '0 0 82 82')

// Stills rendered from the game's own models, so a card always shows the
// thing you get. dev/look.html takes them again after a model changes.
const still = (name: string, cls: string, width: number, height: number) =>
  `<img class="${cls}" src="./art/${name}.webp" width="${width}" height="${height}" alt="" loading="lazy" decoding="async" draggable="false">`
export const gunArt = (id: number) => still('gun-' + id, 'gun-art', 320, 160)
export const heroArt = (id: number) => still('hero-' + id, 'hero-art', 300, 460)
export const mapArt = (id: number) => still('map-' + id, 'map-art', 640, 360)
export const modeArt = (mode: Mode) =>
  mode === 'range' ? mapArt(3) : still('mode-' + mode, 'map-art', 640, 360)

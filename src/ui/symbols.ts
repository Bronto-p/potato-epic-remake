import type { Mode } from '../core/arena.ts'

export const signs = [
  'command',
  'salvage',
  'loadout',
  'wardrobe',
  'records',
  'guide',
  'online',
  'map',
  'chevrons',
] as const
export const posters = [
  'salvage',
  'skills',
  'zone',
  'cup',
  'breach',
  'range',
  'rush',
] as const satisfies Mode[]
type Sign = (typeof signs)[number]

function print(id: string, cls: string, view: string) {
  return `<svg aria-hidden="true" focusable="false" class="${cls}" viewBox="0 0 ${view}" fill="currentColor"><use href="#wp-${id}"/></svg>`
}
export const lettering = () => print('title', 'letter-art', '413 111')
export const insignia = () => print('insignia', 'insignia', '80 80')
export const stamp = (key: Sign) => print('nav-' + key, 'prints', '56 56')
export const gunArt = (id: number) => print('gun-' + id, 'ordnance', '214 82')
export const sightArt = (id: number) => print('sight-' + id, 'optic-art', '82 54')
export const signalTower = () => print('tower', 'signal-tower', '190 140')
export const supplyPrint = (id: number) => print('goods-' + id, 'supply-print', '82 82')
export function illustration(mode: Mode, gun = 0) {
  if (mode === 'duel') return gunArt(gun)
  if (mode === 'pairs' || mode === 'team') {
    const pair = mode === 'pairs'
    return `<div class="twins">${gunArt(pair ? 1 : 6)}${gunArt(pair ? 10 : 3)}</div>`
  }
  return print('poster-' + mode, 'mission-art', '160 120')
}

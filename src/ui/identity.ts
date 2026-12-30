import { face, han, latin } from './logo.ts'

export const title = '土豆前线'
// The display face is under 3 KB, so it ships inside the script and there is
// never a frame of fallback type.
export function loadFace() {
  const bytes = Uint8Array.from(atob(face), (c) => c.charCodeAt(0))
  document.fonts.add(new FontFace('Spud', bytes))
}
// A potato in a rangefinder: the one mark used for the tab, the logo and coins.
const spud = `<path fill="#121318" d="M30 6h28l10 5 8 12 2 20-7 18-12 11-20 4-17-4L9 60 4 42l4-20 10-11Z"/>
<path fill="#c98a45" d="M31 11h25l9 4 7 10 1 18-6 15-10 10-18 3-15-4-11-11-4-14 4-18 9-9Z"/>
<path fill="#dda35c" d="M31 11h25l9 4 4 6-8 4H42l-9 8-4 14-10 2-8-7 2-18 9-9Z"/>
<path fill="#8c5a2b" d="M30 25h6v5h-6Zm26 6h6v5h-6ZM24 47h5v5h-5Zm25 8h7v5h-7Zm11-12h4v4h-4Z"/>`
const sight = `<path fill="none" stroke="#121318" stroke-width="9" d="M40 -6v22m0 48v22M-6 40h22m48 0h22"/>
<path fill="none" stroke="#f0642f" stroke-width="4.5" d="M40 -4v18m0 52v18M-4 40h18m52 0h18"/>`
export const insignia = () => outline('-8 -8 96 96', spud + sight, 'insignia')
export function lettering() {
  return `<svg class="letter-art" viewBox="0 0 430 182" aria-hidden="true">
<path fill="currentColor" d="${han}"/><path fill="currentColor" transform="translate(27 -1)" d="${latin}"/>
<g transform="translate(18 117) scale(.67)">${spud}${sight}</g></svg>`
}

export const outline = (view: string, art: string, cls = 'prints') =>
  `<svg class="${cls}" viewBox="${view}" aria-hidden="true" fill="currentColor" focusable="false">${art}</svg>`

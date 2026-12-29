// Hand-built display lettering. The notches align to the same 4-unit grid
// as the armory pictograms. Keep a real accessible heading outside the artwork.
const glyphs = [
  'M9 5H80V67L86 73 92 69V87L80 92 66 80V19H23V64L16 89H0L9 60ZM28 24H43L47 31 52 24H65L54 48 65 73H50L46 64 39 77H24L39 48Z',
  'M2 3L18 9V22L2 16ZM1 28 17 34V47L1 41ZM6 55H19L13 89H0ZM22 11H34V4H47V11H65V4H78V11H91V22H78V30H94V41H81L94 53V63L82 57V69H45V77H81V72H93V82L87 88H38L31 81V56L21 63V49L32 41H20V30H34V22H22ZM47 22V30H65V22ZM47 41 42 47H70L65 41ZM45 56V60H69V56Z',
  'M0 22L20 4H38L13 30H0ZM1 46L22 25H39L27 40V89H12V55L1 62ZM43 7H89V21H43ZM37 33H94V47H80V81L73 89H47L43 75H64V47H37Z',
  'M3 9H44V22H3ZM0 30H46V43H27L15 66 31 63 28 52H41L48 78H35L34 75 1 82V67L13 43H0ZM62 4H76L75 20H95L91 81 82 89H64L60 76H77L80 34H74L70 62 58 89H43L57 58 60 34H49V20H61Z',
]
export function lettering() {
  const ink = glyphs
    .map((d, i) => `<path transform="translate(${i * 97} 0)" fill-rule="evenodd" d="${d}"/>`)
    .join('')
  return `<svg class="letter-art" viewBox="0 0 413 111" aria-hidden="true">
 <g transform="translate(25,6) skewX(-10)">
 <g fill="var(--logo-edge)" stroke="var(--logo-edge)" stroke-width="10" stroke-linejoin="miter" transform="translate(-1,6)">${ink}</g>
 <g fill="var(--logo-edge)" stroke="var(--logo-edge)" stroke-width="8">${ink}</g>
 <g fill="var(--logo-face)">${ink}</g>
 <path fill="var(--logo-accent)" d="M0 90H19L17 97H-5ZM300 82L332 75 333 81 299 88ZM152 89H189L184 95H146ZM245 83H260L256 89H246Z"/>
 </g></svg>`
}

export const outline = (view: string, art: string, cls = 'prints') =>
  `<svg class="${cls}" viewBox="${view}" aria-hidden="true" fill="currentColor" focusable="false">${art}</svg>`
export const insignia = () =>
  outline(
    '0 0 80 80',
    `<path fill="#1b1919" d="m3 5 22 10h30L77 5l-3 41L40 77 6 46Z"/>
<path fill="#ff4b22" d="m10 13 20 13h20l20-13-5 24-7 5L40 66 21 42l-7-5z"/>
<path fill="#fff4db" d="m13 31 20 9 7 12 7-12 20-9-3 13-24 23-24-23z"/>
<path d="m21 33 11 4 4 8-11-5zm38 0-11 4-4 8 11-5zM33 52h14l-7 8z" fill="#191716"/>
<path d="M18 14h44l-5 10H23Z" fill="#f9e39a"/><path fill="#121213" d="M38 8h4v8h8v4h-8v5h-4v-5h-8v-4h8Z"/>`,
    'insignia',
  )

export const rifle = `<g stroke="#151414" stroke-linejoin="miter" stroke-width="2.8">
 <path fill="#19191a" d="M13 30h37l19-8h17V17h22v5h48l5 4h39v8h-39v6h-36l-8 7 10 22-19 6-11-26H84l-6 20-15-2 6-25-25 1-26 15-5-3Z"/>
 <path fill="var(--gun-metal,#444845)" d="M7 27h39l12 4-6 11-15-3-24 15H7ZM63 23h48v23H64ZM104 46h17l5 23-15 3Z"/>
 <path fill="var(--gun-plate,#eee6d6)" d="M7 26h6v30H7Zm51-4h63v14H58Zm59 0h51v18h-51ZM191 24h16v12h-16Z"/>
 <path fill="var(--gun-metal,#444845)" d="M76 19V9h-3V6h26v12h-5v4H80v-3ZM44 31h15v6H44Z"/>
 <path fill="var(--gun-plate,#eee6d6)" d="M74 6h8v12h-8ZM95 6h6v13h-6Z"/>
 </g><path fill="#19191a" d="M62 25h17v6H62Zm46 0h9v6h-9zm19 2h6v7h-6zm10 0h6v7h-6zm10 0h6v7h-6zm10 0h5v7h-5z"/>
 <path fill="var(--gun-detail,#ff4526)" d="M109 69l16-4 2 4-17 4ZM60 25h4v7h-4Zm26-13h6v4h-6ZM192 26h3v8h-3Z"/>
 <path fill="#dbd5bd" d="M16 31h21v3H16Zm51 9h10v3H67ZM109 50h2l5 14-2 1Zm6 0h2l5 13-2 1Z"/>`

export const sidearm = `<path fill="#171819" d="M44 18h123v21h-60l-3 14H86L78 71H54l11-31H43Z"/>
  <path fill="var(--gun-plate,#eee6d6)" d="M48 21h115v10H45Z"/>
  <path fill="#171819" d="M51 16V9h10v8h90v-5h8v7M58 22h4l-4 8h-4zm8 0h4l-4 8h-4zm8 0h4l-4 8h-4z"/>
  <path fill="var(--gun-metal,#555655)" d="M51 34h92v4H51Zm20 9h13L76 66H61Z"/>
  <path fill="var(--gun-detail,#ff4822)" d="M96 22h21v5H96ZM57 66h22v5H57Z"/>`
const blocks: Record<string, string> = {
  command: 'M8 4h9v45H8zm11 2L49 9l-8 11 8 12-30-4V6ZM1 47h26v6H1Z',
  salvage: 'M4 17 15 6h26l11 11v31l-5 3H9l-5-3ZM10 18h36l-7-7H17Zm1 6v18h5V24Zm29 0v18h5V24ZM22 28v6h12v-6Z',
  loadout:
    'M2 18h10l8-4h3V8h9v6h10v3h10v6H42v3H32l4 12-8 2-5-13h-4l-4 12H8l5-14-10 5Zm35 14h15v5H39ZM1 43h51v6H1Z',
  wardrobe: 'M8 30V18l8-9 22-3 10 11v12h6v6H29l-1 10H14l-7-8Zm6-3h16V15h-5v7H14Zm18 10h16l-4 11h-9Z',
  records: 'M6 8h44v10H6Zm1 14h8v13l11 8V22h8v19l7-6V22h8v17L28 53 7 39Zm12 0h5v14l-5-4Z',
  guide:
    'M24 0h8v8A20 20 0 0 1 48 24h8v8h-8A20 20 0 0 1 32 48v8h-8v-8A20 20 0 0 1 8 32H0v-8h8A20 20 0 0 1 24 8ZM28 15a13 13 0 1 0 .01 0ZM22 22h12v12H22Z',
  online:
    'M17 14l6-7h11l6 7v14H17Zm-2 17h26l5 9v9H10v-9Zm-2-17H7l-5 5v11h11Zm30 0h6l5 5v11H43ZM1 34h8l-3 7v5H1Zm54 0h-8l3 7v5h5Z',
  map: 'm6 8 14-4 16 6 14-4v40l-14 4-16-5-14 4Zm17 4v26l10 4V15Z',
  chevrons: 'M0 9h13l14 19-14 19H0l14-19zm22 0h13l14 19-14 19H22l14-19Z',
}
export const stamp = (name: string) =>
  outline('0 0 56 56', `<path fill-rule="evenodd" d="${blocks[name] ?? blocks.guide}"/>`)

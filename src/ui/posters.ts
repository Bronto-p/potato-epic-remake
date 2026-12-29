import type { Mode } from '../core/arena.ts'
import { outline, rifle, sidearm } from './identity.ts'

// Side elevations for the actual arsenal. Body, furniture and the painted
// receivers are separate colours, so the same stamps work on dark and light paper.
const plate = 'var(--gun-plate,#f6efde)',
  metal = 'var(--gun-metal,#64615d)',
  trim = 'var(--gun-detail,#fb4a29)'
const machine = `<path fill="#171619" d="M18 22H64L77 15H114L120 22H159V26H189V36H158V43H125L131 64 111 69 100 44H86L77 65H58L66 39H48L20 52H12Z"/>
<path fill="${plate}" d="M20 26h44v7H26l-5 14h-5ZM73 23H150V36H73Zm95 5h14v6h-14Z"/>
<path fill="${metal}" d="M71 42h10l-6 18H65ZM114 43h9l5 18-14 3-8-21Z"/>
<path fill="#171619" d="M86 14v-6h23v8H80ZM111 25h6v6h-6zm11 0h6v6h-6zm11 0h6v6h-6Zm12 0h5v6h-5Z"/>
<path fill="${trim}" d="M86 26h17v5H86ZM110 64l20-4 1 5-20 4Z"/>`
const knife = `<path fill="#161519" d="M21 31 28 23 82 28 84 17H95L96 26 145 31 207 25 189 44 172 55 139 59 96 54 95 65 81 62 80 52 23 47Z"/>
<path fill="${plate}" d="M95 31 148 36 193 31 172 48 137 54 95 48ZM85 23h6v36h-6Z"/>
<path fill="${metal}" d="M98 35 140 40 176 37 145 47 103 44ZM26 33h51v8H26Z"/>
<path stroke="#171619" stroke-width="4" d="m34 28 6 19m5-19 6 19m5-19 6 19m5-19 6 19"/>
<path fill="${trim}" d="M20 28h8v17h-8ZM85 25h6v10h-6Z"/>`
const shotgun = `<path fill="#161519" d="M8 35 43 29 57 23 122 23 124 19 129 19 129 23 207 23 207 34 168 34 168 44 108 44 105 39 90 39 84 49 67 49 65 60 51 58 54 41 11 61 6 59Z"/>
<path fill="${plate}" d="M11 39 45 33 57 27H88V36H53L12 55ZM118 25H202V29H118Z"/>
<path fill="${metal}" d="M90 26h24v10H90zm24 9h49v5h-49Z"/>
<path fill="${trim}" d="M116 30h41v12h-41ZM9 35h6v20H9Z"/><path d="M120 35h34" stroke="#171619" stroke-dasharray="3 4" stroke-width="7"/>`
const bolt = `<path fill="#171619" d="M2 26H41V22H65V19H133V24H192V21H211V34H146L140 40H122L142 62H132L114 43H110L100 62H91L98 41H94V52H77V40H64L57 56H41L46 37 6 50Z"/>
<path fill="${plate}" d="M7 31H58L52 36H38L7 44ZM54 25H138V35H54ZM141 27H208V30H141Z"/>
<path fill="#171619" d="M48 3H67V6H96V1H116V17H97V13H68V16H48ZM65 11H73V22H65ZM92 11H101V23H92Z"/>
<path fill="${metal}" d="M52 6h6v8h-6ZM104 4h6v10h-6Zm-20 36h6v8h-6Z"/>
<path fill="${trim}" d="M10 24H43V29H10ZM55 28H85V32H55ZM129 24h6v11h-6Z"/>`
const six = `<path fill="#161518" d="M48 15H65V21H146V16H156V37H105L99 45H92L89 56H71L63 71 38 64 53 37Z"/>
<path fill="${plate}" d="M53 26H152V33H98V38H61ZM77 44H90L85 52H73Z"/>
<path fill="#17161c" d="M68 21 74 16H94L99 26V34L93 42H73L68 36Z"/>
<path fill="${metal}" d="M73 22H94V36H73ZM105 36H135V41H105Z"/>
<path fill="${trim}" d="M55 40 69 44 59 65 45 61ZM78 24h4v9h-4ZM87 24h4v9h-4Z"/>`
const heavy = `<path fill="#15151a" d="M8 20H136V16H157V23H206V35H164V39H122L125 64 117 72H73L65 66V44H55L49 62H33L41 36 7 47Z"/>
<path fill="${plate}" d="M11 25H43V31L11 40ZM47 24H152V34H47Z"/>
<path fill="${metal}" d="M71 43H115V65H71ZM158 28H204V32H158Z"/>
<path fill="none" stroke="#191919" stroke-width="6" d="M67 20 76 8H111L114 20M135 35l16 27M142 35 129 61"/>
<path fill="${trim}" d="M74 54h36v6H74ZM63 27h49v5H63Z"/><path stroke="#171619" stroke-width="5" stroke-dasharray="3 4" d="M117 29h34M78 46v18M106 46v18"/>`
const bullpup = `<path fill="#131416" d="M4 19H47V16H114L123 21H166V25H202V36H161V41H120V52H96L91 65H76L79 40H57L66 65 44 70 32 43 6 55Z"/>
<path fill="${plate}" d="M9 24H151V32H9ZM90 40H115V47H90Z"/>
<path fill="${metal}" d="M8 37H29L9 49ZM39 41H52L59 62 47 65Z"/>
<path fill="#181618" d="M71 18V5H112V18H105V11H78V18ZM36 26H58V30H36Z"/>
<path fill="${trim}" d="M13 25H20V43H13ZM129 24H150V32H129ZM185 27H200V31H185Z"/>`
const weapons = [
  rifle,
  sidearm,
  knife,
  machine,
  shotgun,
  bolt,
  rifle +
    `<path fill="#181618" d="M76 6H109V12H76ZM12 46L36 32V46L13 57ZM149 40h10v17h-10Z"/><path fill="${metal}" d="M9 31h28v9L9 52Z"/>`,
  six,
  heavy,
  bolt +
    `<path fill="#19191b" d="M9 20H44V37H9ZM77 41H94L100 65 80 67Z"/><path fill="${trim}" d="M13 23H44V31H13ZM81 60h15v4H81Z"/>`,
  sidearm +
    `<path fill="#15151a" d="M55 61H78L75 80H48ZM145 28H178V42H145Z"/><path fill="${trim}" d="M51 73h25v5H51Z"/>`,
  machine +
    `<path fill="#171619" d="M137 40h13l-4 16-9 4ZM159 22H202V39H155ZM99 11h13v11H99Z"/><path fill="${plate}" d="M161 26h35v4h-35Z"/>`,
  bullpup,
]
export function gunArt(n: number) {
  return outline('0 0 214 82', weapons[n] ?? rifle, 'ordnance')
}

const outlined = (art: string) =>
  `<g stroke="#151413" stroke-width="4" stroke-linejoin="miter" fill="#ffe8b5">${art}</g>`
const badge = (art: string) => outline('0 0 160 120', art, 'mission-art')
function pennant() {
  return (
    outlined(
      `<path fill="#504f48" d="M30 93h87l25 16H14Z"/><path fill="#fff7db" d="M70 11h8v84h-8Z"/><path fill="#fe3b1b" d="M78 16 141 21 127 39 137 56 78 52Z"/>`,
    ) +
    `<path fill="#fff3d0" d="m95 28 10 5 15-3-7 9 5 6-12-4-10 3 4-7z"/><path fill="none" stroke="#191919" stroke-width="5" d="M42 33Q18 47 40 68M28 24Q-4 45 23 79"/>`
  )
}
const cup =
  outlined(`<path d="M44 25H17L28 60 56 71M116 25h27l-11 35-28 11" fill="none" stroke-width="11"/>
<path fill="#ffb62a" d="M39 12h82l-9 46-24 19v11h17l9 17H46l9-17h17V77L48 58Z"/>
<path fill="#fff5d6" d="M35 9h90v14H35ZM46 99h68v11H46Z"/>`) +
  `<path fill="#171412" d="m80 29 6 11 13 2-9 9 2 14-12-7-12 7 2-14-10-9 14-2Z"/><path fill="#ffe8a6" d="M49 28h6l6 25-4 5Z"/>`
const cargo =
  outlined(`<path fill="#594e38" d="M10 36 76 12 148 32 146 92 83 111 13 91Z"/>
<path fill="#e8b13d" d="M10 36 76 12 148 32 83 56Z"/>
<path fill="#ec8230" d="m10 36 73 20v55L13 92Z"/>
<path fill="#976533" d="M83 56 148 32 146 92 83 111Z"/>
<path fill="#efe6bc" d="M31 42 96 18 109 21 44 46 45 101 32 97ZM106 47 116 43 114 102 105 104Z"/>`) +
  `<path fill="#151515" d="M52 61 75 67 75 87 52 81ZM124 56l15-6v9l-15 6Z"/><path fill="#ffedc5" d="m62 64 5 2v6l5 2v4l-5-1v5l-5-1v-5l-6-2v-4l6 1Z"/>`
const power =
  outlined(`<path fill="#d4caba" d="M28 34 53 17 106 17 134 34V75L115 84 95 65 68 65 44 84 28 74Z"/>
<path fill="#e44029" d="M32 38h23v47H32Zm73 0h23v47h-23Z"/><path fill="#ffe7aa" d="M24 72H58V85H24Zm77 0h34v13h-34Z"/>
<path fill="#ffd038" d="M77 5h32L90 34H111L61 88 72 51H52Z"/>`) +
  `<path fill="#ffc138" d="M31 88H53L43 117ZM106 88h22l-9 29Z"/>`
const target = outlined(`<path fill="#534636" d="M62 64h12v45H62Zm-21 42h56v9H41Z"/>
<circle cx="67" cy="53" r="44" fill="#fff2cc"/>
<circle cx="67" cy="53" r="33" fill="#f23b1c" stroke="none"/>
<circle cx="67" cy="53" r="23" fill="#fff4d6" stroke="none"/>
<circle cx="67" cy="53" r="11" fill="#de371c" stroke="none"/>
<path fill="#192228" d="m67 53 51-34 3-10 22-4-4 8 14 4-18 10-12-1Z"/>`)
const defuse = outlined(`<path fill="#554b43" d="M50 12H112V46H99V25H64V46H50Z"/>
<path fill="#464a47" d="M24 28h112l10 11v59l-10 10H24l-10-10V39Z"/>
<path fill="#b7af91" d="M17 55h127v37H17Z"/><path fill="#1d1c1b" d="M42 43h79v41H42Z"/>
<path stroke="#ff6938" fill="none" stroke-width="6" d="M28 62V29Q20 8 6 19 M132 62V28Q141 4 154 27"/>
</g><g fill="#ff4829" stroke="none"><path d="M48 54h11v19h-11zm15 0h11v19H63Zm16 4h4v4h-4zm0 9h4v4h-4zm7-13h11v19H86zm15 0h11v19h-11Z"/>`)
const ammo = Array.from(
  { length: 3 },
  (_, i) =>
    `<g transform="translate(${i * 40 + 9} ${i === 1 ? 0 : 15})">${outlined(`<path fill="#f6ac39" d="M8 35 22 9 36 35V95H8Z"/><path fill="#fff1ca" d="M8 35H36V85H8Z"/><path fill="#fa5523" d="M5 84H39V96H5Z"/>`)}<path fill="#e0b575" d="M15 40h6v38h-6Z"/></g>`,
).join('')
export function illustration(mode: Mode, gun = 0) {
  switch (mode) {
    case 'salvage':
      return badge(cargo)
    case 'skills':
      return badge(power)
    case 'zone':
      return badge(pennant())
    case 'cup':
      return badge(cup)
    case 'breach':
      return badge(defuse)
    case 'range':
      return badge(target)
    case 'rush':
      return badge(ammo)
    case 'pairs':
      return `<div class="twins">${gunArt(1)}${gunArt(10)}</div>`
    case 'team':
      return `<div class="twins">${gunArt(6)}${gunArt(3)}</div>`
    default:
      return gunArt(gun)
  }
}

export function sightArt(id: number) {
  const grad = id < 3
  const shape =
    id === 0
      ? 'M35 19v28h12V24H35Zm-27-9h9v31H8Zm58 0h9v31h-9Z'
      : grad
        ? 'M9 42V15L21 5H64L76 15V42H68V18L61 12H23L17 18V42Z'
        : 'M6 12h12v31H6Zm11 5h46v21H17Zm41-8h18v36H58ZM34 5h12v15H34ZM29 36h20v9H29Z'
  return outline(
    '0 0 82 54',
    `<path d="${shape}M5 44H77V50H5Z"/>${grad && id ? ' <path fill="var(--accent)" d="M39 24h6v6h-6Z"/>' : ''}${id === 2 ? '<circle cx="42" cy="27" r="11" fill="none" stroke="var(--accent)" stroke-width="2"/>' : ''}`,
    'optic-art',
  )
}

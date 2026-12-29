import { outline } from './identity.ts'

export const supplyArt = [
  `<path d="M30 5h21l2 9 8 4 9-4 8 14-8 7v9l8 6-8 15-10-3-8 4-1 9H30l-1-9-8-4-10 3-8-15 8-6v-9l-8-7 8-14 9 4 8-4Z" fill="#878582"/><circle cx="40" cy="40" r="20" fill="#d5d2bb"/><circle cx="40" cy="40" r="10" fill="#45413d"/><path d="M36 16h8M17 42V35M63 42V35" stroke="#fff8d9"/>`,
  `<path d="m16 25 46-13 5 39-43 17Z" fill="#a66334"/><path d="M22 26 61 16l6 34-39 14Z" fill="#ce8152"/>
  <path d="m31 24 6 37m5-41 7 36m4-39 7 35" fill="none" stroke="#814835"/>
  <ellipse cx="20" cy="46" rx="13" ry="24" transform="rotate(-14 20 46)" fill="#e7d2a6"/><ellipse cx="20" cy="46" rx="5" ry="9" fill="#8f7352"/><path d="m58 10 7-3 7 5 5 41-6 4-5-3Z" fill="#e7d2a6"/>`,
  `<path d="m7 24 50-15 17 49-52 14Z" fill="#64805b"/><path d="m18 38 37-12 7 20-38 11Z" fill="#3a4245"/>
  <path d="M21 27l3 9m6-12 3 9m6-12 3 9m6-12 3 9M28 58l3 10m6-13 3 10m6-13 3 10m6-13 3 10" stroke="#fcd78a"/><path d="m35 40 13-4 2 6-13 4Z" stroke="none" fill="#b5dbae"/>`,
  `<path fill="#e0ae3e" d="M24 14h31l7 12v37l-7 9H24l-6-9V26Z"/><path fill="#363d40" d="M30 5h20v11H30Zm-12 18h44v9H18Zm0 33h44v8H18Z"/><path fill="#fff2b9" d="M39 21h10L42 37h11L31 61l7-18H27Z"/>`,
  `<path fill="#477ba3" d="M4 48 14 23l15 4L44 5l20 9-1 25 12 2-18 26-28 7Z"/>
  <path fill="#e0faff" d="M18 49 43 5l4 12-11 41Zm25 17 6-43 15-9-4 36Z"/>
  <path d="m6 38 23 36 14-10 31-23-28 5-9 13Z" fill="#7bc6d7"/>`,
  `<path fill="#be5836" d="M29 5h24v71H29Z"/><path fill="#be9044" d="M20 12h43v54H20ZM67 31h9v14h-9Z"/><circle cx="41" cy="39" r="29" fill="#372d27"/>
  <circle cx="41" cy="39" r="23" fill="#ffdc90"/><path d="M41 22v17l13 7" fill="none"/><circle cx="41" cy="39" r="3"/>`,
]
export const supplyPrint = (n: number) =>
  outline(
    '0 0 82 82',
    `<g fill="#171515" stroke="#181615" stroke-width="3.7" stroke-linejoin="miter">${supplyArt[n]}</g>`,
    'supply-print',
  )
export const signalTower = () =>
  outline(
    '0 0 190 140',
    `<path fill="#f87043" d="M5 49 146 21 5 32Z" opacity=".7"/>
<circle cx="128" cy="63" r="54" fill="#f14c27"/>
<path fill="#2e2a26" d="M97 119 108 56 104 55V44h4V28l13-12V9h4v7l14 11v17h4v12l-5 1 14 62Z"/>
<path fill="#ffefd0" d="M116 32h15v12h-15Zm-5 24h24l4 21h-31Zm-7 40h37l3 19H101Zm2-48h33v4h-33Z"/>
<path fill="#ed4726" d="M104 95l4-18h31l3 18Z"/>
<path d="M15 119h32l11-9 14 2 9-15 18 9 7 10 22-1 20-7 9 11 15-7 18 7v21H0Z" fill="#191716"/>
<path d="M13 130h69m-38 6h58m23-9h48" fill="none" stroke="#f1dbb7" stroke-width="3"/>
<path d="m52 59 11 5 13-6m-46 20 9 4 10-5" fill="none" stroke="#ffefce" stroke-width="3.5"/>`,
    'signal-tower',
  )

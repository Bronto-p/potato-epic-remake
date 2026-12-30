export const symbols = {
  settings:
    'M9 3 10 1h4l1 2 3 1 2-.6 2 3-1 2.6 1 2 2 1v3l-2 1-1 2 1 2-3 2-2-1-2 .7-1 2H9l-1-2-2-1-2 1-2-3 1-2-1-2-2-1v-3l2-1 1-2-1-2 3-3 2 1Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  back: 'M10 4 2 12l8 8M3 12h19',
  next: 'm8 5 7 7-7 7',
  go: 'M3 12h17M13 4l8 8-8 8',
  aim: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.1',
  hit: 'M4 4l4 4m8 8 4 4M4 20l4-4m8-8 4-4',
  coat: 'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3c0 5-8 5-8 0ZM12 9v9',
  award: 'M6 3h12v4c0 5-2 8-6 8S6 12 6 7ZM6 6H2c0 4 1 6 6 6m10-6h4c0 4-1 6-6 6M12 15v5M7 21h10',
  sound: 'M4 9h4l5-5v16l-5-5H3V9ZM17 8q4 4 0 8m3-11q6 7 0 14',
  mute: 'M3 9h5l5-5v16l-5-5H3ZM17 9l5 6m-5 0 5-6',
  duel: 'M4 3l4 1 11 13-2 2L4 7ZM15 20l5-5m-2 3 4 4M3 22l4-4m-3-3 5 5M14 8l4-4 3-1-1 4-4 4M10 15l-3 4',
  squad: 'M9 13a4 4 0 1 0-1-8 4 4 0 0 0 1 8ZM2 21v-2c0-7 14-7 14 0v2M16 5a4 4 0 0 1 0 8m2 2q5 1 4 6',
  range:
    'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 12l9-9m-5 2 3 .4.5 3M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  medal: 'M5 2h5l3 6m-2 0 4-6h5l-5 8M5 15a7 7 0 1 0 14 0 7 7 0 1 0-14 0M10 15h4M12 13v4',
  pause: 'M8 5v14M16 5v14',
  reload: 'M20 6v6h-6m5-3a8 8 0 1 0-1 9',
  fire: 'M12 2l3 5v11H9V7ZM9 8h6M8 21h8',
  jump: 'm5 16 7-7 7 7M5 9l7-7 7 7m-7 1v12',
  down: 'm5 8 7 7 7-7m-14 7 7 7 7-7M12 2v12',
  left: 'M18 3v18M13 7l-6 5 6 5M7 12h9',
  right: 'M6 3v18M11 7l6 5-6 5M7 12h10',
  guide: 'M2 4q5-2 10 2 5-4 10-2v15q-4-2-10 2-6-4-10-2ZM12 6v15',
  play: 'M5 3v18l15-9Z',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  check: 'm4 12 5 5L20 6',
  coins: 'M5 3h14l4 9-5 9H6l-5-9ZM9 12l3-4 3 4-3 4Z',
  box: 'M3 6l9-4 9 4v12l-9 4-9-4ZM3 6l9 4 9-4M12 10v12M8 4l9 4',
  home: 'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',
  bolt: 'M13 2 4 14h7l-1 8 10-13h-7Z',
  map: 'm2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17M15 5v17',
  heart: 'M7 4a5 5 0 0 0-4 8l9 9 9-9a5 5 0 0 0-9-5Q10 4 7 4Z',
  plus: 'M12 3v18M3 12h18',
  flag: 'M5 22V3m0 1c7-5 7 4 15 0v10c-8 5-8-4-15 0',
}
export type Icon = keyof typeof symbols
export const icon = (name: Icon) =>
  '<svg viewBox="0 0 26 26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"><use href="#wp-icon-' +
  name +
  '"/></svg>'

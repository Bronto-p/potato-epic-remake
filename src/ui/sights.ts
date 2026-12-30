import { outline } from './identity.ts'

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

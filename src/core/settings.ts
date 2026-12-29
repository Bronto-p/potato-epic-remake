import type { Quality } from '../art/view'
export interface Preferences {
  quality: Quality
  shake: boolean
  third: boolean
  sensitivity: number
  fov: number
  muted: boolean
  volume: number
  music: boolean
  musicVolume: number
  fps: boolean
  input: 'auto' | 'touch' | 'keys'
  reticle: number
  autoFire: boolean
  assist: boolean
  invert: boolean
  leftFire: boolean
  touchSize: number
}
export const defaultLook = (): Preferences => ({
  quality: 'auto',
  shake: true,
  third: false,
  sensitivity: 1,
  fov: 70,
  muted: false,
  volume: 0.6,
  music: true,
  musicVolume: 0.4,
  fps: false,
  input: 'auto',
  reticle: 0,
  autoFire: false,
  assist: true,
  invert: false,
  leftFire: false,
  touchSize: 1,
})

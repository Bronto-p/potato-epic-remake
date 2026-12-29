export interface Gun {
  name: string
  code: string
  type: '步枪' | '冲锋枪' | '狙击枪' | '手枪' | '霰弹枪' | '机枪' | '近战'
  damage: number
  head: number
  rpm: number
  mag: number
  reload: number
  scatter: number
  kick: number
  pellets: number
  zoom: number
  range: number
  move: number
  auto: boolean
  tint: number
}

function gun(
  name: string,
  code: string,
  type: Gun['type'],
  damage: number,
  rpm: number,
  mag: number,
  reload: number,
  scatter: number,
  kick: number,
  tint: number,
  extra: Partial<Gun> = {},
): Gun {
  return {
    name,
    code,
    type,
    damage,
    head: 1.8,
    rpm,
    mag,
    reload,
    scatter,
    kick,
    tint,
    pellets: 1,
    zoom: 1.55,
    range: 85,
    move: 1,
    auto: true,
    ...extra,
  }
}
export const guns = [
  gun('潮汐', 'AR-4', '步枪', 26, 610, 30, 1.65, 0.007, 0.008, 0xe58c3e),
  gun('燕鸥', 'P-12', '手枪', 33, 345, 12, 1.05, 0.01, 0.016, 0xc9d5d0, {
    move: 1.12,
    auto: false,
    zoom: 1.28,
  }),
  gun('珊瑚刃', 'K-2', '近战', 66, 105, 1, 0, 0, 0, 0x8fc5d5, { move: 1.22, range: 2.4, zoom: 1 }),
  gun('蜂鸟', 'SM-9', '冲锋枪', 19, 855, 36, 1.35, 0.016, 0.006, 0x42c2ab, {
    range: 53,
    move: 1.09,
    zoom: 1.3,
  }),
  gun('破浪', 'SG-8', '霰弹枪', 15, 83, 7, 2.1, 0.074, 0.041, 0xd24b36, {
    range: 26,
    pellets: 9,
    head: 1.2,
    zoom: 1.2,
  }),
  gun('远星', 'SR-6', '狙击枪', 88, 51, 6, 2.25, 0.025, 0.055, 0xd8cfa4, {
    move: 0.88,
    zoom: 4.4,
    auto: false,
    range: 200,
  }),
  gun('黑礁', 'BR-7', '步枪', 34, 465, 24, 1.9, 0.012, 0.015, 0x975338, { zoom: 1.7 }),
  gun('燧石', 'R-6', '手枪', 55, 178, 6, 1.52, 0.006, 0.031, 0xc78b46, { head: 2, move: 1.06, auto: false }),
  gun('重锚', 'MG-80', '机枪', 24, 720, 80, 3.5, 0.017, 0.012, 0x697d53, { move: 0.8, zoom: 1.35 }),
  gun('雨隼', 'DM-14', '狙击枪', 50, 215, 14, 1.8, 0.012, 0.023, 0xa9c7c1, {
    zoom: 2.7,
    auto: false,
    range: 140,
  }),
  gun('速焰', 'PD-18', '手枪', 16, 900, 18, 1.25, 0.02, 0.009, 0xcb7957, { range: 36, move: 1.11 }),
  gun('旋风', 'VX-5', '冲锋枪', 22, 750, 28, 1.25, 0.012, 0.009, 0xa792c6, { range: 55, move: 1.07 }),
  gun('浮标', 'BP-21', '步枪', 23, 690, 32, 1.55, 0.006, 0.007, 0x50777a, { zoom: 1.9 }),
]
export const primary = [0, 3, 4, 5, 6, 8, 9, 11, 12]
export const secondaries = [1, 7, 10]
export const optics = ['机瞄', '反射镜', '全息', '2×', '3×', '4×', '8×'] as const
export const opticsZoom = [1.16, 1.42, 1.6, 2, 3, 4, 8]
export const skins = [
  { name: '烈日橙', body: 0xdc6737, helmet: 0x223545, accent: 0xffbd4d, cost: 0 },
  { name: '深海蓝', body: 0x3285a6, helmet: 0x183b51, accent: 0x82f6de, cost: 90 },
  { name: '薄荷绿', body: 0x54ad8d, helmet: 0x284845, accent: 0xe4efa8, cost: 130 },
  { name: '夜航紫', body: 0x785e97, helmet: 0x2e2945, accent: 0xf79195, cost: 180 },
  { name: '雪原白', body: 0xe4e7e3, helmet: 0x53687a, accent: 0xf06c3c, cost: 220 },
  { name: '琥珀金', body: 0xffb72d, helmet: 0x413f41, accent: 0x6ee9d8, cost: 260 },
]
export const patterns = [
  { name: '出厂', tint: 0, cost: 0 },
  { name: '北海浮冰', tint: 0xc6e4e8, cost: 60 },
  { name: '救援橙', tint: 0xf65b27, cost: 85 },
  { name: '海松迷彩', tint: 0x74945f, cost: 120 },
  { name: '夜光蓝', tint: 0x27c9d7, cost: 155 },
  { name: '夕照铜', tint: 0xe79252, cost: 195 },
]

// A closed tube needs a through-lens view even at 2×. Do not infer the
// model type from a magnification threshold in the camera or the HUD.
export const isIron = (gun: Gun, optic: number) => optic === 0 || (optic === 1 && gun.type === '霰弹枪')
export const hasTube = (gun: Gun, optic: number) =>
  gun.type !== '近战' && (optic >= 3 || (optic === 1 && gun.type === '狙击枪'))
export const zoomOf = (gun: Gun, optic: number) =>
  gun.type === '近战' ? 1 : optic === 1 ? gun.zoom : (opticsZoom[optic] ?? 1)
export const throughScope = (gun: Gun, optic: number, ads: number, third: boolean) =>
  !third && ads > 0.68 && hasTube(gun, optic)

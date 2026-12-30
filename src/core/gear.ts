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
  gun('突击步枪', 'AR-4', '步枪', 26, 610, 30, 1.65, 0.007, 0.008, 0xb39a6b),
  gun('半自动手枪', 'P-12', '手枪', 33, 345, 12, 1.05, 0.01, 0.016, 0x3d4146, {
    move: 1.12,
    auto: false,
    zoom: 1.28,
  }),
  gun('战术军刀', 'K-2', '近战', 66, 105, 1, 0, 0, 0, 0x6f7478, { move: 1.22, range: 2.4, zoom: 1 }),
  gun('冲锋枪', 'SM-9', '冲锋枪', 19, 855, 36, 1.35, 0.016, 0.006, 0x4b5147, {
    range: 53,
    move: 1.09,
    zoom: 1.3,
  }),
  gun('泵动霰弹枪', 'SG-8', '霰弹枪', 15, 83, 7, 2.1, 0.074, 0.041, 0x7a4a2a, {
    range: 26,
    pellets: 9,
    head: 1.2,
    zoom: 1.2,
  }),
  gun('栓动狙击枪', 'SR-6', '狙击枪', 88, 51, 6, 2.25, 0.025, 0.055, 0x6c7352, {
    move: 0.88,
    zoom: 4.4,
    auto: false,
    range: 200,
  }),
  gun('重型步枪', 'BR-7', '步枪', 34, 465, 24, 1.9, 0.012, 0.015, 0x8a5a33, { zoom: 1.7 }),
  gun('左轮手枪', 'R-6', '手枪', 55, 178, 6, 1.52, 0.006, 0.031, 0x6b4128, {
    head: 2,
    move: 1.06,
    auto: false,
  }),
  gun('轻机枪', 'MG-80', '机枪', 24, 720, 80, 3.5, 0.017, 0.012, 0x5c6346, { move: 0.8, zoom: 1.35 }),
  gun('射手步枪', 'DM-14', '狙击枪', 50, 215, 14, 1.8, 0.012, 0.023, 0xa08a62, {
    zoom: 2.7,
    auto: false,
    range: 140,
  }),
  gun('冲锋手枪', 'PD-18', '手枪', 16, 900, 18, 1.25, 0.02, 0.009, 0x474a4e, { range: 36, move: 1.11 }),
  gun('短管冲锋枪', 'VX-5', '冲锋枪', 22, 750, 28, 1.25, 0.012, 0.009, 0x7d7a6a, { range: 55, move: 1.07 }),
  gun('无托步枪', 'BP-21', '步枪', 23, 690, 32, 1.55, 0.006, 0.007, 0x59625c, { zoom: 1.9 }),
]
export const primary = [0, 3, 4, 5, 6, 8, 9, 11, 12]
export const secondaries = [1, 7, 10]
export const optics = ['机瞄', '反射镜', '全息', '2×', '3×', '4×', '8×'] as const
export const opticsZoom = [1.16, 1.42, 1.6, 2, 3, 4, 8]
// `body` is webbing and pouches, `helmet` the harness, `accent` lenses and rolls.
export const skins = [
  { name: '企鹅队长', body: 0x8d7d5c, helmet: 0x3b3a33, accent: 0xf08a2c, cost: 0 },
  { name: '赤狐游侠', body: 0x59624a, helmet: 0x33382f, accent: 0x67c6c0, cost: 90 },
  { name: '小黄鸭', body: 0x4c5a6b, helmet: 0x2c343f, accent: 0xf4694a, cost: 130 },
  { name: '熊猫重装', body: 0x5f6d4a, helmet: 0x3a4430, accent: 0xffc34d, cost: 180 },
  { name: '狸花侦察', body: 0x6b5a45, helmet: 0x37302a, accent: 0x8fd05a, cost: 220 },
  { name: '土豆元帅', body: 0x4a4f58, helmet: 0x2a2d33, accent: 0xffd35a, cost: 260 },
]
export const patterns = [
  { name: '出厂涂装', tint: 0, cost: 0 },
  { name: '雪地数码', tint: 0xc9d2d6, cost: 60 },
  { name: '工地橙', tint: 0xd9581f, cost: 85 },
  { name: '丛林迷彩', tint: 0x66793f, cost: 120 },
  { name: '海军蓝', tint: 0x2f5f94, cost: 155 },
  { name: '黄铜匠作', tint: 0xb9843a, cost: 195 },
]

// A closed tube needs a through-lens view even at 2×. Do not infer the
// model type from a magnification threshold in the camera or the HUD.
export const isIron = (gun: Gun, optic: number) =>
  optic === 0 || (optic === 1 && (gun.type === '霰弹枪' || gun.type === '手枪'))
export const hasTube = (gun: Gun, optic: number) =>
  gun.type !== '近战' && (optic >= 3 || (optic === 1 && gun.type === '狙击枪'))
export const zoomOf = (gun: Gun, optic: number) =>
  gun.type === '近战' ? 1 : optic === 1 ? gun.zoom : (opticsZoom[optic] ?? 1)
export const throughScope = (gun: Gun, optic: number, ads: number, third: boolean) =>
  !third && ads > 0.68 && hasTube(gun, optic)

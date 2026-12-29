import * as T from 'three'
import { Blocks, group, modelMat, softShadow, unlit } from './blocks'
import { makeWeapon } from './weapons'
import { skins } from '../core/gear'

const ink = 0x172331,
  boot = 0x273444,
  web = 0x414f56,
  light = 0x8a9da1,
  fur = 0xe47832,
  cream = 0xffedcd
function fox(parent: T.Object3D, skin: number, team: number) {
  const g = group(parent, 0, 0.505, 0.005)
  const s = skins[skin],
    b = new Blocks(),
    r = new Blocks()
  const ear = 0x422735
  b.box(0, 0, 0, 0.575, 0.45, 0.482, fur)
  b.box(0, -0.11, 0.01, 0.535, 0.235, 0.503, cream)
  b.box(0, -0.156, 0.236, 0.29, 0.122, 0.137, cream)
  b.box(0, -0.1, 0.255, 0.164, 0.09, 0.15, 0xffcf97)
  b.box(0, -0.088, 0.33, 0.114, 0.068, 0.061, 0x212437)
  b.box(0, -0.124, 0.356, 0.066, 0.018, 0.015, 0x080d16)
  b.box(0, -0.159, 0.312, 0.013, 0.037, 0.011, 0x593d3d)
  b.box(0, -0.177, 0.308, 0.11, 0.012, 0.014, 0x5a3839)
  b.box(0, -0.053, 0.235, 0.067, 0.069, 0.06, fur)
  for (const side of [-1, 1]) {
    const x = side * 0.204
    // Angular cheek tufts, eyebrows and a two-tone inner ear.
    b.box(side * 0.253, -0.072, 0.146, 0.126, 0.111, 0.234, 0xffd19a)
    b.box(side * 0.28, -0.056, 0.086, 0.105, 0.07, 0.163, cream)
    b.box(side * 0.227, -0.115, 0.18, 0.119, 0.081, 0.167, cream)
    b.box(side * 0.13, 0.007, 0.246, 0.061, 0.094, 0.027, 0x0a1523)
    b.box(side * 0.13, -0.021, 0.262, 0.038, 0.018, 0.009, 0xaa6738)
    r.box(side * 0.121, 0.031, 0.264, 0.019, 0.021, 0.009, 0xfffcde)
    b.box(side * 0.206, 0.02, 0.246, 0.052, 0.028, 0.018, 0xffb35c, 0, 0, -side * 0.07)
    b.box(side * 0.217, -0.011, 0.25, 0.091, 0.035, 0.01, 0xffd593)
    b.box(side * 0.247, -0.046, 0.24, 0.093, 0.017, 0.072, 0xffedcd)
    b.box(side * 0.25, 0.075, 0.236, 0.082, 0.026, 0.019, 0xd0622a)
    b.box(side * 0.136, 0.076, 0.254, 0.106, 0.026, 0.025, ear, 0, 0, side * 0.1)
    b.box(x, 0.274, -0.023, 0.166, 0.15, 0.131, fur, 0, 0, -side * 0.12)
    b.box(x + side * 0.029, 0.367, -0.023, 0.112, 0.108, 0.113, fur)
    b.box(x + side * 0.045, 0.422, -0.02, 0.085, 0.066, 0.097, ear)
    b.box(x + side * 0.058, 0.464, -0.018, 0.058, 0.038, 0.083, ear)
    b.box(x + side * 0.014, 0.297, 0.045, 0.094, 0.119, 0.015, 0x88423c)
    b.box(x + side * 0.032, 0.369, 0.04, 0.051, 0.054, 0.02, 0xefa875)
    b.box(side * 0.294, 0.042, -0.053, 0.071, 0.19, 0.215, s.helmet)
    b.box(side * 0.328, 0.025, -0.06, 0.051, 0.147, 0.142, web)
    b.box(side * 0.358, 0.027, -0.064, 0.016, 0.08, 0.08, s.body)
    b.box(side * 0.31, 0.157, -0.054, 0.037, 0.122, 0.059, light)
    b.box(side * 0.314, -0.056, -0.005, 0.043, 0.053, 0.062, ink)
    b.box(side * 0.232, -0.041, 0.265, 0.046, 0.013, 0.012, 0xbc6439)
    b.box(side * 0.232, -0.067, 0.265, 0.03, 0.012, 0.012, 0xc67543)
  }
  // Raised aviator visor with asymmetric highlights and a working headset boom.
  b.box(0, 0.163, -0.011, 0.609, 0.123, 0.524, s.helmet)
  b.box(0, 0.227, -0.048, 0.57, 0.072, 0.426, s.helmet)
  b.box(0, 0.263, -0.052, 0.36, 0.049, 0.362, web)
  b.box(0, 0.244, 0.022, 0.059, 0.063, 0.471, s.accent)
  b.box(0, 0.132, 0.253, 0.603, 0.038, 0.126, ink)
  b.box(0, 0.181, 0.245, 0.442, 0.152, 0.09, ink)
  for (const side of [-1, 1]) {
    b.box(side * 0.13, 0.184, 0.294, 0.213, 0.123, 0.045, 0x0d1a2f)
    b.box(side * 0.127, 0.186, 0.321, 0.168, 0.09, 0.018, 0x0a546a)
    b.box(side * 0.125, 0.196, 0.332, 0.167, 0.046, 0.007, 0x209aaf)
    r.box(side * 0.12, 0.22, 0.337, 0.139, 0.013, 0.003, 0x9ff0dc)
    r.box(side * 0.123 - 0.044, 0.199, 0.338, 0.021, 0.024, 0.005, 0xd3fff2)
    r.box(side * 0.128 + 0.04, 0.168, 0.338, 0.061, 0.008, 0.005, 0x39dad9)
  }
  for (const side of [-1, 1]) {
    b.box(0.267 * side, 0.192, 0.282, 0.031, 0.089, 0.045, s.accent)
    b.box(0.269 * side, 0.203, 0.305, 0.011, 0.02, 0.006, ink)
    b.box(0.211 * side, 0.266, 0.168, 0.072, 0.013, 0.038, light)
    b.box(0.08 * side, 0.257, 0.196, 0.038, 0.02, 0.091, ink)
  }
  b.box(-0.027, -0.076, 0.363, 0.044, 0.011, 0.003, 0x52545d)
  b.box(0, 0.183, 0.326, 0.038, 0.052, 0.031, light)
  b.beam([-0.326, -0.018, 0.016], [-0.2, -0.157, 0.329], 0.02, ink)
  b.box(-0.175, -0.167, 0.335, 0.073, 0.047, 0.041, web)
  b.box(0.184, 0.12, -0.279, 0.13, 0.047, 0.026, team === 0 ? 0x36dbdc : 0xff5c43)
  b.mesh(g, modelMat)
  r.mesh(g, unlit, false)
  return g
}

function leg(parent: T.Object3D, side: number, skin: number) {
  const g = group(parent, side * 0.142, 0.772, 0)
  const b = new Blocks()
  b.box(0, -0.176, 0, 0.215, 0.335, 0.242, web)
  b.box(0, -0.465, 0.008, 0.192, 0.311, 0.235, boot)
  b.box(0, -0.302, 0.113, 0.174, 0.183, 0.085, ink)
  b.box(0, -0.299, 0.155, 0.14, 0.12, 0.042, web)
  b.box(0, -0.207, 0.003, 0.232, 0.045, 0.25, ink)
  b.box(0.116 * side, -0.12, -0.025, 0.083, 0.177, 0.185, skins[skin].helmet)
  b.box(0.161 * side, -0.066, -0.026, 0.019, 0.058, 0.169, skins[skin].body)
  b.box(0, -0.626, 0.065, 0.222, 0.191, 0.354, ink)
  b.box(0, -0.665, 0.185, 0.235, 0.117, 0.177, boot)
  b.box(0, -0.734, 0.066, 0.246, 0.073, 0.427, 0x151e2a)
  b.box(0, -0.707, 0.278, 0.241, 0.021, 0.034, skins[skin].accent)
  for (let k = 0; k < 3; k++) b.box(0, -0.549 - k * 0.029, 0.139, 0.151, 0.014, 0.029, light)
  b.box(0, -0.694, 0.277, 0.108, 0.031, 0.023, 0x363f4b)
  b.box(0, -0.301, 0.184, 0.078, 0.033, 0.019, 0x566873)
  for (let i = -1; i <= 1; i++) b.box(i * 0.067, -0.745, 0.274, 0.043, 0.018, 0.027, 0x544e41)
  b.box(side * 0.1, -0.152, 0.027, 0.061, 0.039, 0.208, web)
  b.mesh(g, modelMat)
  return g
}

export function makeAgent(
  parent: T.Object3D,
  skin: number,
  gun: number,
  team = 0,
  finish = 0,
  optics = 1,
  combat = false,
) {
  const root = group(parent)
  const hips = group(root),
    upper = group(hips, 0, 1.072, 0)
  const body = new Blocks(),
    decals = new Blocks(),
    s = skins[skin],
    signal = team === 0 ? 0x54e8d2 : 0xff4b32
  root.add(softShadow())
  const legs = [leg(hips, -1, skin), leg(hips, 1, skin)]
  const head = fox(upper, skin, team)
  const tail = group(hips, 0, 0.801, -0.135)
  const t = new Blocks()
  t.box(0, -0.067, -0.142, 0.164, 0.15, 0.25, 0xbb5124, -0.42)
  t.box(0.014, -0.036, -0.326, 0.197, 0.184, 0.254, fur, 0.37)
  t.box(0.038, 0.064, -0.493, 0.175, 0.173, 0.18, cream, 0.46)
  t.box(0.045, 0.141, -0.586, 0.126, 0.123, 0.104, cream, 0.42)
  t.mesh(tail, modelMat)
  body.box(0, -0.06, 0, 0.508, 0.621, 0.344, s.body)
  body.box(0, -0.08, 0.033, 0.54, 0.424, 0.389, s.helmet)
  body.box(0, -0.019, 0.19, 0.454, 0.284, 0.13, web)
  body.box(0, 0.196, 0.016, 0.415, 0.121, 0.364, ink)
  body.box(0, 0.23, 0.018, 0.485, 0.112, 0.394, s.body)
  body.box(0, 0.152, 0.156, 0.386, 0.071, 0.149, s.accent)
  body.box(0.13, 0.068, 0.264, 0.176, 0.079, 0.018, ink)
  decals.box(0.126, 0.07, 0.275, 0.103, 0.03, 0.01, signal)
  body.box(0, -0.293, 0.008, 0.557, 0.091, 0.408, boot)
  body.box(0, -0.292, 0.214, 0.097, 0.068, 0.035, light)
  body.box(0, -0.04, -0.235, 0.445, 0.46, 0.192, web)
  body.box(0, -0.069, -0.341, 0.389, 0.311, 0.083, s.helmet)
  body.box(0, 0.146, -0.3, 0.438, 0.113, 0.144, boot)
  body.box(0.188, 0.274, -0.27, 0.021, 0.246, 0.027, ink)
  decals.box(0.188, 0.404, -0.27, 0.025, 0.026, 0.032, signal)
  body.box(-0.29, 0.116, -0.153, 0.085, 0.177, 0.106, ink)
  body.box(-0.29, 0.265, -0.153, 0.018, 0.28, 0.019, boot)
  for (const d of [-1, 1]) {
    body.box(d * 0.199, 0.043, 0.194, 0.069, 0.287, 0.082, ink, 0, 0, -0.095 * d)
    body.box(d * 0.2, 0.099, 0.23, 0.082, 0.061, 0.027, light)
    body.box(d * 0.199, 0.098, 0.246, 0.056, 0.036, 0.016, ink)
    body.box(d * 0.148, -0.025, -0.37, 0.047, 0.362, 0.029, boot)
    body.box(d * 0.163, -0.074, -0.398, 0.034, 0.135, 0.022, s.accent)
    body.box(d * 0.328, 0.077, 0.016, 0.191, 0.253, 0.266, s.body, 0, 0, d * 0.05)
    body.box(d * 0.338, 0.17, 0.012, 0.21, 0.086, 0.274, s.helmet)
    body.box(d * 0.359, 0.1, 0.02, 0.167, 0.069, 0.28, signal)
    body.box(d * 0.318, -0.043, 0.016, 0.204, 0.058, 0.252, boot)
    body.box(d * 0.274, -0.257, 0.072, 0.09, 0.169, 0.172, web)
  }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.144
    body.box(x, -0.141, 0.236, 0.12, 0.177, 0.094, ink)
    body.box(x, -0.121, 0.283, 0.119, 0.148, 0.045, 0x526069)
    body.box(x, -0.082, 0.308, 0.121, 0.043, 0.029, web)
    body.box(x, -0.125, 0.315, 0.023, 0.033, 0.02, light)
  }
  for (const side of [-1, 1]) {
    const grip = combat
      ? side < 0
        ? [-0.158, 0.043, 0.29]
        : [-0.074, 0.09, 0.589]
      : side < 0
        ? [-0.171, -0.066, 0.402]
        : [0.174, 0.022, 0.456]
    const elbow = [side * 0.341, -0.103, 0.146]
    body.beam([side * 0.332, 0.059, 0.02], elbow, 0.178, s.body)
    body.beam(elbow, grip, 0.158, web)
    body.box(side * 0.32, -0.087, 0.176, 0.204, 0.166, 0.179, s.body)
    if (!combat) {
      body.box(side * 0.272, -0.071, 0.266, 0.158, 0.166, 0.117, s.helmet, -0.22, -side * 0.52)
      body.box(side * 0.255, -0.072, 0.301, 0.166, 0.17, 0.034, s.accent, -0.22, -side * 0.52)
    }
    body.box(grip[0], grip[1], grip[2], 0.135, 0.133, 0.136, boot, -0.07, 0, side * 0.14)
    for (let k = 0; k < 3; k++)
      body.box(grip[0], grip[1] + 0.037 - 0.036 * k, grip[2] + 0.068, 0.105, 0.024, 0.016, web)
  }
  // Shoulder tags, webbing and utility fasteners are part of the same mesh.
  for (const side of [-1, 1]) {
    body.box(side * 0.353, 0.162, 0.149, 0.126, 0.026, 0.019, ink)
    for (let k = 0; k < 3; k++)
      body.box(side * (0.311 + 0.031 * k), 0.16, 0.164, 0.015, 0.021, 0.009, s.accent)
    body.box(side * 0.204, -0.255, 0.218, 0.057, 0.084, 0.029, ink)
    body.box(side * 0.202, -0.231, 0.233, 0.045, 0.023, 0.012, light)
    body.box(side * 0.324, -0.032, 0.169, 0.039, 0.072, 0.014, s.helmet, 0, 0, 0.48 * side)
    body.box(side * 0.372, -0.1, 0.209, 0.037, 0.066, 0.13, s.accent)
  }
  body.box(0, -0.294, 0.239, 0.064, 0.045, 0.017, ink)
  body.box(0.23, -0.212, 0.132, 0.092, 0.14, 0.142, s.body)
  body.mesh(upper, modelMat)
  decals.mesh(upper, unlit, false)
  const rifle = makeWeapon(upper, gun, finish, optics)
  rifle.root.position.set(-0.14, 0.005, 0.443)
  rifle.root.rotation.set(0, -1.65, 0.16, 'ZXY')
  rifle.root.scale.setScalar(1.15)
  if (combat) {
    rifle.root.position.set(-0.149, 0.13, 0.29)
    rifle.root.rotation.set(0, -3.02, 0, 'ZXY')
    rifle.root.scale.setScalar(0.96)
  }
  const update = (
    time: number,
    stride: number,
    motion: number,
    crouch: number,
    pitch: number,
    gunKick: number,
    menu = false,
  ) => {
    const swing = Math.sin(stride * 2.95) * motion
    const breath = Math.sin(time * 2.42)
    legs[0].rotation.x = swing * 0.76 + crouch * 0.68
    legs[1].rotation.x = -swing * 0.76 + crouch * 0.68
    legs[0].rotation.z = menu ? -0.104 : 0
    legs[1].rotation.z = menu ? 0.115 : 0
    legs[1].position.z = menu ? -0.078 : 0
    tail.rotation.y = Math.sin(time * 2.1) * 0.23 + 1.09 + swing * 0.14
    upper.position.y = 1.072 + breath * 0.009 + Math.abs(swing) * 0.024 - crouch * 0.48
    upper.rotation.x = -pitch * 0.38 + 0.09 * motion - crouch * -0.08
    upper.rotation.z = swing * 0.037
    head.rotation.x = -pitch * 0.6 + breath * 0.018 + (menu ? 0.042 : 0)
    head.rotation.y = menu ? 0.26 + Math.sin(time * 0.82) * 0.119 : 0
    rifle.root.rotation.z = combat ? 0 : 0.16 + breath * 0.012 + gunKick * 0.9
    rifle.root.position.z = (combat ? 0.29 : 0.443) - gunKick * 0.21
    rifle.flash.visible = gunKick > 0.09
    hips.rotation.y = menu ? -0.29 : 0
    legs.forEach((l) => {
      l.scale.y = 1 - crouch * 0.39
      l.position.y = 0.772 - crouch * 0.43
    })
  }
  update(0, 0, 0, 0, 0, 0)
  return { root, upper, head, rifle, update, gun, skin }
}

import { fineParts, flare } from './details'
import * as T from 'three'
import { Blocks, group, modelMat, unlit } from './blocks'
import { guns, patterns, hasTube, isIron } from '../core/gear'
import { random } from '../core/math'
const metal = 0x354253,
  black = 0x151f2a,
  rubber = 0x202a37,
  edge = 0x697886,
  bolt = 0xc7ced0
export function makeWeapon(parent: T.Object3D, index: number, finish = 0, optics = 1, arms = false) {
  const root = group(parent)
  const body = new Blocks(),
    paint = new Blocks(),
    mag = new Blocks()
  const cfg = guns[index],
    color = patterns[finish]?.tint || cfg.tint
  const pistol = cfg.type === '手枪',
    sniper = cfg.type === '狙击枪',
    smg = cfg.type === '冲锋枪'
  const blade = cfg.type === '近战',
    mg = cfg.type === '机枪',
    sg = cfg.type === '霰弹枪'
  const length = pistol ? 0.27 : sniper ? 0.92 : smg ? 0.47 : sg ? 0.78 : mg ? 0.77 : 0.665
  const fore = pistol ? 0.17 : sniper ? 0.5 : smg ? 0.33 : sg ? 0.49 : mg ? 0.51 : 0.45
  const gripColor = finish ? color : rubber
  const wire = 0xf4d78b
  if (blade) {
    body.box(0, 0, 0.045, 0.051, 0.06, 0.2, black)
    for (let i = 0; i < 7; i++) body.box(0, 0, -0.032 + i * 0.025, 0.053, 0.065, 0.012, gripColor)
    body.box(0, 0.01, -0.058, 0.065, 0.142, 0.026, edge)
    body.box(0, 0.013, -0.18, 0.018, 0.084, 0.22, bolt)
    body.box(0, 0.034, -0.211, 0.019, 0.036, 0.26, edge)
    body.box(0, 0.029, -0.345, 0.014, 0.049, 0.123, bolt, -0.18)
    body.box(0, -0.011, -0.311, 0.019, 0.029, 0.095, bolt, 0.44)
    body.box(0, 0.056, -0.217, 0.02, 0.01, 0.237, color)
    for (let i = 0; i < 5; i++) body.box(0, 0.058, -0.09 - i * 0.022, 0.022, 0.019, 0.012, black)
    body.box(0, 0, 0.152, 0.065, 0.078, 0.027, edge)
  } else {
    // Upper and lower receivers, shouldered stock and recoil pad.
    body.box(0, 0.025, -0.07, 0.099, 0.132, 0.278, metal)
    body.box(0, 0.066, -0.079, 0.106, 0.077, 0.285, color)
    body.box(0, 0.06, 0.07, 0.097, 0.073, 0.025, edge)
    body.box(0, -0.097, 0.015, 0.063, 0.154, 0.075, gripColor, -0.23)
    body.box(0, -0.162, 0.031, 0.066, 0.037, 0.084, black, -0.23)
    body.box(0, -0.086, -0.058, 0.025, 0.01, 0.105, black)
    body.box(0, -0.057, -0.105, 0.026, 0.066, 0.013, black)
    body.box(0, -0.051, -0.044, 0.018, 0.036, 0.008, edge, -0.28)
    if (!pistol) {
      body.box(0, 0.041, 0.145, 0.065, 0.065, 0.205, black)
      body.box(0, 0.052, 0.219, 0.096, 0.084, 0.165, metal)
      body.box(0, 0.088, 0.224, 0.1, 0.028, 0.163, gripColor)
      body.box(0, 0.006, 0.257, 0.083, 0.091, 0.12, metal, 0.28)
      body.box(0, 0.005, 0.309, 0.091, 0.184, 0.035, rubber)
      for (let i = 0; i < 6; i++) body.box(0, -0.065 + 0.025 * i, 0.329, 0.088, 0.009, 0.009, edge)
      body.box(0, 0.038, 0.1, 0.079, 0.09, 0.017, edge)
      // Magazine.
      if (mg) {
        mag
          .box(0, -0.127, -0.159, 0.17, 0.19, 0.17, 0x45563f)
          .box(0, -0.19, -0.159, 0.177, 0.038, 0.175, black)
      } else if (!sg) {
        mag.box(0, -0.088, -0.15, 0.074, 0.144, 0.096, metal, index === 6 ? 0.2 : 0.09)
        mag.box(0, -0.177, -0.169, 0.076, 0.095, 0.098, black, index === 6 ? 0.37 : 0.17)
        mag.box(0, -0.218, -0.178, 0.08, 0.027, 0.106, color, 0.17)
        for (const s of [-1, 1])
          for (let k = 0; k < 3; k++)
            mag.box(s * 0.039, -0.124, -0.13 - 0.021 * k, 0.006, 0.133, 0.009, edge, 0.135)
      }
      body.box(0, 0.039, -(fore + 0.201) / 2, 0.092, 0.109, fore - 0.2, sg ? 0x8e5131 : color)
      const vents = Math.max(3, Math.round((fore - 0.216) / 0.031))
      for (let k = 0; k < vents; k++) {
        const z = -0.22 - k * 0.03
        body.box(0, 0.064, z, 0.096, 0.024, 0.016, rubber)
        body.box(0, 0.008, z, 0.097, 0.013, 0.017, metal)
      }
      body.box(0, -0.014, -(fore + 0.19) / 2, 0.072, 0.04, fore - 0.19, sg ? 0xb06e3e : black)
      if (!sniper && !sg) body.box(0, -0.063, -fore + 0.088, 0.041, 0.102, 0.051, black, -0.18)
    } else {
      body.box(0, 0.058, -0.079, 0.081, 0.09, 0.328, black)
      body.box(0, 0.093, -0.07, 0.078, 0.045, 0.298, color)
      body.box(0, 0.089, 0.086, 0.074, 0.044, 0.022, metal)
      for (let i = 0; i < 6; i++) body.box(0, 0.074, 0.063 - i * 0.014, 0.091, 0.048, 0.007, edge)
      if (index === 7) body.box(0, 0.019, -0.092, 0.132, 0.11, 0.086, 0x8d9bab)
      mag.box(0, -0.195, 0.035, 0.073, 0.045, 0.093, metal, -0.225)
    }
    const tubeWidth = sniper ? 0.034 : sg ? 0.052 : 0.042
    body.box(0, 0.043, -(fore + length) / 2, tubeWidth, tubeWidth, length - fore, metal)
    if (sg) body.box(0, -0.009, -0.546, 0.036, 0.036, 0.325, edge)
    body.box(0, 0.043, -fore, 0.079, 0.081, 0.043, black)
    body.box(0, 0.044, -length + 0.046, 0.062, 0.063, 0.111, black)
    body.box(0, 0.043, -length - 0.013, 0.036, 0.038, 0.005, 0x070b13)
    for (let i = 0; i < 3; i++) body.box(0, 0.043, -length + 0.007 + i * 0.025, 0.065, 0.066, 0.008, edge)
    for (const s of [-1, 1]) {
      body.box(s * 0.052, 0.025, -0.07, 0.009, 0.045, 0.142, rubber)
      body.box(s * 0.057, 0.033, -0.07, 0.004, 0.023, 0.085, edge)
      body.box(s * 0.059, 0.031, -0.046, 0.005, 0.022, 0.034, black)
      for (const z of [-0.184, 0.026]) body.box(s * 0.054, 0.009, z, 0.009, 0.012, 0.012, bolt)
      for (let j = 0; j < 3; j++)
        body.box(s * 0.056, 0.071, -0.14 - j * 0.015, 0.008, 0.028, 0.008, wire, 0, 0, 0.29)
    }
    if (finish) {
      const rng = random(926 + finish * 60)
      for (let j = 0; j < 14; j++) {
        const x = (rng() - 0.5) * 0.075
        body.box(x, 0.106, -0.197 + rng() * 0.241, 0.02, 0.004, 0.016, j % 3 ? edge : color)
      }
    }
    body.box(0, 0.11, -0.067, 0.066, 0.019, 0.265, black)
    for (let i = 0; i < 13; i++) body.box(0, 0.119, 0.043 - i * 0.02, 0.071, 0.012, 0.012, edge)
    // Mechanically distinct iron, open reflex and telescopic sights.
    if (isIron(cfg, optics)) {
      for (const s of [-1, 1]) {
        body.box(s * 0.026, 0.142, 0.026, 0.015, 0.05, 0.018, black)
        paint.box(s * 0.026, 0.154, 0.036, 0.009, 0.01, 0.003, 0xffd888)
      }
      body.box(0, 0.117, -fore, 0.014, 0.119, 0.013, black)
      paint.box(0, 0.17, -fore + 0.008, 0.012, 0.012, 0.004, 0x72ffdb)
    } else if (hasTube(cfg, optics)) {
      body.box(0, 0.157, -0.089, 0.061, 0.089, 0.14, metal)
      body.box(0, 0.201, -0.073, 0.091, 0.091, 0.305, black)
      for (const z of [-0.215, -0.139, 0.04, 0.082]) body.box(0, 0.201, z, 0.117, 0.115, 0.049, metal)
      body.box(0, 0.202, 0.11, 0.097, 0.095, 0.022, black)
      body.box(0, 0.202, 0.122, 0.075, 0.073, 0.004, 0x397c8a)
      body.box(0, 0.205, 0.125, 0.065, 0.051, 0.002, 0x142d46)
      body.box(0, 0.263, -0.082, 0.05, 0.051, 0.06, black)
      body.box(0, 0.267, -0.082, 0.054, 0.012, 0.064, color)
    } else {
      const side = optics === 2 ? 0.065 : 0.053
      body.box(0, 0.139, -0.084, 0.123, 0.034, 0.115, metal)
      body.box(0, 0.152, -0.087, 0.12, 0.019, 0.105, black)
      for (const s of [-1, 1]) {
        body.box(s * side, 0.194, -0.09, 0.014, 0.084, 0.05, black)
        body.box(s * side, 0.193, -0.062, 0.014, 0.08, 0.008, edge)
        body.box(s * (side - 0.009), 0.233, -0.091, 0.024, 0.016, 0.051, metal)
      }
      body.box(0, 0.243, -0.09, side * 1.75, 0.015, 0.05, metal)
      paint.box(0.037, 0.144, -0.024, 0.022, 0.007, 0.005, 0x60ffb3)
    }
  }
  const slide = arms && !blade ? fineParts(root, body, paint, cfg, optics, color) : null
  const support = arms && !blade ? group(root) : null
  const offhand = new Blocks(),
    watch = new Blocks()
  if (arms) {
    // Weapon-local hands and sleeves keep grip and sights registered throughout recoil.
    const glove = 0x273341,
      material = 0x525e65
    body.box(0.026, -0.09, 0.04, 0.114, 0.12, 0.114, glove, -0.18)
    for (let k = 0; k < 3; k++)
      body.box(-0.024, -0.063 - 0.029 * k, 0.009, 0.054, 0.025, 0.072, material, -0.12)
    body.beam([0.038, -0.105, 0.056], [0.163, -0.274, 0.421], 0.129, 0x36445a)
    body.box(0.071, -0.138, 0.124, 0.148, 0.153, 0.078, black, 0.42, -0.3)
    if (!blade) {
      const z = pistol ? -0.02 : -fore + 0.09
      const x = pistol ? -0.063 : -0.045
      offhand.box(x, -0.046, z, 0.112, 0.127, 0.153, glove)
      offhand.box(-0.075, -0.02, z + 0.057, 0.062, 0.096, 0.053, material, -0.4)
      for (let k = 0; k < 4; k++)
        offhand.box(-0.031, -0.081, z + 0.035 - k * 0.025, 0.115, 0.048, 0.021, material)
      offhand.beam([x - 0.022, -0.061, z], [-0.229, -0.222, z + 0.18], 0.114, material)
      offhand.beam([-0.213, -0.208, z + 0.16], [-0.449, -0.333, 0.227], 0.168, 0x3e5260)
      offhand.box(-0.193, -0.181, z + 0.139, 0.155, 0.15, 0.078, rubber, 0.69, -0.64)
      offhand.box(-0.223, -0.203, z + 0.173, 0.172, 0.167, 0.035, 0xe18543, 0.62, -0.64)
      offhand.box(-0.281, -0.177, z + 0.168, 0.078, 0.051, 0.088, black, 0.61, -0.74)
      watch.box(-0.282, -0.154, z + 0.183, 0.06, 0.008, 0.067, 0x65e6dc, 0.6, -0.74)
    }
  }
  if (support) {
    offhand.mesh(support, modelMat, false)
    watch.mesh(support, unlit, false)
  }
  body.mesh(root, modelMat)
  if (paint.size) paint.mesh(root, unlit, false)
  const magazine = mag.mesh(root, modelMat)
  const flash = group(root, 0, 0.044, -length - 0.015)
  if (!blade) {
    const fire = new Blocks()
    fire.box(0, 0, -0.115, 0.044, 0.055, 0.22, 0xfff4bd)
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      fire.beam(
        [0, 0, 0],
        [Math.sin(a) * 0.095, Math.cos(a) * 0.095, -0.123 - (k % 2) * 0.08],
        0.023,
        k % 2 ? 0xff9141 : 0xffda76,
      )
    }
    fire.mesh(flash, unlit, false)
    if (arms) flare(flash)
  }
  flash.visible = false
  return { root, flash, magazine, blade, slide, support, gripToMag: pistol ? 0.065 : fore - 0.25 }
}

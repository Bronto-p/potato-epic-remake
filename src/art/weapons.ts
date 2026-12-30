import { fineParts, flare } from './details'
import * as T from 'three'
import { Blocks, group, modelMat, unlit } from './blocks'
import { guns, patterns, hasTube, isIron } from '../core/gear'
import { species } from './agent'
const metal = 0x33373c,
  black = 0x181a1d,
  rubber = 0x212326,
  edge = 0x5d6266,
  bolt = 0xa9adab
export function makeWeapon(
  parent: T.Object3D,
  index: number,
  finish = 0,
  optics = 1,
  arms = false,
  skin = 0,
) {
  const root = group(parent)
  const body = new Blocks(),
    paint = new Blocks(),
    mag = new Blocks()
  const cfg = guns[index],
    color = patterns[finish]?.tint || cfg.tint
  const pistol = cfg.type === '手枪',
    blade = cfg.type === '近战'
  // [muzzle, front of the handguard]. The sight line and grip never move.
  const [length, fore] = [
    [0.665, 0.45],
    [0.225, 0.15],
    [0, 0],
    [0.45, 0.31],
    [0.78, 0.47],
    [0.98, 0.42],
    [0.7, 0.43],
    [0.36, 0.16],
    [0.8, 0.5],
    [0.84, 0.55],
    [0.265, 0.15],
    [0.37, 0.27],
    [0.53, 0.36],
  ][index]
  const gripColor = finish ? color : rubber
  const wire = 0xd9cdb0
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
    const wood = finish ? color : 0x7d4c2a,
      woodDark = finish ? color : 0x5e3820
    const both = (f: (side: number) => void) => [-1, 1].forEach(f)
    const grip = (tone: number, tall = 0.154) => {
      body.box(0, -0.097, 0.015, 0.063, tall, 0.075, tone, -0.23)
      for (let k = 0; k < 4; k++)
        body.box(0, -0.06 - k * 0.026, 0.006 + k * 0.006, 0.068, 0.008, 0.08, black, -0.23)
      body.box(0, -0.097 - tall / 2 + 0.012, 0.032, 0.067, 0.03, 0.084, black, -0.23)
      body
        .box(0, -0.086, -0.058, 0.025, 0.01, 0.105, black)
        .box(0, -0.057, -0.105, 0.026, 0.066, 0.013, black)
      body.box(0, -0.051, -0.044, 0.018, 0.036, 0.008, edge, -0.28)
    }
    const rail = (z0: number, z1: number) => {
      body.box(0, 0.11, (z0 + z1) / 2, 0.066, 0.019, z0 - z1, black)
      for (let z = z0 - 0.012; z > z1; z -= 0.02) body.box(0, 0.119, z, 0.071, 0.012, 0.012, edge)
    }
    const barrel = (w: number, tip: 'brake' | 'ring' | 'plain' | 'long') => {
      body.box(0, 0.043, -(fore + length) / 2, w, w, length - fore, metal)
      if (tip === 'brake') {
        body.box(0, 0.043, -length + 0.046, 0.06, 0.06, 0.1, black)
        for (let i = 0; i < 3; i++) body.box(0, 0.043, -length + 0.012 + i * 0.027, 0.064, 0.064, 0.009, edge)
      } else if (tip === 'ring') body.box(0, 0.043, -length + 0.02, w + 0.018, w + 0.018, 0.034, black)
      else if (tip === 'long') {
        body.box(0, 0.043, -length + 0.06, 0.054, 0.05, 0.12, black)
        both((d) => body.box(d * 0.028, 0.043, -length + 0.06, 0.01, 0.022, 0.07, 0x070b13))
      }
      body.box(0, 0.043, -length - 0.004, w * 0.62, w * 0.62, 0.006, 0x070b13)
    }
    // Curved magazines are short blocks that step round an arc.
    const magazine = (
      z: number,
      w: number,
      d: number,
      tall: number,
      bend: number,
      tone: number,
      base = tone,
    ) => {
      const n = 4
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n
        mag.box(0, -0.03 - tall * t, z - bend * t * t, w, tall / n + 0.022, d, tone, bend * t * 1.6)
        both((q) =>
          mag.box(
            q * (w / 2 + 0.001),
            -0.03 - tall * t,
            z - bend * t * t,
            0.005,
            tall / n + 0.004,
            d * 0.3,
            0x4b4f53,
            bend * t * 1.6,
          ),
        )
      }
      mag.box(0, -0.036 - tall, z - bend, w + 0.008, 0.024, d + 0.01, base, bend * 1.6)
    }
    const receiver = (tone: number, camo = true) => {
      body.box(0, 0.025, -0.07, 0.092, 0.126, 0.278, metal)
      body.camo(camo).box(0, 0.068, -0.079, 0.1, 0.07, 0.285, tone).camo(false)
      body.box(0, 0.06, 0.07, 0.092, 0.07, 0.025, edge)
      both((d) => {
        body
          .box(d * 0.05, 0.02, -0.07, 0.009, 0.045, 0.142, rubber)
          .box(d * 0.054, 0.028, -0.07, 0.004, 0.023, 0.085, edge)
        for (const z of [-0.184, 0.026]) body.box(d * 0.05, 0.004, z, 0.009, 0.012, 0.012, bolt)
        for (let j = 0; j < 3; j++)
          body.box(d * 0.052, 0.073, -0.15 - j * 0.015, 0.006, 0.026, 0.008, wire, 0, 0, 0.29)
      })
    }
    const handguard = (tone: number, camo = true) => {
      const z = -(fore + 0.201) / 2,
        l = fore - 0.2
      body.camo(camo).box(0, 0.039, z, 0.088, 0.105, l, tone).camo(false)
      for (let k = 0; k < Math.round((l - 0.02) / 0.036); k++)
        both((d) => {
          body.box(d * 0.042, 0.058, -0.226 - k * 0.036, 0.008, 0.026, 0.02, black)
          body.box(d * 0.042, 0.014, -0.226 - k * 0.036, 0.008, 0.012, 0.022, rubber)
        })
      body.box(0, -0.016, z, 0.07, 0.03, l, black).box(0, 0.043, -fore, 0.075, 0.077, 0.03, black)
    }
    const stock = (kind: 'field' | 'wire' | 'wood' | 'sniper') => {
      if (kind === 'wire') {
        both((d) => body.box(d * 0.032, 0.05, 0.19, 0.012, 0.016, 0.23, edge))
        body.box(0, 0.02, 0.3, 0.08, 0.13, 0.022, black).box(0, 0.05, 0.09, 0.075, 0.05, 0.03, metal)
      } else if (kind === 'wood' || kind === 'sniper') {
        const long = kind === 'sniper'
        body
          .box(0, 0.035, 0.12, 0.066, 0.09, 0.13, wood, 0.08)
          .box(0, 0.012, 0.24, 0.074, 0.13, 0.17, wood, 0.12)
        body.box(
          0,
          -0.012,
          long ? 0.36 : 0.325,
          0.074,
          0.165,
          long ? 0.12 : 0.03,
          long ? wood : woodDark,
          0.12,
        )
        body.box(0, -0.018, long ? 0.43 : 0.35, 0.078, 0.18, 0.022, rubber, 0.12)
        if (long) body.box(0, 0.094, 0.26, 0.062, 0.03, 0.16, woodDark)
      } else {
        body.box(0, 0.041, 0.145, 0.055, 0.055, 0.205, black)
        body.camo(true).box(0, 0.05, 0.225, 0.086, 0.08, 0.165, color).camo(false)
        body
          .box(0, 0.088, 0.224, 0.09, 0.022, 0.163, rubber)
          .box(0, 0.0, 0.262, 0.075, 0.08, 0.1, metal, 0.32)
        body.box(0, 0.008, 0.313, 0.084, 0.17, 0.03, rubber)
        for (let i = 0; i < 6; i++) body.box(0, -0.058 + 0.025 * i, 0.33, 0.08, 0.009, 0.007, edge)
      }
    }
    const foregrip = (z: number) => body.box(0, -0.066, z, 0.036, 0.1, 0.044, black, -0.14)
    if (pistol) {
      const revolver = index === 7
      grip(revolver ? wood : rubber, revolver ? 0.17 : 0.18)
      body.box(0, -0.006, 0.006, 0.058, 0.06, 0.12, revolver ? metal : rubber)
      if (revolver) {
        body
          .box(0, 0.045, 0.0, 0.05, 0.11, 0.12, metal)
          .box(0, 0.052, -0.085, 0.052, 0.018, 0.14, metal)
          .box(0, 0.1, -0.09, 0.03, 0.02, 0.17, metal)
        body.box(0, 0.043, -0.075, 0.094, 0.066, 0.09, edge).box(0, 0.043, -0.075, 0.07, 0.092, 0.09, edge)
        for (const [x, y] of [
          [0.036, 0.0],
          [-0.036, 0],
          [0.02, 0.034],
          [-0.02, 0.034],
          [0.02, -0.034],
          [-0.02, -0.034],
        ])
          body.box(x, 0.043 + y, -0.075, 0.016, 0.016, 0.094, black)
        body
          .box(0, 0.05, -0.24, 0.044, 0.05, 0.24, metal)
          .box(0, 0.012, -0.22, 0.034, 0.03, 0.2, black)
          .box(0, 0.089, -0.24, 0.022, 0.03, 0.23, metal)
        for (let k = 0; k < 6; k++) body.box(0, 0.102, -0.15 - k * 0.034, 0.024, 0.008, 0.016, black)
        body
          .box(0, 0.105, 0.062, 0.02, 0.05, 0.022, edge, 0.5)
          .box(0, 0.05, -length, 0.03, 0.03, 0.006, 0x070b13)
        mag.box(0, 0.043, -0.03, 0.06, 0.06, 0.006, bolt)
      } else {
        const heavy = index === 10
        body
          .camo(finish > 0)
          .box(0, 0.074, -0.07, 0.07, 0.066, 0.31, heavy ? color : finish ? color : metal)
          .camo(false)
        body.box(0, 0.025, -0.06, 0.064, 0.04, 0.27, rubber).box(0, 0.045, -0.215, 0.036, 0.036, 0.02, edge)
        for (let i = 0; i < 6; i++)
          both((d) => body.box(d * 0.036, 0.074, 0.07 - i * 0.012, 0.004, 0.05, 0.006, black))
        for (let i = 0; i < 4; i++)
          both((d) => body.box(d * 0.036, 0.074, -0.17 - i * 0.012, 0.004, 0.05, 0.006, black))
        body
          .box(0.036, 0.088, -0.06, 0.004, 0.022, 0.07, bolt)
          .box(0, 0.006, -0.15, 0.036, 0.016, 0.09, black)
        body.box(0, 0.082, 0.09, 0.03, 0.03, 0.02, black)
        mag.box(0, -0.195, 0.035, 0.056, heavy ? 0.15 : 0.04, 0.066, heavy ? metal : black, -0.225)
        if (heavy) {
          body.box(0, 0.045, -0.25, 0.062, 0.066, 0.05, black)
          both((d) => body.box(d * 0.03, 0.03, 0.17, 0.01, 0.014, 0.19, edge))
          body.box(0, -0.0, 0.265, 0.07, 0.1, 0.02, black)
        }
      }
      rail(0.055, revolver ? 0.03 : -0.09)
    } else if (index === 4) {
      // Pump gun: tube magazine under the barrel and a ribbed wooden slide.
      receiver(metal, false)
      grip(wood)
      stock('wood')
      body
        .box(0, 0.056, -0.49, 0.05, 0.05, 0.58, metal)
        .box(0, 0.0, -0.45, 0.044, 0.044, 0.5, edge)
        .box(0, 0.027, -0.69, 0.06, 0.1, 0.026, black)
      body.box(0, 0.056, -length, 0.032, 0.032, 0.006, 0x070b13)
      mag.box(0, 0.0, -0.37, 0.084, 0.078, 0.2, wood)
      for (let k = 0; k < 7; k++) mag.box(0, 0.0, -0.29 - k * 0.027, 0.09, 0.084, 0.01, woodDark)
      rail(0.05, -0.19)
      for (let k = 0; k < 4; k++)
        body
          .box(-0.056, 0.045, 0.01 - k * 0.034, 0.02, 0.055, 0.02, 0xa8322a)
          .box(-0.056, 0.012, 0.01 - k * 0.034, 0.022, 0.014, 0.022, 0xc49a46)
    } else if (index === 5) {
      // Bolt action: one long furniture line and a free-floating barrel.
      body
        .camo(true)
        .box(0, 0.0, -0.17, 0.076, 0.07, 0.5, color)
        .box(0, -0.0, 0.16, 0.07, 0.1, 0.22, color)
        .box(0, -0.028, 0.32, 0.074, 0.16, 0.14, color, 0.06)
        .camo(false)
      grip(rubber)
      body
        .box(0, 0.056, -0.06, 0.066, 0.062, 0.34, metal)
        .box(0, 0.075, 0.3, 0.064, 0.04, 0.15, rubber)
        .box(0, -0.03, 0.405, 0.08, 0.18, 0.03, rubber)
      body
        .beam([0.03, 0.055, 0.06], [0.1, 0.02, 0.09], 0.017, bolt)
        .box(0.108, 0.014, 0.094, 0.03, 0.03, 0.03, black)
      magazine(-0.12, 0.056, 0.09, 0.075, 0.0, black)
      barrel(0.036, 'long')
      for (let k = 0; k < 5; k++) body.box(0, 0.043, -0.46 - k * 0.05, 0.042, 0.042, 0.014, black)
      both((d) => body.beam([d * 0.02, -0.03, -0.38], [d * 0.034, -0.045, -0.19], 0.014, edge))
      rail(0.08, -0.22)
    } else if (index === 6) {
      // Heavy rifle: dark steel, oiled wood, gas tube and a deep curved magazine.
      receiver(metal, false)
      grip(wood)
      stock('wood')
      body.box(0, 0.03, -0.315, 0.086, 0.07, 0.23, wood).box(0, 0.09, -0.315, 0.054, 0.044, 0.22, woodDark)
      for (let k = 0; k < 3; k++)
        both((d) => body.box(d * 0.043, 0.032, -0.26 - k * 0.05, 0.006, 0.014, 0.032, woodDark))
      body
        .box(0, 0.09, -0.47, 0.03, 0.03, 0.1, metal)
        .box(0, 0.066, -0.52, 0.04, 0.076, 0.03, black)
        .box(0, 0.12, -0.6, 0.012, 0.06, 0.014, black)
      magazine(-0.15, 0.062, 0.086, 0.215, 0.085, finish ? color : 0x3a3d40)
      barrel(0.036, 'brake')
      rail(0.06, -0.19)
    } else if (index === 8) {
      // Light machine gun: feed cover, belt box, carry handle and folded bipod.
      receiver(color)
      grip(rubber)
      stock('field')
      handguard(color)
      body
        .box(0, 0.1, -0.08, 0.108, 0.03, 0.23, black)
        .box(-0.075, 0.12, -0.27, 0.02, 0.09, 0.02, black)
        .box(-0.075, 0.166, -0.33, 0.026, 0.026, 0.16, rubber)
      mag
        .box(-0.03, -0.125, -0.14, 0.15, 0.19, 0.17, 0x4f5736)
        .box(-0.03, -0.03, -0.14, 0.156, 0.02, 0.176, black)
        .box(-0.03, -0.12, -0.05, 0.1, 0.09, 0.008, 0x7d8557)
      for (let k = 0; k < 6; k++)
        mag.box(-0.075 + k * 0.012, 0.0 + k * 0.012, -0.14, 0.01, 0.016, 0.07, 0xc9a24e)
      both((d) =>
        body
          .beam([d * 0.024, -0.02, -0.52], [d * 0.05, -0.05, -0.27], 0.02, edge)
          .box(d * 0.052, -0.052, -0.265, 0.026, 0.026, 0.05, black),
      )
      barrel(0.048, 'brake')
      for (let k = 0; k < 6; k++) body.box(0, 0.043, -0.55 - k * 0.026, 0.056, 0.056, 0.01, black)
      rail(0.06, -0.19)
    } else if (index === 12) {
      // Bullpup: the action and magazine sit behind the hand.
      body
        .camo(true)
        .box(0, 0.04, 0.12, 0.088, 0.12, 0.34, color)
        .box(0, 0.056, -0.15, 0.086, 0.09, 0.24, color)
        .camo(false)
      body
        .box(0, 0.0, -0.17, 0.07, 0.034, 0.24, black)
        .box(0, 0.01, 0.302, 0.092, 0.17, 0.03, rubber)
        .box(0, -0.025, 0.05, 0.07, 0.05, 0.13, metal)
      grip(rubber)
      body.box(0, -0.135, -0.075, 0.03, 0.014, 0.16, black).box(0, -0.075, -0.155, 0.03, 0.11, 0.02, black)
      magazine(0.16, 0.058, 0.08, 0.17, 0.03, 0x3a3d40, black)
      both((d) => {
        body.box(d * 0.045, 0.05, 0.17, 0.006, 0.04, 0.1, black)
        for (let k = 0; k < 4; k++) body.box(d * 0.044, 0.056, -0.1 - k * 0.042, 0.006, 0.022, 0.024, black)
      })
      barrel(0.036, 'brake')
      body.box(0, 0.043, -0.32, 0.036, 0.036, 0.12, metal)
      rail(0.08, -0.25)
    } else if (index === 11) {
      // Compact SMG: magazine through the grip and a wire stock.
      body.camo(true).box(0, 0.056, -0.09, 0.082, 0.1, 0.33, color).camo(false)
      body.box(0, 0.0, -0.09, 0.07, 0.03, 0.3, black)
      grip(rubber, 0.13)
      mag
        .box(0, -0.2, 0.04, 0.046, 0.14, 0.06, 0x3a3d40, -0.225)
        .box(0, -0.268, 0.056, 0.054, 0.018, 0.068, black, -0.225)
      stock('wire')
      foregrip(-0.2)
      barrel(0.04, 'ring')
      both((d) => {
        for (let k = 0; k < 4; k++) body.box(d * 0.041, 0.07, -0.13 - k * 0.032, 0.006, 0.026, 0.018, black)
      })
      rail(0.06, -0.23)
    } else {
      const smgLine = index === 3,
        marksman = index === 9
      receiver(color)
      grip(gripColor)
      handguard(color)
      if (smgLine) {
        magazine(-0.145, 0.042, 0.056, 0.23, 0.02, 0x3a3d40, black)
        stock('wire')
        body.box(0, 0.043, -0.4, 0.056, 0.056, 0.1, black)
      } else if (marksman) {
        magazine(-0.15, 0.062, 0.1, 0.12, 0.02, metal, black)
        stock('sniper')
        both((d) => body.beam([d * 0.02, -0.03, -0.52], [d * 0.034, -0.045, -0.33], 0.014, edge))
      } else {
        magazine(-0.15, 0.06, 0.082, 0.17, 0.045, 0x3a3d40, color)
        stock('field')
      }
      if (!marksman) foregrip(-fore + 0.075)
      barrel(marksman ? 0.036 : 0.04, marksman ? 'long' : 'brake')
      rail(0.06, marksman ? -0.54 : -fore + 0.01)
    }
    // Mechanically distinct iron, open reflex and telescopic sights.
    if (isIron(cfg, optics)) {
      for (const s of [-1, 1]) {
        body.box(s * 0.026, 0.142, 0.026, 0.015, 0.05, 0.018, black)
        paint.box(s * 0.026, 0.154, 0.036, 0.009, 0.01, 0.003, 0xffd888)
      }
      const post = pistol ? 0.2 : fore
      body.box(0, 0.122, -post, 0.014, 0.096, 0.013, black)
      paint.box(0, 0.17, -post + 0.008, 0.012, 0.012, 0.004, 0x72ffdb)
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
    const glove = 0xb99b69,
      material = 0x8f7549,
      sleeve = species[skin].main,
      cuff = 0xd2691f
    body.box(0.026, -0.09, 0.04, 0.114, 0.12, 0.114, glove, -0.18)
    for (let k = 0; k < 3; k++)
      body.box(-0.024, -0.063 - 0.029 * k, 0.009, 0.054, 0.025, 0.072, material, -0.12)
    body.beam([0.038, -0.105, 0.056], [0.163, -0.274, 0.421], 0.129, sleeve)
    body.box(0.071, -0.138, 0.124, 0.148, 0.153, 0.05, cuff, 0.42, -0.3)
    if (!blade) {
      const z = pistol ? -0.02 : -fore + 0.09
      const x = pistol ? -0.063 : -0.045
      offhand.box(x, -0.046, z, 0.112, 0.127, 0.153, glove)
      offhand.box(-0.075, -0.02, z + 0.057, 0.062, 0.096, 0.053, material, -0.4)
      for (let k = 0; k < 4; k++)
        offhand.box(-0.031, -0.081, z + 0.035 - k * 0.025, 0.115, 0.048, 0.021, material)
      offhand.beam([x - 0.022, -0.061, z], [-0.229, -0.222, z + 0.18], 0.114, sleeve)
      offhand.beam([-0.213, -0.208, z + 0.16], [-0.449, -0.333, 0.227], 0.168, sleeve)
      offhand.box(-0.193, -0.181, z + 0.139, 0.155, 0.15, 0.078, rubber, 0.69, -0.64)
      offhand.box(-0.223, -0.203, z + 0.173, 0.172, 0.167, 0.035, cuff, 0.62, -0.64)
      offhand.box(-0.281, -0.177, z + 0.168, 0.078, 0.051, 0.088, black, 0.61, -0.74)
      watch.box(-0.282, -0.154, z + 0.183, 0.06, 0.008, 0.067, 0x9fe0a8, 0.6, -0.74)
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
  return {
    root,
    flash,
    magazine,
    blade,
    slide,
    support,
    gripToMag: pistol ? 0.065 : index === 12 ? fore + 0.07 : index === 11 ? fore - 0.05 : fore - 0.25,
  }
}

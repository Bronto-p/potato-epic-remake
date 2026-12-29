import * as T from 'three'
import { Blocks, modelMat, group, unlit, share } from './blocks'
import { hasTube, isIron, type Gun } from '../core/gear'

const lensMaterial = share(
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
        void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coord;
        void main(){
          vec2 p=coord-.5;
          float border=pow(max(abs(p.x),abs(p.y))*2.,3.);
          float stripe=smoothstep(.12,.85,coord.y-coord.x*.67);
          float glint=1.-smoothstep(.008,.021,abs(coord.y-coord.x*.43-.698));
          vec3 rgb=mix(vec3(.021,.18,.22),vec3(.41,.93,.8),stripe);
          gl_FragColor=vec4(rgb,.031+.13*border+.17*stripe+.22*glint);
          #include <colorspace_fragment>
        }`,
  }),
)
function glass(root: T.Group, wide: boolean) {
  const visor = new T.Mesh(new T.PlaneGeometry(wide ? 0.122 : 0.095, 0.076), lensMaterial)
  visor.position.set(0, 0.198, -0.087)
  root.add(visor)
}

// The close-up model is never allocated for distant players.
export function fineParts(
  root: T.Group,
  shell: Blocks,
  light: Blocks,
  gun: Gun,
  optic: number,
  tint: number,
) {
  const graphite = 0x1a2837,
    steel = 0x758795,
    pale = 0xc6d1d0,
    charcoal = 0x0b1822
  const pistol = gun.type === '手枪'
  const slide = group(root)
  const carriage = new Blocks()
  carriage.box(-0.061, 0.036, -0.068, 0.013, 0.031, 0.092, graphite)
  carriage.box(-0.068, 0.034, -0.036, 0.014, 0.03, 0.036, steel)
  carriage.box(-0.077, 0.044, -0.038, 0.029, 0.022, 0.025, graphite)
  for (let k = 0; k < 3; k++) carriage.box(-0.091, 0.046, -0.047 + k * 0.009, 0.004, 0.021, 0.004, steel)
  carriage.box(0, 0.085, 0.086, 0.098, 0.02, 0.019, graphite)
  carriage.box(0.024, 0.088, 0.096, 0.015, 0.011, 0.006, tint)
  carriage.mesh(slide, modelMat, false)
  for (let k = 0; k < 7; k++) {
    const x = -0.039 + k * 0.013
    shell.box(x, 0.054, 0.083, 0.005, 0.021, 0.005, graphite)
  }
  for (const s of [-1, 1]) {
    shell.box(0.053 * s, 0.094, -0.073, 0.006, 0.011, 0.269, graphite)
    shell.box(0.05 * s, 0.076, 0.067, 0.017, 0.042, 0.041, tint)
    shell.box(0.052 * s, 0.062, 0.089, 0.015, 0.015, 0.005, pale)
    shell.box(0.052 * s, 0.062, 0.092, 0.009, 0.004, 0.002, charcoal)
    shell.box(0.054 * s, 0.043, -0.132, 0.008, 0.012, 0.063, graphite)
    shell.box(0.055 * s, 0.038, 0.036, 0.013, 0.031, 0.038, steel)
    shell.box(0.062 * s, 0.038, 0.036, 0.006, 0.019, 0.022, graphite)
    shell.box(0.066 * s, 0.038, 0.036, 0.002, 0.007, 0.013, steel, 0, 0, 0.6)
    for (let k = 0; k < 5; k++) {
      shell.box(0.052 * s, 0.087, -0.095 + 0.023 * k, 0.005, 0.004, 0.012, k === 0 ? pale : steel)
    }
  }
  if (!pistol) {
    shell.box(0, 0.105, 0.15, 0.067, 0.013, 0.126, graphite)
    shell.box(0, 0.101, 0.193, 0.073, 0.014, 0.054, steel)
    for (let k = 0; k < 7; k++)
      shell.box(0, 0.106, 0.124 + k * 0.017, 0.076, 0.012, 0.007, k === 6 ? tint : charcoal)
    shell.box(0, 0.099, 0.294, 0.078, 0.008, 0.015, tint)
    for (let k = 0; k < 4; k++)
      shell.box(-0.05, 0.066, 0.191 + 0.014 * k, 0.005, 0.031, 0.008, 0x697784, 0.25)
  }
  if (hasTube(gun, optic)) {
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8
      shell.box(0.062 * Math.cos(a), 0.201 + 0.062 * Math.sin(a), 0.068, 0.008, 0.017, 0.064, steel, 0, 0, a)
    }
    for (let i = 0; i < 4; i++)
      light.box(-0.023 + i * 0.009, 0.231 - i * 0.005, 0.129, 0.008, 0.011, 0.002, 0x77bfcb)
    shell.box(-0.065, 0.201, -0.085, 0.054, 0.06, 0.064, graphite)
    for (let i = 0; i < 6; i++) shell.box(-0.078 + i * 0.006, 0.201, -0.085, 0.003, 0.063, 0.068, steel)
  } else if (!isIron(gun, optic)) {
    const half = optic === 2 ? 0.065 : 0.053
    glass(root, optic === 2)
    shell.box(0, 0.252, -0.091, 0.082, 0.007, 0.034, graphite)
    shell.box(0, 0.244, -0.061, 0.057, 0.006, 0.009, 0x778291)
    shell.box(0, 0.153, -0.025, 0.065, 0.011, 0.021, 0x112534)
    shell.box(0, 0.13, -0.015, 0.112, 0.022, 0.014, graphite)
    for (let k = 0; k < 5; k++) shell.box(-0.017 + k * 0.008, 0.13, -0.007, 0.004, 0.011, 0.004, steel)
    for (const s of [-1, 1]) {
      shell.box(half * s, 0.198, -0.059, 0.007, 0.072, 0.005, graphite)
      shell.box(half * s, 0.229, -0.055, 0.01, 0.008, 0.003, steel)
      shell.box(s * 0.051, 0.136, -0.004, 0.013, 0.014, 0.012, steel)
      shell.box(s * 0.051, 0.136, 0.002, 0.008, 0.004, 0.003, charcoal)
      light.box(s * 0.043, 0.167, -0.058, 0.004, 0.009, 0.002, 0xffca78)
    }
    for (let i = 0; i < 4; i++)
      shell.box(-half - 0.014, 0.154, -0.116 + 0.017 * i, 0.028, 0.029, 0.012, graphite)
  } else {
    for (const s of [-1, 1]) shell.box(s * 0.026, 0.143, 0.038, 0.017, 0.01, 0.003, steel)
  }
  return slide
}

let flashMaterial: T.SpriteMaterial | undefined
function createFlash() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  gradient.addColorStop(0, '#fff4bfda')
  gradient.addColorStop(0.27, '#ffc574ae')
  gradient.addColorStop(0.6, '#ff7a283d')
  gradient.addColorStop(1, '#f84e0b00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 96, 96)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return share(
    new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
  )
}
export function flare(parent: T.Group) {
  flashMaterial ??= createFlash()
  const glow = new T.Sprite(flashMaterial)
  glow.position.z = -0.107
  glow.scale.set(0.445, 0.445, 0.445)
  parent.add(glow)
}
export function rangeDetail(body: Blocks, lit: Blocks, x: number, z: number) {
  // A replaceable soft backstop with a separate frame and lane light.
  for (const side of [-1, 1]) {
    body.box(x + side * 1.827, 0.37, z + 0.329, 0.067, 0.52, 0.022, 0x384956)
    for (const y of [0.21, 0.51]) body.box(x + side * 1.827, y, z + 0.344, 0.031, 0.031, 0.018, 0xc1cecf)
    body.box(x + side * 1.03, 0.413, z + 0.32, 0.69, 0.074, 0.031, 0x516772)
    for (let i = 0; i < 8; i++)
      body.box(x + side * (0.73 + i * 0.086), 0.415, z + 0.338, 0.02, 0.051, 0.012, 0x293e52)
    body.box(x + side * 0.447, 0.494, z + 0.345, 0.035, 0.32, 0.026, 0x11384b)
    lit.box(x + side * 0.443, 0.48, z + 0.359, 0.025, 0.21, 0.008, 0x82f6cd)
  }
  body.box(x, 0.606, z + 0.326, 3.92, 0.014, 0.013, 0x293b45)
  body.box(x, 0.194, z + 0.34, 3.932, 0.029, 0.017, 0x34454c)
}

export function makeCasing() {
  const shell = new Blocks()
  shell.box(0, 0, 0, 0.014, 0.014, 0.045, 0xc98628)
  shell.box(0, 0, 0.021, 0.017, 0.017, 0.004, 0xffdb82)
  shell.box(0, 0, -0.022, 0.012, 0.012, 0.009, 0xd6a350)
  shell.box(0, 0, -0.027, 0.009, 0.009, 0.002, 0x644522)
  return new T.InstancedMesh(shell.geometry(), unlit, 14)
}

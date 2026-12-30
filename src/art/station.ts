import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Voxels, light } from './voxel'
import type { Weather } from './sky'

const underground: Weather = {
  sun: new T.Vector3(-0.42, 0.55, 0.85).normalize(),
  sunColor: 0xfff1de,
  sunPower: 3.5,
  zenith: 0,
  horizon: 0,
  ambient: 0x9fc9d2,
  ambientPower: 0.5,
  bounce: 0x6b7f7c,
  bouncePower: 0.42,
  haze: 0x16343a,
  glow: 0x35524e,
  density: 0.022,
  clouds: 0,
  night: true,
  exposure: 1.08,
}

// Rain has come down the stairs. Puddles mirror the lights, dry stone barely does.
function wetFloor(parent: T.Group) {
  const floor = new Reflector(new T.PlaneGeometry(9, 34), {
    textureWidth: 640,
    textureHeight: 512,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 seen; varying vec3 at;
        void main(){seen=textureMatrix*vec4(position,1.);at=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse; varying vec4 seen; varying vec3 at;
        float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
        void main(){
          vec2 q=at.xz;
          float pool=smoothstep(.46,.62,noise(q*.75+3.)*.65+noise(q*2.3)*.35);
          vec2 seam=abs(fract(q)-.5); float joint=smoothstep(.485,.497,max(seam.x,seam.y));
          float rough=mix(.016,.0025,pool);
          vec2 p=seen.xy/seen.w+(vec2(noise(q*21.),noise(q*21.+9.))-.5)*mix(.012,.004,pool);
          vec3 c=vec3(0.);
          for(int i=-3;i<=3;i++)c+=texture2D(tDiffuse,p+vec2(float(i)*rough*.3,float(i)*rough)).rgb;
          c/=7.;
          vec3 eye=normalize(cameraPosition-at);
          float f=.09+.91*pow(1.-max(0.,eye.y),4.);
          float k=clamp(f*mix(.5,1.25,pool)*(1.-joint*.6),0.,.86);
          gl_FragColor=vec4(c*mix(vec3(.82,.95,.97),vec3(1.),pool),k);
        }`,
    },
  })
  floor.rotation.x = -Math.PI / 2
  floor.position.set(-1.5, 0.004, -11)
  floor.renderOrder = 2
  const m = floor.material as T.ShaderMaterial
  m.transparent = true
  m.depthWrite = false
  parent.add(floor)
  return floor
}

function train(v: Voxels) {
  const front = -3
  for (let car = 0; car < 2; car++) {
    const z1 = front - car * 13,
      z0 = z1 - 12.5
    v.fill(3.5, -0.5, z0, 6.5, 0, z1, 'steel')
    v.fill(3.5, 0, z0, 6.5, 3, z1, 'creamtile')
    v.fill(4, 3, z0, 6, 3.5, z1, 'iron')
    v.trim(3.49, 0.62, (z0 + z1) / 2, 0.06, 0.5, 12.5, 'orange')
    v.trim(3.49, 0.27, (z0 + z1) / 2, 0.05, 0.14, 12.5, 'steel')
    for (let k = 0; k < 6; k++) {
      const z = z1 - 1.3 - k * 2
      if (k % 3 === 1) {
        v.trim(3.48, 1.36, z, 0.05, 2.5, 1.5, 'iron').trim(3.46, 1.36, z, 0.06, 2.5, 0.05, 'steel')
        for (const s of [-0.36, 0.36]) v.trim(3.45, 1.78, z + s, 0.05, 1.1, 0.5, 'lit', true)
      } else v.trim(3.47, 1.85, z, 0.06, 1, 1.5, 'lit', true)
      v.lamp(3.1, 1.8, z, 0xffbc70, 0.85, 4)
    }
  }
  // Nose: windscreen, destination roll, lamps and a coupler.
  v.trim(5, 2.05, front + 0.02, 2.5, 1.15, 0.08, 'pane', true)
  v.trim(5, 2.05, front + 0.05, 0.1, 1.2, 0.08, 'steel')
  v.trim(5, 2.82, front + 0.03, 1.5, 0.3, 0.08, 'arrow', true)
  v.trim(5, 0.72, front + 0.03, 3.04, 0.52, 0.08, 'orange')
  v.trim(5, 0.13, front + 0.1, 2.6, 0.5, 0.3, 'steel').trim(5, -0.2, front + 0.3, 0.5, 0.3, 0.7, 'iron')
  for (const s of [-1, 1]) {
    v.trim(5 + s * 1.1, 1.13, front + 0.06, 0.42, 0.24, 0.1, 'glow')
    v.lamp(5 + s * 1.1, 1.1, front + 0.7, 0xfff1cf, 1.3, 5)
  }
}

export function station(root: T.Group) {
  const w = underground
  light.sunDir.value.copy(w.sun)
  const v = new Voxels(-7, -1.5, -30, 15, 7.5, 37)
  const deep = -29
  // Platform, pit and shell.
  v.fill(-6, -1.5, deep, 3, 0, 7, 'platform').fill(3, -1.5, deep, 8, -1, 7, 'gravel')
  v.fill(2, -0.5, deep, 2.5, 0, 7, 'yellowsheet').fill(2.5, -0.5, deep, 3, 0, 7, 'marble')
  v.fill(-6.5, 0, deep, -6, 4.5, 7, 'tealtile').fill(-6.5, 0, deep, -6, 0.5, 7, 'steel')
  v.fill(-6.5, 3, deep, -6, 3.5, 7, 'creamtile').fill(-6.5, 1, deep, -6, 1.5, 7, 'creamtile')
  v.fill(7, -1.5, deep, 7.5, 5, 7, 'darkbrick')
  v.fill(-6.5, 4.5, deep, 7.5, 5, 7, 'slate')
  for (let z = -27; z < 7; z += 4) {
    v.fill(-6, 4, z, 7, 4.5, z + 0.5, 'steel')
    v.fill(-6, 0, z, -5.5, 4, z + 0.5, 'steel')
  }
  // Light rows, cool over the platform and warmer over the rails.
  for (let z = -26; z < 5; z += 4) {
    for (const x of [-3, 1]) {
      v.trim(x, 4.2, z + 1, 0.34, 0.12, 2.5, 'steel').trim(x, 4.12, z + 1, 0.22, 0.07, 2.4, 'glow')
      v.lamp(x, 3.9, z + 1, 0xcdf5ee, 2.3, 7)
    }
  }
  // Columns carry the station colour and number plates.
  for (let z = -23; z <= -3; z += 4) {
    for (const x of [-4.5, 1]) {
      if (x > 0 && z > -8) continue
      v.fill(x, 0, z, x + 0.5, 4.5, z + 0.5, 'creamtile')
      v.trim(x + 0.25, 0.2, z + 0.25, 0.66, 0.4, 0.66, 'steel').trim(
        x + 0.25,
        2.6,
        z + 0.25,
        0.56,
        0.5,
        0.56,
        'orange',
      )
      v.trim(x + 0.25, 4.1, z + 0.25, 0.8, 0.24, 0.8, 'steel')
    }
  }
  // Advertising and route panels on the tiled wall.
  for (let i = 0; i < 6; i++) {
    const z = -1.1 - i * 4
    v.trim(-5.96, 2.05, z, 0.1, 1.7, 2.5, 'steel').trim(-5.9, 2.05, z, 0.06, 1.5, 2.3, 'adboard', true)
    v.lamp(-5.3, 2, z, 0xff8a52, 1, 4.5)
  }
  for (const z of [-4.5, -14]) {
    v.trim(-1.2, 3.3, z, 3.2, 0.62, 0.16, 'steel').trim(-1.2, 3.3, z + 0.09, 3, 0.5, 0.03, 'arrow', true)
    for (const x of [-2.5, 0.1]) v.trim(x, 4, z, 0.06, 0.9, 0.06, 'steel')
    v.lamp(-1.2, 3.1, z + 0.7, 0xffb648, 0.9, 4)
  }
  // Bright stairs at the far end pull the eye down the platform.
  for (let k = 0; k < 7; k++) v.fill(-5, 0, deep + k * 0.5, 1, 3.5 - k * 0.5, deep + k * 0.5 + 0.5, 'ashlar')
  v.fill(-6.5, 0, deep - 1, 7.5, 5, deep, 'glow')
  v.lamp(-2, 3.6, deep + 4, 0xffe2b0, 4.5, 13)
  // Quartermaster's corner.
  for (const [x, y, z, s] of [
    [-5, 0, -4.5, 1],
    [-5, 1, -4.5, 1],
    [-5, 0, -3.5, 1],
    [-4, 0, -4.5, 1],
    [-5, 0, 0.5, 1],
    [-4, 0, 1, 1],
    [-5, 1, 0.5, 0.5],
  ])
    v.fill(x, y, z, x + s, y + s, z + s, 'crate')
  for (let k = 0; k < 4; k++) {
    const z = -8.7 - k * 0.72
    v.trim(-5.35, 1.05, z, 0.6, 2.1, 0.68, 'bluesheet')
      .trim(-5.03, 1.5, z, 0.04, 0.3, 0.4, 'steel')
      .trim(-5.02, 1, z + 0.22, 0.05, 0.2, 0.06, 'iron')
  }
  for (const z of [-7, -13, -18]) {
    v.trim(-2, 0.48, z, 0.62, 0.09, 2.6, 'oak').trim(-1.72, 0.86, z, 0.08, 0.5, 2.6, 'oak')
    for (const s of [-1, 1]) v.trim(-2, 0.22, z + s, 0.5, 0.44, 0.1, 'steel')
  }
  for (const [x, z] of [
    [-3.6, -1.6],
    [-3.75, -1.25],
    [1.55, -5.7],
  ])
    v.trim(x, 0.18, z, 0.5, 0.36, 0.32, 'greensheet').trim(x, 0.38, z, 0.52, 0.05, 0.34, 'steel')
  for (const x of [4, 6]) v.trim(x, -0.85, -11, 0.1, 0.16, 36, 'iron')
  for (let z = -28; z < 7; z += 0.9) v.trim(5, -0.97, z, 2.9, 0.12, 0.34, 'spruce')
  train(v)
  const color = new T.Color(0, 0, 0)
  const activate = () => {
    light.sunDir.value.copy(w.sun)
    light.sky.value.setHex(w.ambient).multiplyScalar(w.ambientPower)
    light.floor.value.setHex(w.bounce).multiplyScalar(w.bouncePower)
    light.haze.value.setHex(w.haze)
    light.glow.value.setHex(w.glow).multiplyScalar(0.2)
    light.density.value = w.density
  }
  activate()
  const built = v.finish(root, {
    sun: w.sun,
    sunColor: color,
    sky: light.sky.value,
    ground: light.floor.value,
  })
  built.activate()
  // The roof would swallow the portrait key, so only the soldier casts.
  for (const m of built.meshes) m.castShadow = false
  const sun = new T.DirectionalLight(w.sunColor, w.sunPower)
  sun.position.copy(w.sun).multiplyScalar(12)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -2, near: 1, far: 24 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.012
  const rim = new T.PointLight(0xff9448, 17, 6, 1.7),
    cool = new T.PointLight(0x62f0e2, 11, 6, 1.7)
  rim.position.set(1.7, 2.1, -1.5)
  cool.position.set(-1.9, 1.7, -1.4)
  root.add(sun, sun.target, rim, cool)
  const reflection = wetFloor(root)
  return {
    sun,
    weather: w,
    reflection,
    sample: built.sample,
    activate() {
      activate()
      built.activate()
    },
    dispose() {
      built.dispose()
      reflection.dispose()
      sun.shadow.dispose()
    },
  }
}

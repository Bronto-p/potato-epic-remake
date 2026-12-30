import * as T from 'three'
import { litModel } from './voxel'

const cube = new T.BoxGeometry(1, 1, 1)
const unitPos = cube.getAttribute('position'),
  unitNormal = cube.getAttribute('normal'),
  unitUv = cube.getAttribute('uv')
const faces = cube.index!
const tint = new T.Color(),
  rot = new T.Quaternion(),
  vec = new T.Vector3(),
  euler = new T.Euler()
// Everything carried or worn is painted in the same pixels as the world.
// The grain lives in the part's own space, so it never swims when it moves.
const painted = (material: T.MeshStandardMaterial, pixels: number, strength: number, lip: boolean) => {
  material.customProgramCacheKey = () => 'painted' + pixels + lip
  material.onBeforeCompile = (shader) => {
    litModel(shader)
    shader.vertexShader =
      'attribute vec4 faceMetric; attribute float camo; varying vec4 modelFace; varying vec3 partAt; varying float vCamo;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n modelFace=faceMetric;partAt=position-normal*.0004;vCamo=camo;',
      )
    shader.fragmentShader =
      `varying vec4 modelFace; varying vec3 partAt; varying float vCamo;
      float dot3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float blot(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(dot3(i),dot3(i+vec3(1.,0.,0.)),f.x),mix(dot3(i+vec3(0.,1.,0.)),dot3(i+vec3(1.,1.,0.)),f.x),f.y),
          mix(mix(dot3(i+vec3(0.,0.,1.)),dot3(i+vec3(1.,0.,1.)),f.x),mix(dot3(i+vec3(0.,1.,1.)),dot3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 cellAt=floor(partAt*${pixels.toFixed(1)});
        float far=smoothstep(.35,1.1,length(fwidth(partAt))*${pixels.toFixed(1)});
        float speck=mix(dot3(cellAt)*.65+dot3(floor(cellAt/3.)+7.)*.35,.5,far);
        diffuseColor.rgb*=1.+(speck-.5)*${strength.toFixed(2)};
        if(vCamo>.5){
          vec3 q=floor(partAt*${(pixels * 0.6).toFixed(1)})/${(pixels * 0.6).toFixed(1)};
          float n=blot(q*24.)*.62+blot(q*61.+9.)*.38;
          vec3 tone=n<.4?vec3(.36,.37,.34):n<.52?vec3(.68,.62,.52):n>.66?vec3(1.32,1.28,1.2):vec3(1.);
          diffuseColor.rgb*=tone;
        }` +
          (lip
            ? `vec2 facePx=max(vec2(.00001),fwidth(modelFace.xy));
        vec2 distEdge=min(modelFace.xy,modelFace.zw-modelFace.xy);
        float edgeFade=1.-smoothstep(.0014,.0054,max(facePx.x,facePx.y));
        float worn=1.-smoothstep(.0002,.0016,min(distEdge.x,distEdge.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.05),worn*edgeFade*(.35+.5*speck));`
            : ''),
      )
  }
  return material
}
export const blockMat = painted(
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 }),
  32,
  0.2,
  false,
)
export const modelMat = painted(
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.12 }),
  210,
  0.3,
  true,
)
export const furMat = painted(
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }),
  44,
  0.24,
  false,
)
export const unlit = new T.MeshBasicMaterial({ vertexColors: true })
export const paneMat = new T.MeshPhysicalMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.24,
  roughness: 0.1,
  depthWrite: false,
})
const shared = new Set<T.Material>([blockMat, modelMat, furMat, unlit, paneMat])
export function share<M extends T.Material>(material: M): M {
  shared.add(material)
  return material
}

// Emit a static mesh for an entire part. Only independently animated parts need separate draws.
export class Blocks {
  private p: number[] = []
  private n: number[] = []
  private c: number[] = []
  private uv: number[] = []
  private i: number[] = []
  private k: number[] = []
  private hue = 1
  private pattern = 0
  get size() {
    return this.i.length / 36
  }
  // Following boxes are printed with camouflage in shades of their colour.
  camo(on: boolean) {
    this.pattern = on ? 1 : 0
    return this
  }
  shade(amount: number) {
    this.hue = amount
    return this
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const base = this.p.length / 3
    if (rx || ry || rz) rot.setFromEuler(euler.set(rx, ry, rz, 'YXZ'))
    tint.setHex(color)
    for (let i = 0; i < 24; i++) {
      vec.set(unitPos.getX(i) * w, unitPos.getY(i) * h, unitPos.getZ(i) * d)
      if (rx || ry || rz) vec.applyQuaternion(rot)
      this.p.push(vec.x + x, vec.y + y, vec.z + z)
      const shade = this.hue * (unitPos.getY(i) < 0 ? 0.73 : 1)
      this.c.push(tint.r * shade, tint.g * shade, tint.b * shade)
      this.k.push(this.pattern)
      vec.fromBufferAttribute(unitNormal, i)
      if (rx || ry || rz) vec.applyQuaternion(rot)
      this.n.push(vec.x, vec.y, vec.z)
      this.uv.push(
        (unitUv.getX(i) * (i < 8 ? d : w)) / 5.6 + x * 0.071,
        (unitUv.getY(i) * (i >= 8 && i < 16 ? d : h)) / 5.6 + z * 0.061,
      )
    }
    for (let i = 0; i < 36; i++) this.i.push(base + faces.getX(i))
    return this
  }
  // A square-section beam between endpoints, also used for trusses and handrails.
  beam(a: number[], b: number[], width: number, color: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    return this.box(
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      width,
      width,
      Math.hypot(dx, dy, dz),
      color,
      -Math.atan2(dy, Math.hypot(dx, dz)),
      Math.atan2(dx, dz),
    )
  }
  geometry(surface = false) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('camo', new T.Float32BufferAttribute(this.k, 1))
    if (surface) {
      const uv = geo.getAttribute('uv')
      const attr = new Float32Array(uv.count * 4)
      for (let n = 0; n < uv.count; n += 4) {
        const w = Math.abs(this.uv[n * 2] - this.uv[(n + 1) * 2]) * 5.6
        const h = Math.abs(this.uv[n * 2 + 1] - this.uv[(n + 2) * 2 + 1]) * 5.6
        for (let j = 0; j < 4; j++) {
          const k = n + j
          attr[k * 4] = unitUv.getX(k % 24) * w
          attr[k * 4 + 1] = unitUv.getY(k % 24) * h
          attr[k * 4 + 2] = w
          attr[k * 4 + 3] = h
          uv.setXY(k, this.uv[k * 2] * 8.2, this.uv[k * 2 + 1] * 8.2)
        }
      }
      geo.setAttribute('faceMetric', new T.BufferAttribute(attr, 4))
    }
    geo.setIndex(this.i)
    geo.computeBoundingSphere()
    return geo
  }
  mesh(parent: T.Object3D, material: T.Material = blockMat, shadows = true) {
    const m = new T.Mesh(this.geometry(material !== unlit), material)
    m.castShadow = shadows
    m.receiveShadow = material !== unlit
    parent.add(m)
    return m
  }
}
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function clear(root: T.Object3D) {
  root.traverse((node) => {
    if (node instanceof T.Mesh || node instanceof T.Line || node instanceof T.Points) node.geometry.dispose()
    if (
      node instanceof T.Mesh ||
      node instanceof T.Sprite ||
      node instanceof T.Line ||
      node instanceof T.Points
    ) {
      for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
        if (shared.has(m)) continue
        m.map?.dispose()
        m.dispose()
      }
    }
  })
  root.clear()
}
export function label(
  parent: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: string,
  bg: string,
  ry = 0,
) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = Math.ceil((512 * h) / w)
  const c = canvas.getContext('2d')!
  if (bg) {
    c.fillStyle = bg
    c.fillRect(0, 0, canvas.width, canvas.height)
  }
  c.fillStyle = color
  c.font = '900 ' + Math.floor(canvas.height * 0.79) + 'px "Arial Black",Impact,sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, 256, canvas.height * 0.55, 498)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const sign = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texture, transparent: !bg, alphaTest: 0.1 }),
  )
  sign.position.set(x, y, z)
  sign.rotation.y = ry
  parent.add(sign)
  return sign
}

export function softShadow() {
  const cvs = document.createElement('canvas')
  cvs.width = cvs.height = 96
  const c = cvs.getContext('2d')!
  const g = c.createRadialGradient(48, 48, 2, 48, 48, 48)
  g.addColorStop(0, 'rgba(19,13,29,.76)')
  g.addColorStop(0.55, 'rgba(19,18,40,.45)')
  g.addColorStop(1, 'rgba(10,12,30,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  const map = new T.CanvasTexture(cvs)
  map.colorSpace = T.SRGBColorSpace
  const disk = new T.Mesh(
    new T.PlaneGeometry(1.4, 1.15),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  disk.rotation.x = -Math.PI / 2
  disk.position.y = 0.012
  return disk
}

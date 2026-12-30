import * as T from 'three'
import { clear, group } from './blocks'
import { makeWeapon } from './weapons'

// Use layout offsets for the drawer so its short entry animation does not
// shift the resting position of either a weapon or a full outfit.
export function inspectionArea(parent: HTMLElement) {
  const controls = parent.querySelector<HTMLElement>('.locker-main')
  const head = parent.querySelector<HTMLElement>('.locker .sub-head')
  const holder = controls?.offsetParent as HTMLElement | null
  if (!controls || !head || !holder) return
  const h = head.getBoundingClientRect(),
    bounds = parent.getBoundingClientRect()
  const wide = controls.offsetWidth < parent.clientWidth * 0.67
  const edge = controls.offsetLeft + holder.offsetLeft
  const top = h.bottom - bounds.top
  const left = wide ? edge + controls.offsetWidth : h.left - bounds.left
  const right = h.right - bounds.left
  const bottom = wide
    ? holder.offsetHeight + holder.offsetTop - (h.top - bounds.top - holder.offsetTop)
    : controls.offsetTop + holder.offsetTop
  return { left, top, right, bottom }
}

// Orthographic inspection is separate from the perspective battle camera.
// Coordinates are in CSS pixels, measured inside the real, inset UI.
export class Workbench {
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 5000)
  private rack = group(this.scene)
  private shell = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { size: { value: new T.Vector2(1, 1) }, lamp: { value: new T.Vector2(0.5, 0.5) } },
      vertexShader: `varying vec2 uvBoard;
      void main(){uvBoard=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 uvBoard;
      uniform vec2 size,lamp;
      void main(){
        vec2 p = uvBoard*size;
        vec2 st = (p-lamp)/min(size.x,size.y);
        float grad = (1.-smoothstep(.035,.92,length(st*vec2(.76,1.18)+vec2(.04,-.09))));
        vec2 cell = mod(p,18.)-9.;
        float pin = smoothstep(1.4,2.2,length(cell));
        float rim = 1.-smoothstep(1.4,2.3,length(cell+vec2(0.,.95)));
        float seam = step(1.,mod(p.x+28.,360.));
        float nick=fract(sin(dot(floor(p),vec2(48.028,173.155)))*1178.6);
        vec3 mat=mix(vec3(.010,.018,.022),vec3(.105,.205,.215),grad);
        mat+=.024*rim+.0045*nick;
        mat*=.24+.76*pin;
        mat*=.47+.53*seam;
        gl_FragColor=vec4(mat,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  private shade = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 coord;void main(){float v=1.-smoothstep(.02,.5,length(coord-.5));gl_FragColor=vec4(.012,.01,.009,.46*v);}`,
    }),
  )
  private size = new T.Vector3(1, 1, 1)
  private span = 0
  private height = 0
  private steady = matchMedia('(prefers-reduced-motion: reduce)').matches
  constructor() {
    this.camera.position.z = 2500
    this.shell.position.z = -1800
    this.shade.position.z = -1700
    this.scene.add(this.shell, this.shade, new T.HemisphereLight(0xf4fbff, 0xc9a883, 3.1))
    for (const [x, y, z, color, amp] of [
      [-2, 3, 2, 0xfff3dc, 7.2],
      [1, 2, -2, 0xffa04e, 6],
      [3, 0, 2, 0xb9dcf2, 3],
    ]) {
      const light = new T.DirectionalLight(color, amp)
      light.position.set(x, y, z)
      this.scene.add(light)
    }
  }
  equip(weapon: number, paint: number, optic: number) {
    clear(this.rack)
    const model = makeWeapon(this.rack, weapon, paint, optic)
    const bounds = new T.Box3()
    model.root.updateWorldMatrix(true, true)
    for (const part of model.root.children) {
      if (!(part instanceof T.Mesh) || part.geometry.getAttribute('position').count === 0) continue
      part.geometry.computeBoundingBox()
      bounds.union(part.geometry.boundingBox!)
    }
    bounds.getSize(this.size)
    bounds.getCenter(model.root.position).negate()
  }
  frame(parent: HTMLElement) {
    const space = inspectionArea(parent)
    if (!space) return
    const { left, top, right, bottom } = space
    const w = parent.clientWidth,
      y = parent.clientHeight
    this.span = Math.max(1, right - left)
    this.height = Math.max(1, bottom - top)
    const x = left + this.span * 0.5,
      cy = y - top - this.height * 0.5
    this.rack.position.set(x, cy, 0)
    this.camera.right = w
    this.camera.top = y
    this.camera.updateProjectionMatrix()
    this.shell.position.set(w / 2, y / 2, -1800)
    this.shell.scale.set(w, y, 1)
    this.shell.material.uniforms.size.value.set(w, y)
    this.shell.material.uniforms.lamp.value.set(x, cy)
    this.shade.position.set(x, cy - this.height * 0.34, -1700)
    this.shade.scale.set(this.span * 0.91, this.height * 0.114, 1)
  }
  render(r: T.WebGLRenderer, time: number, yaw: number, tilt: number) {
    const motion = this.steady ? 0 : Math.sin(time * 0.63) * 0.124
    this.rack.rotation.set(0.026 + tilt, -1.31 + yaw + motion, -0.075, 'YXZ')
    const { y, z } = this.size
    const roll = Math.abs(Math.sin(tilt)) * 0.73 + 0.09
    const factor = Math.min((this.span * 0.89) / Math.max(0.53, z), (this.height * 0.82) / (y + roll * z))
    this.rack.scale.setScalar(factor)
    r.render(this.scene, this.camera)
  }
}

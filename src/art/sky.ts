import * as T from 'three'
import { light } from './voxel'

export interface Weather {
  sun: T.Vector3
  sunColor: number
  sunPower: number
  zenith: number
  horizon: number
  ambient: number
  ambientPower: number
  bounce: number
  bouncePower: number
  haze: number
  glow: number
  density: number
  clouds: number
  night: boolean
  exposure: number
}
const dir = (x: number, y: number, z: number) => new T.Vector3(x, y, z).normalize()
export const weathers = {
  // Clear late morning. Long, readable shadows and cool shade.
  day: {
    sun: dir(-0.52, 0.74, 0.44),
    sunColor: 0xfff0d2,
    sunPower: 5.2,
    zenith: 0x2f74c4,
    horizon: 0xaed3ee,
    ambient: 0xa9ccf2,
    ambientPower: 0.95,
    bounce: 0xb8a88c,
    bouncePower: 0.34,
    haze: 0xb4d2e8,
    glow: 0xffe2ad,
    density: 0.0075,
    clouds: 0.5,
    night: false,
    exposure: 1,
  },
  // Low sun through the street. Used where long shadows help the layout.
  dusk: {
    sun: dir(-0.72, 0.4, 0.5),
    sunColor: 0xffcf9c,
    sunPower: 5,
    zenith: 0x3f78bd,
    horizon: 0xffd0a0,
    ambient: 0xb2c4e8,
    ambientPower: 0.86,
    bounce: 0xb89a80,
    bouncePower: 0.36,
    haze: 0xecc9a8,
    glow: 0xffa95c,
    density: 0.0085,
    clouds: 0.46,
    night: false,
    exposure: 1.04,
  },
  // Moonlight stays bright enough to separate a player from the wall behind.
  night: {
    sun: dir(0.44, 0.7, -0.5),
    sunColor: 0xa9c6ff,
    sunPower: 2.3,
    zenith: 0x0d1a3c,
    horizon: 0x35507f,
    ambient: 0x7d9ad4,
    ambientPower: 0.88,
    bounce: 0x7382a6,
    bouncePower: 0.42,
    haze: 0x2b4068,
    glow: 0x7d9ce0,
    density: 0.0125,
    clouds: 0.36,
    night: true,
    exposure: 1.38,
  },
} satisfies Record<string, Weather>
export type WeatherName = keyof typeof weathers

export function applyWeather(w: Weather) {
  light.sunDir.value.copy(w.sun)
  light.sky.value.setHex(w.ambient).multiplyScalar(w.ambientPower)
  light.floor.value.setHex(w.bounce).multiplyScalar(w.bouncePower)
  light.haze.value.setHex(w.haze)
  light.glow.value.setHex(w.glow).multiplyScalar(w.night ? 0.25 : 0.7)
  light.density.value = w.density
}

export function dome(parent: T.Object3D, w: Weather) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new T.Color(w.zenith) },
      horizon: { value: new T.Color(w.horizon) },
      sunColor: { value: new T.Color(w.sunColor) },
      sun: { value: w.sun },
      cover: { value: w.clouds },
      night: { value: w.night ? 1 : 0 },
      now: light.time,
    },
    vertexShader: `varying vec3 d;
      void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 d; uniform vec3 zenith,horizon,sunColor,sun; uniform float cover,night,now;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.62,1.18,-1.18,1.62)*p;a*=.5;}return s;}
      void main(){
        vec3 v=normalize(d); float up=max(0.,v.y);
        float s=max(0.,dot(v,sun));
        vec3 c=mix(horizon,zenith,1.-pow(1.-up,3.4));
        c+=sunColor*(pow(s,6.)*.12+pow(s,42.)*.3)*(1.-night*.6);
        if(night>.5){
          vec2 q=v.xz/(abs(v.y)+.35)*64.; vec2 id=floor(q); float r=hash(id);
          float star=step(.972,r)*smoothstep(.34,.05,length(fract(q)-.5-.28*(vec2(hash(id+3.),hash(id+7.))-.5)));
          c+=vec3(.8,.9,1.)*star*(.6+.9*sin(now*1.4+r*90.)*.35)*smoothstep(.02,.3,v.y)*1.5;
          float band=v.y-.42-.09*sin(v.x*4.+now*.05)-.05*sin(v.x*11.-now*.09);
          c+=vec3(.05,.42,.27)*exp(-abs(band)*13.)*(.55+.45*sin(v.x*46.+now*.3))*smoothstep(.1,.35,v.y)*.55;
        }
        float disk=smoothstep(.99935,.9996,dot(v,sun));
        c+=sunColor*disk*mix(34.,7.,night);
        if(v.y>.015){
          vec2 p=v.xz/(v.y+.12)*1.05+now*.006;
          float n=fbm(p+fbm(p*1.7)*.5);
          float m=smoothstep(1.-cover,1.-cover+.27,n+.13);
          float thick=smoothstep(1.-cover+.02,1.-cover+.42,fbm(p+sun.xz*.16)+.13);
          vec3 tone=mix(mix(vec3(1.),sunColor,.35)*mix(1.25,.17,night),mix(horizon,zenith,.35)*mix(.92,.6,night),thick*.72);
          tone+=sunColor*pow(s,12.)*(1.-thick)*mix(1.1,.35,night);
          c=mix(c,tone,m*smoothstep(.015,.16,v.y)*.93);
        }
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(100, 24, 16), mat)
  mesh.frustumCulled = false
  // Drawn after the blocks, so hidden sky costs nothing.
  mesh.renderOrder = 5
  parent.add(mesh)
  return mesh
}

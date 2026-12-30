import * as T from 'three'

const vertex = `varying vec2 uvs;void main(){uvs=uv;gl_Position=vec4(position.xy,0.,1.);}`
const pass = (
  fragmentShader: string,
  uniforms: Record<string, T.IUniform>,
  blending: T.Blending = T.NoBlending,
) =>
  new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending,
  })

// Linear HDR in, one filmic grade out. Bloom and sun shafts reuse the same
// small mip chain, so the whole stack stays cheap at phone resolutions.
export class Finish {
  target: T.WebGLRenderTarget
  private chain: T.WebGLRenderTarget[] = []
  private rays: T.WebGLRenderTarget
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  private down = pass(
    `varying vec2 uvs;uniform sampler2D map;uniform vec2 texel;uniform float first;
    vec3 tap(vec2 o){vec3 c=min(texture2D(map,uvs+o*texel).rgb,vec3(24.));return c;}
    void main(){
      vec3 c=tap(vec2(0.))*.25+(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.1875;
      if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.1,l);}
      gl_FragColor=vec4(c,1.);
    }`,
    { map: { value: null }, texel: { value: new T.Vector2() }, first: { value: 0 } },
  )
  private up = pass(
    `varying vec2 uvs;uniform sampler2D map;uniform vec2 texel;uniform float amount;
    void main(){
      vec3 c=texture2D(map,uvs).rgb*4.;
      c+=(texture2D(map,uvs+vec2(texel.x,0.)).rgb+texture2D(map,uvs-vec2(texel.x,0.)).rgb+texture2D(map,uvs+vec2(0.,texel.y)).rgb+texture2D(map,uvs-vec2(0.,texel.y)).rgb)*2.;
      c+=texture2D(map,uvs+texel).rgb+texture2D(map,uvs-texel).rgb+texture2D(map,uvs+texel*vec2(1.,-1.)).rgb+texture2D(map,uvs-texel*vec2(1.,-1.)).rgb;
      gl_FragColor=vec4(c/16.*amount,1.);
    }`,
    { map: { value: null }, texel: { value: new T.Vector2() }, amount: { value: 1 } },
    T.AdditiveBlending,
  )
  private shafts = pass(
    `varying vec2 uvs;uniform sampler2D map;uniform vec2 center;uniform float power;
    void main(){
      vec2 d=(uvs-center)*.055; vec2 p=uvs; float w=1.; vec3 c=vec3(0.);
      p-=d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
      for(int i=0;i<16;i++){c+=min(texture2D(map,p).rgb,vec3(3.))*w;w*=.93;p-=d;}
      gl_FragColor=vec4(c*power/16.,1.);
    }`,
    { map: { value: null }, center: { value: new T.Vector2() }, power: { value: 0 } },
  )
  private grade = pass(
    `varying vec2 uvs;uniform sampler2D map,bloom,rays;uniform float exposure,time,aspect,sharp;uniform vec2 texel;
    vec3 film(vec3 x){
      // Fitted ACES with a gentler toe, so shaded corners keep their texture.
      x*=.68; vec3 a=x*(x+.0245786)-.000090537; vec3 b=x*(.983729*x+.432951)+.238081; return a/b;
    }
    void main(){
      vec3 c=texture2D(map,uvs).rgb;
      if(sharp>0.){
        vec3 n=texture2D(map,uvs+vec2(texel.x,0.)).rgb+texture2D(map,uvs-vec2(texel.x,0.)).rgb+texture2D(map,uvs+vec2(0.,texel.y)).rgb+texture2D(map,uvs-vec2(0.,texel.y)).rgb;
        c=max(vec3(0.),c+clamp(c-n*.25,-.12,.12)*sharp);
      }
      c+=texture2D(bloom,uvs).rgb*.155+texture2D(rays,uvs).rgb;
      c*=exposure*1.3;
      const mat3 i=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);
      const mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      c=clamp(o*film(i*c),0.,1.);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,1.12);
      c=mix(c,c*c*(3.-2.*c),.16);
      c+=(vec3(.02,.028,.045)*(1.-l)-vec3(.0,.004,.012)*l)*.5;
      vec2 q=(uvs-.5)*vec2(min(aspect,1.4),1.);
      c*=1.-.24*smoothstep(.32,.95,length(q));
      c=pow(max(c,0.),vec3(1./2.2));
      c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.4;
      gl_FragColor=vec4(c,1.);
    }`,
    {
      map: { value: null },
      bloom: { value: null },
      rays: { value: null },
      exposure: { value: 1 },
      time: { value: 0 },
      aspect: { value: 1 },
      texel: { value: new T.Vector2() },
      sharp: { value: 0.35 },
    },
  )
  private samples = 4
  private point = new T.Vector3()
  constructor(private renderer: T.WebGLRenderer) {
    this.target = this.make(4, 4, this.samples, true)
    for (let i = 0; i < 5; i++) this.chain.push(this.make(2, 2))
    this.rays = this.make(2, 2)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }
  private make(w: number, h: number, samples = 0, depth = false) {
    return new T.WebGLRenderTarget(w, h, {
      type: T.HalfFloatType,
      samples,
      depthBuffer: depth,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: false,
    })
  }
  resize(w: number, h: number, samples: number) {
    w = Math.max(2, Math.floor(w))
    h = Math.max(2, Math.floor(h))
    if (samples !== this.samples) {
      this.target.dispose()
      this.samples = samples
      this.target = this.make(w, h, samples, true)
    } else this.target.setSize(w, h)
    this.chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
    this.rays.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2))
    this.grade.uniforms.texel.value.set(1 / w, 1 / h)
    this.grade.uniforms.aspect.value = w / h
  }
  begin() {
    this.renderer.setRenderTarget(this.target)
    this.renderer.clear()
  }
  private run(mat: T.ShaderMaterial, to: T.WebGLRenderTarget | null, clear = true) {
    this.quad.material = mat
    this.renderer.setRenderTarget(to)
    if (clear && to) this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
  }
  end(exposure: number, time: number, camera?: T.Camera, sun?: T.Vector3, shafts = 0) {
    const shadow = this.renderer.shadowMap.autoUpdate
    this.renderer.shadowMap.autoUpdate = false
    let source: T.WebGLRenderTarget = this.target
    this.chain.forEach((t, i) => {
      const u = this.down.uniforms
      u.map.value = source.texture
      u.texel.value.set(1 / source.width, 1 / source.height)
      u.first.value = i === 0 ? 1 : 0
      this.run(this.down, t)
      source = t
    })
    const s = this.shafts.uniforms
    s.power.value = 0
    if (camera && sun && shafts) {
      this.point.copy(sun).multiplyScalar(50).add(camera.position).project(camera)
      const ahead = this.point.z < 1
      const edge = Math.max(Math.abs(this.point.x), Math.abs(this.point.y))
      if (ahead) s.power.value = shafts * Math.max(0, 1 - Math.max(0, edge - 0.8) / 0.9)
      s.center.value.set(this.point.x * 0.5 + 0.5, this.point.y * 0.5 + 0.5)
      s.map.value = this.chain[1].texture
    }
    if (s.power.value > 0.001) this.run(this.shafts, this.rays)
    else {
      this.renderer.setRenderTarget(this.rays)
      this.renderer.clear()
    }
    for (let i = this.chain.length - 1; i > 0; i--) {
      const u = this.up.uniforms
      u.map.value = this.chain[i].texture
      u.texel.value.set(1 / this.chain[i].width, 1 / this.chain[i].height)
      u.amount.value = 0.92
      this.run(this.up, this.chain[i - 1], false)
    }
    const u = this.grade.uniforms
    u.map.value = this.target.texture
    u.bloom.value = this.chain[0].texture
    u.rays.value = this.rays.texture
    u.exposure.value = exposure
    u.time.value = time % 10
    this.run(this.grade, null)
    this.renderer.shadowMap.autoUpdate = shadow
  }
}

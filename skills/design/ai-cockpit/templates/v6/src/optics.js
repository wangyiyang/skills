import * as T from 'three'

const vertex=`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blur=`
varying vec2 vUv;
uniform vec2 direction;
uniform sampler2D tex;
uniform float high;
void main(){
  vec4 c=texture2D(tex,vUv)*.227027;
  c+=texture2D(tex,vUv+direction*1.384615)*.316216;
  c+=texture2D(tex,vUv-direction*1.384615)*.316216;
  c+=texture2D(tex,vUv+direction*3.230769)*.070270;
  c+=texture2D(tex,vUv-direction*3.230769)*.070270;
  c.rgb=clamp(c.rgb,vec3(0.),vec3(14.));
  float l=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(c.rgb*mix(1.,smoothstep(.25,1.34,l),high),1.);
}`
const compose=`
varying vec2 vUv;
uniform sampler2D tex,depth,glow,halo;
uniform float focal,day,dof,lightAA;
uniform vec2 res;
vec3 film(vec3 x){
  vec3 a=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
  return pow(clamp(a,0.,1.),vec3(.48));
}
vec3 smoothEdge(vec3 center){
  vec2 halfPx=.5/res;
  vec3 a=texture2D(tex,vUv-halfPx).rgb;
  vec3 b=texture2D(tex,vUv+halfPx*vec2(1.,-1.)).rgb;
  vec3 c=texture2D(tex,vUv+halfPx*vec2(-1.,1.)).rgb;
  vec3 d=texture2D(tex,vUv+halfPx).rgb;
  vec3 weights=vec3(.24,.63,.13);
  vec2 axis=vec2(dot(a+b-c-d,weights),dot(b+d-a-c,weights));
  float contrast=length(axis);
  if(contrast<.029)return center;
  vec2 off=axis/contrast*halfPx;
  vec3 along=.5*(texture2D(tex,vUv+off).rgb+texture2D(tex,vUv-off).rgb);
  return mix(center,along,.76*smoothstep(.03,.24,contrast));
}
float eyeZ(vec2 pixel){
  return .1*140./(140.-texture2D(depth,pixel).x*139.9);
}
float occlusion(float z){
  float ao=0.;
  vec2 axis=vec2(.435,.9);
  for(int k=0;k<10;k++){
    float scale=(1.1+float(k)*1.87);
    vec2 stepUv=axis*scale/res;
    float other=eyeZ(vUv+stepUv);
    float d=(z-other)/z;
    ao+=smoothstep(.0011,.008,d)*(1.-smoothstep(.012,.088,d));
    axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
  }
  return clamp(1.-.106*ao,.39,1.);
}
void main(){
  float z=texture2D(depth,vUv).x;
  float viewZ=.1*140./(140.-z*139.9);
  float nearMask=smoothstep(.363,.55,(focal-viewZ)/focal);
  float closeView=smoothstep(1.2,1.59,dof);
  float farMask=smoothstep(.47-.17*closeView,1.39-.48*closeView,(viewZ-focal)/focal);
  float radius=(nearMask*15.8+farMask*(4.4+closeView*4.53))*dof;
  vec3 col=texture2D(tex,vUv).rgb;
  if(lightAA>0.&&radius<.72)col=smoothEdge(col);
  float ao=occlusion(viewZ);
  if(radius>.35){
    vec3 accum=col;
    float w=1.;
    vec2 stepDir=vec2(1.,0.);
    float lod=clamp(log2(radius*.42),0.,2.7);
    for(int j=0;j<19;j++){
      stepDir=mat2(-.7374,.6755,-.6755,-.7374)*stepDir;
      vec2 offset=stepDir*sqrt((float(j)+.5)/19.)*radius/res;
      vec3 t=textureLod(tex,vUv+offset,lod).rgb;
      float b=1.+2.*min(1.,max(t.r,t.g));
      accum+=b*t;
      w+=b;
    }
    col=mix(col,accum/w,smoothstep(.25,1.2,radius));
  }
  vec3 shine=texture2D(glow,vUv).rgb*.164+texture2D(halo,vUv).rgb*.19;
  col*=mix(ao,1.,smoothstep(.22,.95,max(col.r,col.g)));
  col+=shine*(1.-day*.77);
  col*=1.-dot(vUv-.5,vUv-.5)*(.76-.58*day);
  vec3 c=film(col);
  gl_FragColor=vec4(c,1.);
}`

function screenPasses(){
  const geometry=new T.PlaneGeometry(2,2)
  return (frag,args)=>new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:Object.fromEntries(Object.entries(args).map(([k,value])=>[k,{value}])),
    vertexShader:vertex,fragmentShader:frag,depthTest:false,depthWrite:false
  }))
}
export function optics(renderer,shared){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const type=hdr ? T.HalfFloatType:T.UnsignedByteType
  const make=(depth=false)=>new T.WebGLRenderTarget(4,4,{type,depthBuffer:depth})
  const main=make(true), small=make(), glow=make(),wide=make(), halo=make(), mirror=make(true)
  main.texture.generateMipmaps=true
  main.texture.minFilter=T.LinearMipmapLinearFilter
  const gl=renderer.getContext()
  const available=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
  const samples=available.includes(4)?4:0
  main.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
  shared.reflection.value=mirror.texture
  const flat=new T.OrthographicCamera(),makePass=screenPasses()
  const blit=makePass(blur,{tex:null,direction:new T.Vector2(),high:0})
  const final=makePass(compose,{tex:main.texture,depth:main.depthTexture,glow:glow.texture,
    halo:halo.texture,focal:17,day:0,dof:1,lightAA:0,res:shared.resolution.value})
  function pass(input,target,dx,dy,filter=0){
    const p=blit.material.uniforms
    p.tex.value=input.texture
    p.high.value=filter
    p.direction.value.set(dx/target.width,dy/target.height)
    renderer.setRenderTarget(target)
    renderer.render(blit,flat)
  }
  function resize(w,h,multisample){
    shared.resolution.value.set(w,h)
    const next=multisample?samples:0
    if(main.samples!==next&&main.width===w&&main.height===h)main.dispose()
    main.setSize(w,h)
    main.samples=next
    final.material.uniforms.lightAA.value=next?0:1
    for(const t of [small,glow]) t.setSize(Math.floor(w/2),Math.floor(h/2))
    for(const t of [wide,halo,mirror]) t.setSize(Math.floor(w/5),Math.floor(h/5))
  }
  function render(scene,camera,distance,blurAmount){
    renderer.setRenderTarget(main)
    renderer.render(scene,camera)
    pass(main,small,1,0,1)
    pass(small,glow,0,1)
    pass(glow,wide,2.1,0)
    pass(wide,halo,0,2.1)
    renderer.setRenderTarget(null)
    const p=final.material.uniforms
    p.focal.value=distance
    p.dof.value=blurAmount
    p.day.value=shared.day.value
    renderer.render(final,flat)
  }
  return {render,resize,mirror}
}

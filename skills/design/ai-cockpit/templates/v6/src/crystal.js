import * as T from 'three'
import {sunlight} from './lighting.js'
import {surfaceAt} from './surface.js'
import {flags,lampSites} from './layout.js'
import { wells, rand } from './terrain.js'
import { buildSocket } from './metal.js'
import { skills, state } from './data.js'

const vertex=`
attribute vec3 signal;
attribute vec2 motion;
uniform float clock;
varying vec3 tint,vP,vN,local;
varying vec2 vUv;
varying float phase;
void main(){
  tint=signal;
  vUv=uv;
  local=position;
  vec3 p=position,n=normal;
  phase=clock*1.68+motion.x;
  #ifdef GEM
    float a=.12*phase;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xz=rot*p.xz;n.xz=rot*n.xz;
    p.y+=motion.y+sin(phase)*.043;
  #endif
  #ifdef COLUMN
    p.y=.16+p.y*(motion.y-.16+sin(phase)*.043);
  #endif
  #ifdef RIPPLE
    p.xz*=.63+fract(.37*phase)*(tint.r>2.2?1.36:.49);
    p.y+=.035;
  #endif
  vN=normalize(mat3(instanceMatrix)*n);
  vP=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const gemFragment=`
${sunlight}
varying vec3 tint,vP,vN,local;
varying float phase;
uniform float day;
uniform sampler2D studio;
float streak(float x){return exp(-abs(x));}
vec3 reflectStudio(vec3 r){
  vec2 uv=vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5);
  vec3 env=texture2D(studio,uv).rgb;
  return env/(1.+.76*env);
}
// 对双锥的 16 个切面求交，折射光在背面全反射时再追踪一次。
vec3 boundary(vec3 p,vec3 ray,inout vec3 face){
  float distance=1.8;
  vec2 axis=vec2(.9238795,.3826834);
  for(int j=0;j<8;j++){
    for(int side=0;side<2;side++){
      vec3 N=vec3(axis.x,side==0?.4502:-.4502,axis.y);
      float towards=dot(N,ray);
      float t=(.15984-dot(p,N))/max(.0001,towards);
      if(towards>.0001&&t>.0008&&t<distance){
        distance=t;face=normalize(N);
      }
    }
    axis=mat2(.7071068,.7071068,-.7071068,.7071068)*axis;
  }
  return p+ray*distance;
}
float facet(vec3 p){
  return pow(abs(cos(atan(p.z,p.x)*4.)),62.);
}
void main(){
  vec3 v=normalize(cameraPosition-vP),n=normalize(vN),p=local;
  vec3 r=reflect(-v,n),ray=refract(-v,n,.664);
  float a=.12*phase;
  ray.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*ray.xz;
  vec3 face=-n;
  vec3 q=boundary(p,ray,face),qRef=reflect(ray,-face);
  vec3 next=-face,s=boundary(q,qRef,next);
  float caustic=.62*facet(q)+.38*facet(s);
  float band=streak(q.y*83.)+.52*streak(s.y*71.);
  float rim=pow(max(0.,1.-abs(dot(n,v))),3.5);
  float seam=facet(p)+.67*streak(p.y*125.);
  float lens=pow(max(.0,-qRef.y),9.)+.4*pow(max(.0,next.z),13.);
  float inner=pow(clamp(abs(q.y)*2.817,0.,1.),3.);
  float base=pow(max(0.,-p.y)*2.817,2.);
  float key=pow(max(0.,dot(r,normalize(vec3(-.35,.77,.59)))),8.);
  vec3 env=reflectStudio(r)*(.21+.6*rim)+reflectStudio(qRef)*.086;
  vec3 c=env*(.38+.88*tint)+tint*(.021+.16*inner+.22*lens+.51*base);
  c+=tint*(.095*abs(face.x)+.74*caustic+.57*band);
  c+=mix(tint,vec3(1.),.53)*(.24*key+1.41*seam+rim*.63);
  c+=vec3(.86,1.,1.)*(.54*caustic+.58*key+.38*seam);
  c+=mix(vec3(1.),tint,.21)*pow(abs(p.y)*2.817,8.)*2.18;
  if(tint.r<.001) {
    float glint=pow(max(.0,sin(q.y*11.+face.z*4.53)),9.);
    c*=vec3(.037,.61,.79)*(.265+.64*glint);
    c+=vec3(.03,.48,.78)*base+.63*glint*pow(abs(face.y)+.22,3.);
    c+=vec3(.48,.8,.96)*pow(abs(facet(p)),6.)*.51;
    c+=vec3(3.4,1.8,.38)*pow(max(0.,p.y)*2.817,23.);
  }else{
    c*=mix(vec3(.73,.85,.86),vec3(.94,.69,.46),step(1.2,tint.r));
    c+=tint*pow(max(0.,-p.y)*2.817,6.)*1.94;
  }
  if(sunColor.x>0.){
    float shine=glint(r,36.)*1.32+glint(r,151.)*6.42;
    float transmitted=pow(max(0.,dot(-n,toSun)),4.)*(.42+caustic);
    float beam=visibility(vP,n);
    float clarity=tint.r<.001?.24:.81;
    c+=sunColor*(beam*shine+transmitted+rim*.48)*mix(vec3(1.),tint,.28)*clarity;
  }
  gl_FragColor=vec4(clamp(c,vec3(.004),vec3(9.))*(1.-.59*day),1.);
}`
const beamFragment=`
varying vec3 tint,vP,vN,local;
varying vec2 vUv;
varying float phase;
uniform float day;
void main(){
  // 多重采样时，细光柱的边缘插值可能越过端点，指数衰减必须在有效范围内。
  float y=clamp(vUv.y,0.,1.);
  float edge=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vP))),2.);
  float threads=pow(max(0.,sin(vUv.x*81.68)),14.)*.66;
  float pulse=pow(max(0.,sin(4.1*y-phase*2.7)),14.);
  float l=.014+edge*.43+threads*(.37+.59*pulse)+2.62*exp(-y*9.);
  l+=tint.r>.5?.22*exp(-y*2.)+.037:.00;
  vec3 c=tint*l*(1.-day*.72);
  float cut=1.-smoothstep(.78,1.,y);
  float alpha=day*cut*min(.48,.12+l*.74);
  gl_FragColor=vec4(c*cut,alpha);
}`
const discFragment=`
varying vec3 tint,local,vP;
varying float phase;
uniform float day;
void main(){
  float d=length(local.xz);
  float ring=exp(-abs(d-.41)*121.);
  float hot=exp(-d*7.);
  float wave=.62+.38*sin(phase*1.7);
  float glow=hot*.42+.096*exp(-5.*abs(d-.31));
  #ifdef RIPPLE
    glow=ring*1.54+(.19+.082*wave)*exp(-abs(d-.41)*21.);
    glow*=(1.-fract(.37*phase))*(tint.r>2.2?2.34:.47);
  #else
    vec2 eye=normalize(cameraPosition.xz-vP.xz);
    float v=dot(eye,local.xz),u=dot(vec2(-eye.y,eye.x),local.xz);
    float spread=exp(-abs(u)*6.7)*smoothstep(.36,.54,v)*(1.-smoothstep(.46,1.34,v));
    glow+=spread*(.34+.11*cos(v*35.+.47*phase));
  #endif
  gl_FragColor=vec4(glow*tint*(1.-.7*day),1.);
}`
function accents(scene,gem,beam,metal){
  const lights=new T.Group()
  scene.add(lights)
  for(const [i,[x,z]] of lampSites.entries()){
    const base=new T.Group()
    base.position.set(x,surfaceAt(x,z),z)
    const ring=new T.Mesh(buildSocket(),metal)
    ring.scale.setScalar(.95*2.14)
    ring.position.copy(base.position)
    scene.add(ring)
    for(const source of [gem,beam]){
      const geo=source.geometry.clone()
      geo.setAttribute('signal',new T.InstancedBufferAttribute(new Float32Array([.0001,.614,.775]),3))
      geo.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array([i*4.1,1.17]),2))
      const lamp=new T.InstancedMesh(geo,source.material,1)
      lamp.frustumCulled=false
      base.add(lamp)
    }
    const trim=new T.Mesh(new T.TorusGeometry(.176,.004,6,8).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0xffce82}))
    trim.position.y=1.17
    base.add(trim)
    base.scale.setScalar(1.91)
    lights.add(base)
  }
  return {update(zoom){
    lights.visible=zoom<.65
    lights.scale.y=1-Math.min(1,zoom/.65)**2
  }}
}
function octagon(){
  const raw=new T.BufferGeometry()
  const g=new T.CylinderGeometry(.00001,.173,.355,8,1,false).translate(0,.1775,0)
  const p=g.toNonIndexed()
  const top=p.attributes.position
  const half=[]
  for(let i=0;i<top.count;i+=3){
    if([0,1,2].every(j=>top.getY(i+j)===0)) continue
    for(let j=0;j<3;j++) half.push(top.getX(i+j),top.getY(i+j),top.getZ(i+j))
  }
  const mirror=[]
  for(let k=half.length-3;k>=0;k-=3) mirror.push(half[k],-half[k+1],half[k+2])
  raw.setAttribute('position',new T.Float32BufferAttribute(half.concat(mirror),3))
  raw.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(half.length*4/3),2))
  raw.computeVertexNormals()
  return raw
}
function layer(geo,def,frag,uniforms,add){
  return new T.InstancedMesh(geo,new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:frag,defines:{[def]:1},
    transparent:add,blending:add?T.AdditiveBlending:T.NormalBlending,
    depthWrite:!add,side:add?T.DoubleSide:T.FrontSide,forceSinglePass:true
  }),wells.length)
}
const normal=new T.Color(.008,.78,1.08), gold=new T.Color(1.93,.813,.055)
const alert=new T.Color(4.6,.044,.075), dim=new T.Color(.12,.35,.43)
const majors=new Set(flags.map(flag=>flag.skill))
export function crystals(scene,shared,metal){
  const signal=new T.InstancedBufferAttribute(new Float32Array(3*wells.length),3)
  const motion=new T.InstancedBufferAttribute(new Float32Array(2*wells.length),2)
  const floor=()=>new T.PlaneGeometry(2.7,2.7).rotateX(-Math.PI/2).translate(0,.072,0)
  const shaft=new T.CylinderGeometry(.086,.14,1,16,1,true).translate(0,.5,0)
  const socket=new T.InstancedMesh(buildSocket(),metal,wells.length)
  const gem=layer(octagon(),'GEM',gemFragment,shared,false)
  const beam=layer(shaft,'COLUMN',beamFragment,shared,true)
  Object.assign(beam.material,{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
  const group=[socket,gem,beam,
    layer(floor(),'GROUND',discFragment,shared,true),layer(floor(),'RIPPLE',discFragment,shared,true)]
  group.forEach(o=>{
    o.geometry.setAttribute('signal',signal)
    o.geometry.setAttribute('motion',motion)
    o.frustumCulled=false
    scene.add(o)
  })
  const sizes=wells.map(()=>0), m=new T.Matrix4()
  const tips=wells.map(w=>w.clone())
  const ornaments=accents(scene,gem,beam,metal)
  let moving=false
  function update(dt){
    moving=false
    ornaments.update(shared.zoom.value)
    for(let i=0;i<wells.length;i++){
      const skill=skills[i],p=wells[i],isSelected=state.skill===skill&&!state.library
      const focused=state.group!==null&&!state.library
      const active=focused&&(skill.group===state.group||skill.status===state.group)
      const hovered=state.hover===i
      const c=isSelected||(hovered&&skill.status!=='warn') ? gold : focused&&!active ? dim : skill.status==='warn'?alert:normal
      const size=isSelected?1.44:active ? .91:focused ? .26:majors.has(i)?1.08:.49+.34*rand(i+8)
      sizes[i]+=Math.min(1,dt*6.2)*(size-sizes[i])
      if(Math.abs(sizes[i]-size)>.002)moving=true
      const k=sizes[i]||size, y=1.01+.32*rand(i+51)
      tips[i].set(p.x,p.y+k*y,p.z)
      const end=shared.destination.value===i?Math.exp(-48*(shared.surge.value-1)**2):0
      const intensity=1+2.35*end
      signal.setXYZ(i,c.r*intensity,c.g*intensity,c.b*intensity)
      motion.setXY(i,rand(i+22)*6.28,y)
      m.makeScale(k,k,k).setPosition(p)
      group.forEach(o=>o.setMatrixAt(i,m))
    }
    signal.needsUpdate=motion.needsUpdate=true
    group.forEach(o=>{o.instanceMatrix.needsUpdate=true})
  }
  update(1)
  return {update,tips,gem,socket,moving:()=>moving}
}

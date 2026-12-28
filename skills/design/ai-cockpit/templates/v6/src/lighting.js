import * as T from 'three'
import {clamp} from './terrain.js'

const resolution=2048
const span=45,depth=112
const lightOrigin=new T.Vector3(2,0,-3.9)
const step=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const uniform=value=>({value})
export function solarUniforms(){
  return {
    toSun:uniform(new T.Vector3(0,-1,0)),sunColor:uniform(new T.Vector3()),
    skyLevel:uniform(0),golden:uniform(0),sunMap:uniform(null),
    sunMatrix:uniform(new T.Matrix4()),shadowInfo:uniform(new T.Vector3(resolution,span,depth))
  }
}

export function setLight(shared,sun){
  const {x,y,z,elevation:e}=sun
  const warmth=1-step(6,30,e)
  const power=step(0,6.5,e)*(.73+.27*step(0,25,e))
  shared.toSun.value.set(x,y,z)
  shared.skyLevel.value=step(-8,9,e)
  shared.golden.value=warmth
  const tint=shared.sunColor.value
  tint.set(1.04,.982,.878)
  tint.lerp(warm.copy(evening).lerp(morning,step(-.12,.12,x)),warmth).multiplyScalar(power)
}
const warm=new T.Vector3()
const morning=new T.Vector3(1.45,.795,.341)
const evening=new T.Vector3(1.68,.617,.246)

// 深度存于 RG，B 记录玻璃的透光比例。光柱与流光自身不遮挡太阳。
const casterVertex=`
uniform float clock;
varying float transmission;
#ifdef USE_INSTANCING
  attribute vec2 tipInfo;
#endif
void main(){
  transmission=0.;
  vec4 pt=vec4(position,1.);
  #ifdef USE_INSTANCING
    if(tipInfo.y>0.){
      float phase=clock*1.68+tipInfo.x,a=.12*phase;
      pt.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*pt.xz;
      pt.y+=tipInfo.y+sin(phase)*.043;
      transmission=.52;
    }
    pt=instanceMatrix*pt;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*pt;
}`
const casterFragment=`
varying float transmission;
void main(){
  float z=gl_FragCoord.z*255.;
  gl_FragColor=vec4(floor(z)/255.,fract(z),transmission,1.);
}`

function enableCasters(scene,ground){
  scene.traverse(obj=>{
    if(!obj.isMesh)return
    const geo=obj.geometry,glass=obj.material.defines?.GEM
    if(glass)geo.setAttribute('tipInfo',geo.getAttribute('motion'))
    if(obj===ground||glass||geo.hasAttribute('finish')||geo.hasAttribute('binding'))obj.layers.enable(1)
  })
}
export function castShadows(renderer,scene,ground,shared){
  enableCasters(scene,ground)
  const target=new T.WebGLRenderTarget(resolution,resolution,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false
  })
  shared.sunMap.value=target.texture
  const r=span/2,camera=new T.OrthographicCamera(-r,r,r,-r,1,depth+1)
  camera.layers.set(1)
  const mat=new T.ShaderMaterial({vertexShader:casterVertex,fragmentShader:casterFragment,
    uniforms:{clock:shared.clock},side:T.DoubleSide,defaultAttributeValues:{tipInfo:[0,0]}})
  const clear=new T.Color(0xffffff)
  return function renderSun(){
    if(shared.sunColor.value.x===0)return
    camera.position.copy(lightOrigin).addScaledVector(shared.toSun.value,depth*.5+1)
    camera.lookAt(lightOrigin)
    camera.updateMatrixWorld()
    shared.sunMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const background=scene.background
    scene.background=clear
    scene.overrideMaterial=mat
    renderer.setRenderTarget(target)
    try{
      renderer.render(scene,camera)
    }finally{
      scene.overrideMaterial=null
      scene.background=background
      renderer.setRenderTarget(null)
    }
  }
}

export const sunlight=`
uniform vec3 toSun,sunColor,shadowInfo;
uniform float skyLevel,golden;
uniform sampler2D sunMap;
uniform mat4 sunMatrix;
float visibility(vec3 p,vec3 n){
  float nl=dot(n,toSun);
  if(nl<=0.||sunColor.x<=0.)return 0.;
  float size=shadowInfo.x,span=shadowInfo.y;
  vec3 pos=p+n*.006;
  vec3 q=(sunMatrix*vec4(pos,1.)).xyz*.5+.5;
  float extent=max(abs(q.x-.5),abs(q.y-.5));
  if(extent>.497)return 1.;
  // 按接收面在光空间的斜率校正每个采样点，减少低角度照明的条纹。
  vec2 slope=(mat3(sunMatrix)*n).xy*span*.5*span/size/max(.095,nl);
  vec2 uv=q.xy*size,center=floor(uv)+.5;
  float sum=0.,weight=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 tap=center+vec2(float(i),float(j)),delta=tap-uv;
    vec3 data=texture2D(sunMap,tap/size).rgb;
    float dz=(q.z-data.r-data.g/255.)*shadowInfo.z+dot(delta,slope);
    float w=exp(-dot(delta,delta)*.91);
    sum+=w*(1.-data.b)*smoothstep(.004,.019,dz);
    weight+=w;
  }
  return 1.-sum/weight*(1.-smoothstep(.449,.496,extent));
}
float glint(vec3 r,float sharpness){
  return pow(max(0.,dot(r,toSun)),sharpness);
}
vec3 skyTint(){
  return mix(vec3(.61,.797,1.),vec3(.54,.626,.87),golden)*skyLevel;
}
`

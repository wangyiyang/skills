import * as T from 'three'
import {sunlight} from './lighting.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import studio from '../assets/studio_small_06_1k.hdr'
import {brand} from '../../shared/cockpit.js'

export const steel=0x8aa4bb,gun=0x445261,black=0x0c131d,brass=0xd99940,lit=0xffb04c,ice=0x36eaff
export function loadStudio(){
  const env=new HDRLoader().parse(studio.buffer)
  const tex=new T.DataTexture(env.data,env.width,env.height,T.RGBAFormat,env.type)
  tex.colorSpace=T.LinearSRGBColorSpace
  tex.mapping=T.EquirectangularReflectionMapping
  tex.flipY=true
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
const vertex=`
attribute vec4 finish;
varying vec3 vN,vP,vLocal;
varying vec4 surface;
void main(){
  vLocal=position;
  vec4 pos=vec4(position,1.);
  vec3 n=normal;
  surface=finish;
  #ifdef USE_INSTANCING
    pos=instanceMatrix*pos;
    n=mat3(instanceMatrix)*n;
  #endif
  vN=normalize(mat3(modelMatrix)*n);
  vec4 wp=modelMatrix*pos;
  vP=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`
const fragment=`
${sunlight}
varying vec3 vN,vP,vLocal;
varying vec4 surface;
uniform sampler2D studio;
uniform float clock,day;
float band(float v,float width){return exp(-abs(v)/width);}
void cabinetLight(inout vec3 color,vec3 n,vec3 r,float shadow,float rough){
  if(vP.z < -10.5&&vP.x > 6.5){
    float h=mod(vLocal.y-.194,.678);
    float cavity=smoothstep(-.08,.5,vLocal.z);
    float lamp=exp(-abs(h-.601)*8.)+.19*exp(-9.*h);
    float bookSide=abs(vLocal.x);
    float flicker=.5+.5*cos(17.*vLocal.x+.445);
    vec3 warm=vec3(.83,.38,.079);
    vec3 blue=vec3(.098,.26,.46);
    color*=.18+.29*cavity+.16*shadow;
    color+=surface.rgb*(.4+.16*rough)*(warm*lamp+blue*exp(-abs(h)*13.))*.68;
    color+=blue*(.013+.01*rough+.04*flicker)*(.5+.42*shadow);
    color+=warm*pow(max(0.,dot(r,vec3(-.53,.76,-.366))),64.)*.89;
    color+=vec3(.8,.39,.16)*band(vLocal.z-.453,.012)*(.02+shadow*.32);
    color+=warm*lamp*(.31+.17*rough)*smoothstep(.61,.71,bookSide)*cavity;
    color+=vec3(.15,.19,.34)*(.13+rough*.1)*shadow*day;
    if(vLocal.z < .35&&shadow<.04)color*=.093;
    if(vLocal.z<-.22&&vLocal.y<2.31){
      float bars=pow(max(0.,sin(vLocal.x*14.)),63.);
      color+=vec3(.007,.018,.023)*(.27+bars*.32+rough*.65);
      color+=(warm*lamp*.051+blue*.017)*(.58+.19*cos(31.*vLocal.x));
    }
    if(cavity>.84&&abs(vLocal.x)>.67){
      color+=vec3(1.16,.59,.16)*lamp*lamp*band(vLocal.z-.46,.017);
      color+=vec3(.14,.31,.43)*exp(-abs(vLocal.y-1.43)*4.)*(.08+.14*fract(vLocal.x*29.));
    }
    if(vLocal.y<.036&&vLocal.z>.47&&n.y>.7){
      float w=vLocal.x,v=vLocal.z;
      float scuff=.09*rough+.03*cos(198.*v);
      float corners=band(abs(w)-.66,.102);
      float streak=exp(-abs(w-.13)*6.);
      vec3 spill=warm*(corners*.67+.217+scuff+.32*streak);
      float falloff=exp(-(v-.5)*1.77);
      color=vec3(.013,.033,.045)*(.65+rough*.39)+spill*falloff;
      color+=warm*band(abs(w)-.652,.074)*(.38+.14*rough);
      color+=vec3(.007,.03,.045)*sin(w*9.+v*11.);
      color+=vec3(.18,.36,.43)*band(abs(w)-.541,.02)*max(0.,1.12-.79*v);
      color+=blue*band(w+.06*cos(v*7.)+.39,.09)*.17;
    }
  }
}
void directionalLight(inout vec3 color,vec3 n,vec3 r,vec3 v,float rim,float rough,float brush,float satin){
  if(skyLevel>0.&&surface.a==0.){
    float visibleSun=visibility(vP,n);
    float exposure=visibleSun*max(0.,dot(n,toSun));
    vec3 polished=mix(vec3(.038),pow(surface.rgb,vec3(.66)),.91);
    float specular=.32*glint(r,8.)+3.44*glint(r,63.)+13.24*glint(r,392.);
    float sidelight=pow(max(0.,dot(n,toSun)),1.6);
    color*=1.-.12*skyLevel;
    color+=skyTint()*polished*(.041+.19*rim);
    float brushLine=pow(abs(sin(vLocal.y*379.+.2*brush)),9.);
    float glaze=smoothstep(.11,.72,rim+.36*brushLine);
    if(n.y>.36&&!(vP.z < -10.5&&vP.x>6.5)){
      vec3 halfRay=normalize(v+toSun);
      vec2 spoke=normalize(vLocal.xz+vec2(.00001,0.));
      vec2 tangent=vec2(-spoke.y,spoke.x);
      float along=dot(tangent,halfRay.xz);
      float lobe=exp(-along*along*(47.+57.*rough));
      float litSide=smoothstep(-.15,.4,dot(spoke,toSun.xz));
      float rake=litSide*pow(max(0.,n.y),4.)*lobe;
      float energy=visibleSun*(.29+.71*sidelight)*rake;
      color+=sunColor*polished*energy*(1.79+1.25*golden)*(.81+.44*rough);
    }
    color+=sunColor*exposure*satin*(surface.rgb*(.16+.132*sidelight)+polished*(1.57*specular+glaze*.82));
  }
}
void main(){
  vec3 n=normalize(vN), v=normalize(cameraPosition-vP);
  vec3 r=reflect(-v,n);
  vec2 uv=vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5);
  vec3 env=texture2D(studio,uv).rgb;
  env=env/(1.+env*.44);
  float rim=pow(1.-abs(dot(n,v)),3.);
  float phi=atan(r.z,r.x);
  float key=max(0.,dot(n,normalize(vec3(-.32,.86,.46))));
  float brush=sin(vP.y*1040.+vP.x*77.+vP.z*49.)*.015;
  float spec=pow(max(0.,sin(phi*5.+.92)),16.)+.26*pow(max(0.,cos(phi*11.)),4.);
  vec3 softbox=vec3(1.,.87,.66)*(band(r.y-.35,.08)+.44*band(r.y-.56,.23));
  softbox+=vec3(.39,.64,.8)*band(r.y+.29,.11);
  vec3 color=surface.rgb*(.008+brush*.32+.069*key+.27*day+.082*rim);
  float theta=atan(vP.z,vP.x);
  float strip=pow(max(0.,cos(theta*9.+.26)),22.);
  float radial=pow(max(0.,sin(theta*13.+vP.y*1.45)),6.);
  vec3 shine=env*.36+softbox*(.056+spec*2.6);
  shine+=vec3(1.1,.62,.22)*strip*(.19+.94*pow(clamp(abs(n.y-.5)*2.,0.,1.),4.));
  shine+=vec3(.21,.44,.68)*radial*pow(abs(n.y),8.)*.59;
  shine+=vec3(.78,.97,1.2)*pow(max(0.,dot(r,normalize(vec3(-.54,.24,-.8)))),110.)*3.6;
  color+=shine*mix(vec3(.02),pow(surface.rgb,vec3(.76)),.985);
  color+=vec3(.008,.028,.042)*rim;
  float rough=fract(sin(dot(floor(vLocal.xz*310.+vLocal.y*244.),vec2(23.164,9.183)))*7586.45);
  float satin=.84+rough*.18+.041*sin(vLocal.z*1259.+vLocal.y*.86);
  float shadow=smoothstep(.06,.64,max(surface.r,surface.b));
  color*=satin;
  cabinetLight(color,n,r,shadow,rough);
  directionalLight(color,n,r,v,rim,rough,brush,satin);
  if(surface.a>0.) color=surface.rgb*surface.a*(1.-day*.58)*(.77+.43*radial);
  gl_FragColor=vec4(color,1.);
}`
export function material(shared){
  return new T.ShaderMaterial({uniforms:shared,vertexShader:vertex,fragmentShader:fragment})
}

// 将同一部件的金属、发光刻度和嵌件合并，减少绘制次数。
export function workshop(){
  const parts=[]
  function put(g,color,glow=0){
    g.deleteAttribute('uv')
    const c=new T.Color(color)
    const finish=new Float32Array(g.attributes.position.count*4)
    for(let i=0;i<finish.length;i+=4){
      finish[i]=c.r;finish[i+1]=c.g;finish[i+2]=c.b;finish[i+3]=glow
    }
    g.setAttribute('finish',new T.BufferAttribute(finish,4))
    parts.push(g)
  }
  function box(x,y,z,w,h,d,color,glow=0,angle=0){
    put(new T.BoxGeometry(w,h,d).rotateY(angle).translate(x,y,z),color,glow)
  }
  function dial(r,y,w,h,d,num,color,glow=0,offset=0){
    for(let i=0;i<num;i++){
      const a=offset+Math.PI*2*i/num
      box(r*Math.sin(a),y,r*Math.cos(a),w,h,d,color,glow,a)
    }
  }
  function ring(r,y,w,h,color,glow=0,segments=0,ratio=.85,offset=0){
    const n=segments||1
    const arc=Math.PI*2/n
    const divisions=Math.max(4,Math.floor((r>1?192:48)/n))
    const bevel=Math.min(.023,h*.22,w*.18)
    const b=bevel,a=b*.11
    const points=[[r-w,y],[r,y],[r,y+h-b-a],[r,y+h-b],[r-b,y+h],[r-b-a,y+h],
      [r-w+b+a,y+h],[r-w+b,y+h],[r-w,y+h-b],[r-w,y+h-b-a],[r-w,y]]
    const profile=points.map(([x,z])=>new T.Vector2(x,z))
    for(let i=0;i<n;i++){
      const g=new T.LatheGeometry(profile,divisions,i*arc+offset,segments?arc*ratio:arc)
      put(g,color,glow)
    }
  }
  function finish(){
    const geometry=mergeGeometries(parts)
    parts.forEach(g=>g.dispose())
    parts.length=0
    return geometry
  }
  return {put,box,dial,ring,finish}
}
function buildHub(){
  const {ring,dial,finish}=workshop()
  ring(3.54,-.14,3.54,.29,black)
  ring(3.545,.055,.075,.033,ice,.52)
  ring(3.46,.136,.57,.092,gun)
  ring(3.41,.229,.017,.014,brass)
  ring(3.22,.225,.13,.023,brass,0,24,.76)
  ring(3.29,.249,.018,.015,lit,3,15,.28)
  dial(3.35,.239,.014,.014,.071,200,steel)
  ring(3.04,.2,3.04,.29,gun)
  ring(3.052,.31,.025,.055,lit,2.5,12,.48)
  ring(3.12,.37,.21,.14,steel,0,12,.93,.027)
  ring(2.99,.487,.18,.05,brass)
  ring(2.926,.538,.026,.009,lit,1.8)
  dial(3.06,.3,.125,.34,.14,24,black)
  ring(2.75,.44,.86,.19,black)
  ring(2.733,.63,.56,.075,gun,0,18,.97)
  ring(2.675,.71,.027,.018,steel)
  ring(2.55,.71,.06,.009,steel,0,18,.67)
  dial(2.25,.715,.014,.009,.101,162,steel)
  ring(2.13,.56,.62,.16,brass)
  ring(2.116,.723,.13,.061,steel)
  ring(1.945,.724,.041,.058,ice,1.6)
  ring(1.84,.715,.17,.013,black)
  ring(1.64,.56,.14,.095,lit,3)
  ring(1.43,.29,1.4,.22,gun)
  ring(1.15,.51,.08,.025,ice,4)
  ring(.9,.53,.41,.02,gun)
  ring(.82,.552,.02,.02,brass)
  ring(.735,.553,.145,.021,ice,2.22,12,.54)
  ring(.56,.545,.54,.02,lit,5.41)
  ring(1.58,.679,.025,.034,steel)
  ring(1.32,.61,.17,.088,gun,0,18,.89)
  dial(1.36,.712,.025,.012,.149,123,brass)
  ring(2.87,.694,.027,.035,steel,0,6,.87)
  dial(2.76,.59,.023,.149,.069,146,brass)
  dial(3.09,.197,.021,.038,.064,144,lit,.84)
  ring(3.37,.246,.014,.011,steel)
  ring(3.49,.173,.018,.024,steel)
  dial(2.83,.55,.16,.075,.56,12,gun)
  dial(2.82,.596,.029,.017,.39,12,lit,2.9)
  return finish()
}
function badge(group){
  const art=document.createElement('canvas')
  art.width=640;art.height=130
  const ctx=art.getContext('2d')
  const fill=ctx.createLinearGradient(0,0,0,130)
  fill.addColorStop(0,'#475969')
  fill.addColorStop(.5,'#132330')
  fill.addColorStop(1,'#0b161f')
  ctx.fillStyle=fill
  ctx.fillRect(0,0,640,130)
  ctx.strokeStyle='#e7b776'
  ctx.lineWidth=8
  ctx.clearRect(0,0,640,130)
  const path=new Path2D('M2 2H638L569 128H71Z')
  ctx.fill(path)
  ctx.stroke(path)
  ctx.strokeStyle='#8a9ba8'
  ctx.lineWidth=4
  ctx.stroke(new Path2D('M19 9H621L561 121H79Z'))
  ctx.fillStyle='#ffe3a0'
  ctx.textAlign='center'
  let size=86
  ctx.font=`italic 760 ${size}px Arial`
  while(ctx.measureText(brand.topic).width>430&&size>42){
    size-=4
    ctx.font=`italic 760 ${size}px Arial`
  }
  ctx.fillText(brand.topic,320,98)
  const tex=new T.CanvasTexture(art)
  tex.colorSpace=T.SRGBColorSpace
  const label=new T.Mesh(new T.PlaneGeometry(1.74,.337),new T.MeshBasicMaterial({map:tex,alphaTest:.04}))
  label.position.set(0,.394,3.44)
  label.rotation.x=-.38
  group.add(label)
}
export function hub(world,mat){
  const group=new T.Group()
  group.add(new T.Mesh(buildHub(),mat))
  badge(group)
  world.add(group)
  return group
}
export function buildSocket(){
  const {ring,dial,finish}=workshop()
  ring(.464,-.31,.46,.343,black)
  ring(.461,.019,.022,.014,ice,.61)
  ring(.448,.03,.23,.042,gun)
  ring(.417,.071,.024,.012,brass)
  ring(.355,.05,.16,.105,steel)
  ring(.358,.072,.017,.034,brass)
  ring(.35,.151,.085,.018,black)
  ring(.326,.171,.013,.016,lit,2.25)
  ring(.252,.115,.25,.049,brass)
  ring(.201,.167,.041,.016,gun)
  ring(.16,.171,.155,.017,black)
  ring(.238,.169,.014,.017,lit,1.8)
  ring(.358,.112,.015,.015,lit,2,8,.42,.22)
  dial(.3,.174,.008,.01,.033,36,steel)
  dial(.39,.115,.054,.133,.066,8,gun)
  dial(.39,.188,.012,.012,.043,8,lit,2.52)
  return finish()
}

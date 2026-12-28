import * as T from 'three'
import {sunlight} from './lighting.js'
import {traffic} from './traffic.js'

const mixLight={transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}
import {rand} from './terrain.js'
import {roads,delivery} from './routes.js'
import {pointOnLane} from './surface.js'

const railVertex=`
attribute vec4 flow;
varying vec3 worldP;
varying vec2 vUv;
varying vec4 vRoute;
void main(){
  vUv=uv; vRoute=flow; worldP=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const railFragment=`
${sunlight}
varying vec3 worldP;
${delivery}
uniform float clock,day,litGroup;
varying vec2 vUv;
varying vec4 vRoute;
float streak(float x){return exp(-abs(x));}
void main(){
  float time=clock*.21+vRoute.x*.273;
  float d=vUv.x,v=vUv.y,r=abs(v),big=vRoute.y,u=d/vRoute.z;
  float aa=max(.01,fwidth(v)*.54);
  float rim=1.-smoothstep(.021,.034+aa,abs(r-.774));
  float pipe=1.-smoothstep(.032,.053+aa,abs(r-.607));
  float wires=pow(max(0.,cos(24.6*v+.95*sin(d*1.82+v*4.7+time))),11.);
  float seed=floor((v+.98)*5.4);
  float drift=fract(.246*d-time*(1.+.31*cos(seed*.93))+seed*.28);
  float wave=pow(drift,12.)*(1.-smoothstep(.965,1.,drift));
  float pulse=pow(max(0.,sin(5.6*d+vRoute.x-clock*4.8)),23.);
  float core=streak((v-.186*sin(d*1.67-time*1.75))*14.);
  float glow=streak(r*3.7);
  float level=core*.94+glow*.19+wires*(.32+1.22*wave)+wave*glow*.85+core*pulse*2.6;
  vec3 warm=vec3(1.62,.72,.148), aqua=vec3(.022,.85,1.19);
  vec3 gold=mix(warm,aqua,step(.84,sin(vRoute.x*2.83+1.)));
  vec3 color=gold*level;
  color+=aqua*streak((v+.49-.09*cos(d*1.89+time))*48.)*(wave*1.4+.46);
  color+=vec3(1.4,1.35,1.22)*wires*wave*1.67;
  float activity=abs(litGroup-vRoute.x)<.2?1.:0.;
  float flash=exp(-arrival(vRoute.w,u)*19.);
  color+=gold*flash*4.6*glow;
  color*=mix(.39,.84,big)*(1.-.52*day)*(.83+activity*.24);
  float mask=1.-smoothstep(.6,.71+aa,r);
  vec3 metal=mix(vec3(.017,.033,.044),vec3(.057,.084,.117),day);
  float brush=.76+.28*sin(3.8*d+vRoute.x);
  metal+=brush*(rim*vec3(.24,.37,.45)+pipe*vec3(.64,.348,.115))*(.45+.37*big);
  if(sunColor.x>0.){
    vec3 du=dFdx(worldP),dv=dFdy(worldP);
    vec3 up=normalize(cross(du,dv));
    vec3 side=normalize(du*dFdy(d)-dv*dFdx(d));
    vec3 n=normalize(up+side*.54*sign(v));
    vec3 reflected=reflect(normalize(worldP-cameraPosition),n);
    float key=visibility(worldP,up)*max(dot(toSun,n),0.);
    vec3 trim=mix(vec3(.88,.45,.12),vec3(.68,.85,.97),rim);
    metal+=sunColor*trim*key*(.046+(.37+1.31*glint(reflected,28.))*(rim+pipe));
  }
  float details=1.-smoothstep(.015,.15,fwidth(d));
  float stud=1.-smoothstep(.017,.045,abs(fract(d*1.54)-.5));
  float pin=streak((r-.718)*51.);
  metal+=vec3(.93,.82,.57)*stud*pin*details*(.58+.7*big);
  float cover=1.-smoothstep(.78,.93+aa,r);
  vec3 road=metal*(1.-mask*.63)+color*mask*(1.-.41*day);
  gl_FragColor=vec4(road*cover,cover*mix(.84,.97,day));
}`

function ribbon(arr,edge,index){
  const {rows,kind,id,length}=edge
  const weight=kind==='spur'?0:kind==='rim'?.34:1
  const sides=8
  for(const [i,row] of rows.entries()){
    for(let j=0;j<=sides;j++){
      const v=j*2/sides-1,k=arr.pos.length/3
      arr.pos.push(...pointOnLane(row,v))
      arr.uv.push(row.d,v)
      arr.flow.push(id,weight,length,index)
      if(i&&j) arr.indices.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1)
    }
  }
}
function strands(scene,shared){
  const data={pos:[],uv:[],flow:[],indices:[]}
  roads.forEach((edge,index)=>ribbon(data,edge,index))
  traffic(scene,shared,roads)
  const g=new T.BufferGeometry()
  for(const [name,values,size] of [['position',data.pos,3],['uv',data.uv,2],['flow',data.flow,4]]){
    g.setAttribute(name,new T.Float32BufferAttribute(values,size))
  }
  g.setIndex(data.indices)
  const mat=new T.ShaderMaterial({uniforms:shared,vertexShader:railVertex,fragmentShader:railFragment,...mixLight})
  const obj=new T.Mesh(g,mat)
  obj.renderOrder=-1
  scene.add(obj)
}
const swirlVertex=`
uniform float clock,surge;
uniform vec2 resolution;
attribute vec3 seed;
varying vec3 ray;
varying float power;
vec3 spiral(float t){
  float time=clock*.235;
  float branch=floor(seed.z*2.);
  float offset=seed.x-.5;
  float angle=3.14159*branch+11.06*t+time+offset*(.55+.63*t)+.44*sin(t*7.+seed.y);
  float radius=(.18+1.45*pow(t,.69)+.11*sin(8.7*t-.32))*(1.+.55*offset);
  radius+=.21*pow(1.-t,6.)+.43*seed.y*t+.123*sin(9.*t+seed.z*21.);
  radius+=.23*sin(5.*t+seed.x*2.)+.68*max(0.,t-.77)*3.;
  return vec3(cos(angle)*radius,.57+t*(5.78+.66*seed.y),sin(angle)*radius);
}
void main(){
  float t=position.x;
  float u=fract(1.+t-clock*(.094+seed.z*.12)+seed.x*9.3);
  float strength=pow(1.-u,12.);
  vec3 p=spiral(t);
  vec4 screen=projectionMatrix*modelViewMatrix*vec4(p,1.);
  #ifdef SPARKS
    p+=vec3(sin(seed.x*321.5),0.,cos(seed.z*57.))*(.15+.96*seed.y);
    float m=fract(t+clock*(.06+seed.x*.08));
    p.y=.64+m*5.57;
    p.xz*=.65+.31*sin(clock+seed.y*48.);
    float b=sin(seed.y*140.+clock*2.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=(1.35+3.45*pow(seed.y,6.))*(resolution.y/890.)*min(1.5,18./screen.w);
    power=(.75+.71*b)*(1.-smoothstep(.73,1.,m));
  #else
    vec4 front=projectionMatrix*modelViewMatrix*vec4(spiral(t+.001),1.);
    vec2 delta=normalize(front.xy/front.w-screen.xy/screen.w);
    float w=(.312+.284*seed.y+strength*.67)*resolution.y/900.;
    screen.xy+=vec2(-delta.y,delta.x)*position.y*w*2.*screen.w/resolution;
    gl_Position=screen;
    power=(.053+strength*1.08+pow(seed.y,6.)*.39)*(1.-smoothstep(.71,1.,t));
    power*=1.+.96*exp(-t*14.);
  #endif
  ray=seed.z<.41?vec3(.022,.75,1.09):vec3(1.4,.62,.133);
}`
const swirlFragment=`
varying float power;
varying vec3 ray;
uniform float day;
void main(){
  float intensity=power;
  #ifdef SPARKS
    intensity*=pow(max(0.,1.-length(gl_PointCoord-.5)*2.),2.)*5.;
  #endif
  gl_FragColor=vec4(ray*intensity*(1.-.79*day),day*min(.83,1.1*intensity));
}`
function spiral(scene,uniforms,sparks){
  const n=sparks?2120:131,steps=sparks?0:144
  const pos=[],values=[],indices=[]
  for(let i=0;i<n;i++){
    const seed=[rand(i+2),rand(i+701),rand(i+501)]
    for(let j=0;j<=steps;j++){
      const k=pos.length/3
      if(sparks){
        pos.push(rand(i+204),0,0)
        values.push(...seed)
      }else{
        pos.push(j/steps,-1,0,j/steps,1,0)
        values.push(...seed,...seed)
        if(j) indices.push(k-2,k-1,k+1,k-2,k+1,k)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('seed',new T.Float32BufferAttribute(values,3))
  if(!sparks) g.setIndex(indices)
  const mat=new T.ShaderMaterial({uniforms,vertexShader:swirlVertex,fragmentShader:swirlFragment,
    defines:sparks?{SPARKS:1}:{},...mixLight})
  const obj=sparks?new T.Points(g,mat):new T.Mesh(g,mat)
  obj.frustumCulled=false
  scene.add(obj)
}
export function streams(scene,shared){
  strands(scene,shared)
  spiral(scene,shared,false)
  spiral(scene,shared,true)
}

import * as T from 'three'
import {delivery} from './routes.js'
import {rand} from './terrain.js'
import {pointOnLane} from './surface.js'

// 直接复用铺路的采样点，三条轨迹按道路宽度插值。避免过弯、下坡时粒子抄近路。
function routes(lines){
  const count=Math.max(...lines.map(r=>r.rows.length))
  const values=new Float32Array(count*lines.length*3*4)
  lines.forEach(({rows},i)=>{
    for(const track of [-1,0,1]){
      const start=(i*3+1+track)*count
      rows.forEach((p,k)=>values.set([...pointOnLane(p,track*.5),p.lift],(start+k)*4))
    }
  })
  const tex=new T.DataTexture(values,count,lines.length*3,T.RGBAFormat,T.FloatType)
  tex.needsUpdate=true
  return tex
}
const vertex=`
attribute vec4 stream;
uniform sampler2D paths;
uniform vec2 resolution;
${delivery}
uniform float clock,litGroup;
varying vec3 tint;
varying float light;
vec4 sampleTrack(float t,float channel){
  ivec2 here=ivec2(int(floor(t)),int(channel));
  vec4 a=texelFetch(paths,here,0);
  vec4 b=texelFetch(paths,here+ivec2(1,0),0);
  return mix(a,b,fract(t));
}
void main(){
  float u=fract(position.x+clock*stream.z);
  float t=u*abs(stream.w);
  vec4 track=mix(sampleTrack(t,stream.x),sampleTrack(t,stream.x+sign(position.y)),abs(position.y));
  vec3 p=track.xyz+vec3(0.,.018*track.w,0.);
  vec4 pt=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_Position=pt;
  float b=sin(position.z*83.+clock*2.4)*.5+.5;
  float lane=stream.w>0.?1.:.43;
  float flash=exp(-arrival(floor(stream.x/3.),u)*29.);
  float flare=flash*4.+(.08+.8*pow(b,5.))*lane;
  gl_PointSize=min(47.,(2.63+6.4*pow(position.z,7.)+flare*1.17)*resolution.y/972.*min(2.29,17./pt.w));
  light=(.13+pow(position.z,2.)*.93+flare*1.33)*(.44+.56*b);
  light*=abs(litGroup-stream.y)<.1?1.7:1.;
  light*=smoothstep(0.,.07,u)*(1.-smoothstep(.91,1.,u));
  tint=abs(position.y)>.79||sin(position.z*19.)>.74?vec3(.052,1.24,1.85):vec3(2.1,1.03,.27);
}`
const fragment=`
varying vec3 tint;
varying float light;
uniform float day;
void main(){
  vec2 q=gl_PointCoord.xy*2.-1.;
  float d=length(q);
  float dotCore=pow(max(0.,1.-d),3.3);
  float crossLight=exp(-abs(q.x)*26.-abs(q.y)*3.)+exp(-abs(q.y)*27.-abs(q.x)*4.);
  gl_FragColor=vec4(tint*(dotCore*3.8+crossLight*.18)*light*(1.-day*.86),1.);
}`
export function traffic(scene,shared,lines){
  const geo=new T.BufferGeometry()
  const p=[],flow=[]
  lines.forEach(({id,kind,rows,length},index)=>{
    const major=kind!=='spur'
    const count=Math.ceil(length*(major?17:6))
    for(let i=0;i<count;i++){
      const k=77+index*291+i,offset=2*rand(k+43)-1
      p.push(rand(k),offset,rand(k+159))
      flow.push(index*3+1,id,(.18+.58*rand(k+39))/length,(rows.length-1)*(major?1:-1))
    }
  })
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('stream',new T.Float32BufferAttribute(flow,4))
  const material=new T.ShaderMaterial({uniforms:{...shared,paths:{value:routes(lines)}},
    vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const points=new T.Points(geo,material)
  points.frustumCulled=false
  scene.add(points)
}

import * as T from 'three'
import {sunlight} from './lighting.js'

const vertex=`
varying vec3 direction;
void main(){
  direction=position;
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=clip.xyww;
}`
const fragment=`
${sunlight}
varying vec3 direction;
uniform float day,libraryMix,clock;
float arc(float t,float size){
  float span=max(.0001,fwidth(t));
  return (1.-smoothstep(0.,size*span,abs(fract(t)-.5)))*(1.-smoothstep(.22,.71,span));
}
void main(){
  vec3 v=normalize(direction);
  float x=atan(v.x,-v.z),y=v.y;
  float fold=x+.22*sin(15.*y+7.*x)+.031*sin(y*51.+x*9.);
  float wave=.058*sin(9.*x+1.2*sin(y*9.))+.038*sin(21.*x+6.*y+fold*1.3);
  float h=(y+wave+.025*sin(fold*8.))*155.;
  float ridge=.5+.5*sin(h*.26);
  float light=.5+.5*cos(17.*x+14.*y+clock*.11);
  float mask=exp(-17.*abs(y-.06));
  float streak=arc(h*.217,.85);
  float seed=pow(max(0.,sin(106.*fold+clock*.14)),27.);
  float dotGlow=seed*streak*ridge;
  vec3 dusk=vec3(.001,.006,.012)+vec3(.003,.024,.037)*mask*(1.4+.4*ridge);
  vec3 pale=vec3(.38,.515,.594)+vec3(.14,.15,.18)*cos(y*6.);
  vec3 lightRay=mix(vec3(.004,.27,.43),vec3(1.21,.55,.13),step(.87,sin(.36*h)));
  vec3 detail=lightRay*(.14*arc(h,.84)*ridge+.44*streak*light+.97*dotGlow);
  float veil=1.-smoothstep(.16,.384,y);
  vec3 color=mix(dusk,pale,day)+detail*veil*(.09+.91*libraryMix)*(1.-1.21*day);
  float air=exp(-6.1*abs(y));
  float scatter=pow(max(0.,dot(v,toSun)),6.);
  color+=skyTint()*(.013+.052*air)+sunColor*(.039*air+scatter*.5);
  color+=vec3(.99,.32,.074)*air*golden*skyLevel*(.075+.41*scatter);
  float facing=smoothstep(-.72,.23,dot(v,toSun));
  color+=sunColor*air*golden*facing*facing*.235;
  gl_FragColor=vec4(color,1.);
}`
export function horizon(scene,uniforms){
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    side:T.BackSide,depthWrite:false})
  const sky=new T.Mesh(new T.SphereGeometry(2,40,24),mat)
  sky.frustumCulled=false
  sky.renderOrder=10
  scene.add(sky)
}

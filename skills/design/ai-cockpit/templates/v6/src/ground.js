import * as T from 'three'
import {sunlight} from './lighting.js'
import {gridHeight} from './surface.js'

export function makeTerrain(scene,shared){
  const geom=new T.PlaneGeometry(88,89,440,445).rotateX(-Math.PI/2).translate(0,0,-21)
  const positions=geom.attributes.position
  for(let i=0;i<positions.count;i++){
    positions.setY(i,gridHeight(i%441-220,Math.floor(i/441)-327))
  }
  geom.computeVertexNormals()
  const material=new T.ShaderMaterial({uniforms:shared,vertexShader,fragmentShader})
  const ground=new T.Mesh(geom,material)
  scene.add(ground)
  return ground
}
const vertexShader=`
varying vec3 vP, vN;
void main(){
  vP=position;
  vN=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
${sunlight}
varying vec3 vP,vN;
uniform float day,clock,zoom,libraryMix;
uniform sampler2D reflection;
uniform vec2 resolution;
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float contour(float val,float weight){
  float dist=abs(fract(val+.5)-.5), span=max(fwidth(val),.0001);
  return (1.-smoothstep(0.,1.,dist/span-weight+.5))*(1.-smoothstep(.28,.98,span));
}
void reflectedLight(inout vec3 c,vec3 n,vec2 q,float grazing){
  vec2 uv=gl_FragCoord.xy/resolution;
  vec2 refl=vec2(uv.x,1.-uv.y)+.004*n.xz+.0008*vec2(sin(q.y*13.),cos(q.x*4.));
  float strength=.036+.036*grazing;
  vec3 img=texture2D(reflection,refl).rgb*.29;
  for(int i=1;i<=3;i++){
    vec2 off=vec2(.001,.017)*float(i);
    img+=.118*(texture2D(reflection,refl+off).rgb+texture2D(reflection,refl-off).rgb);
  }
  c+=img/(1.+img*1.63)*strength*(1.-day*.56);
  if(libraryMix>.001){
    vec2 delta=q-vec2(13.31,-15.9);
    vec2 local=vec2(.98541*delta.x+.17017*delta.y,-.17017*delta.x+.98541*delta.y)/.349;
    float radius=45.727-length(local-vec2(0.,45.727));
    float bearing=atan(local.x,45.727-local.y);
    float bands=sin(4.*bearing+radius*.23+sin(bearing*20.));
    float phase=radius-.37*sin(5.*bearing+radius*.78)+.17*bands;
    float pips=pow(max(0.,cos(158.*bearing+3.1*phase-clock*.24)),14.);
    float caustic=contour(phase*1.14,.69)*(.38+.56*bands*bands);
    float glitter=exp(-abs(sin(phase*1.33))*34.)*pips;
    vec3 trim=vec3(.02,.49,.67)*caustic+vec3(1.87,.82,.16)*glitter;
    vec3 wash=img/(1.+.75*img);
    c+=libraryMix*(trim*.61+wash*.24+vec3(.002,.016,.024)*bands*bands)*(1.-.86*day);
  }
}
void illuminate(inout vec3 c,vec3 n,vec3 v,float ridge,float line,float val,float grazing,float sheen){
  vec2 q=vP.xz;
  if(skyLevel>0.){
    float light=visibility(vP,n)*max(0.,dot(n,toSun));
    vec3 r=reflect(-v,n);
    float source=smoothstep(-9.,11.,dot(vP.xz,toSun.xz));
    float rough=.81+.18*ridge+.16*hash(floor(q*132.));
    float spec=(.154*glint(r,14.)+1.32*glint(r,133.))*rough;
    vec3 graphite=mix(vec3(.036,.067,.098),vec3(.078,.093,.1),golden);
    vec3 base=mix(graphite,vec3(.46,.47,.48),day);
    vec3 indirect=skyTint()*(.0045+.004*grazing+.006*sheen);
    float slope=pow(max(0.,dot(normalize(vec3(n.x,.17,n.z)),toSun)),3.);
    vec3 key=(base*rough+spec+vec3(.109,.09,.053)*line)*light;
    key+=slope*light*rough*mix(vec3(.028,.061,.094),vec3(.108,.102,.045),golden);
    float bounce=(.0012+.061*pow(source,3.))*golden;
    c*=mix(1.,.7,day*skyLevel);
    c+=indirect+sunColor*(key+vec3(1.,.83,.64)*bounce*(.094+1.6*light));
    float haze=smoothstep(15.,43.,distance(cameraPosition,vP));
    c+=haze*haze*(skyTint()*.034+sunColor*.043*source*source);
    float sunward=pow(max(0.,dot(normalize(vec3(n.x,.085,n.z)),toSun)),8.);
    float etch=contour(val*.25,.6)*.56+contour(val,.22)*.31;
    float satin=(.135*line+.49*etch)*sunward+.097*pow(source,3.)*line;
    c+=sunColor*vec3(1.,.91,.73)*golden*satin*light;
    float nearHorizon=smoothstep(14.,35.,distance(vP,cameraPosition));
    float forward=smoothstep(-.72,.23,dot(-v,toSun));
    float atmosphere=forward*forward*nearHorizon*golden*(1.-.79*day);
    if(atmosphere>.001&&sunColor.x>0.){
      float shafts=0.;
      vec3 coords=(sunMatrix*vec4(vP,1.)).xyz*.5+.5;
      vec3 stride=mat3(sunMatrix)*v*.26;
      float jitter=hash(gl_FragCoord.xy);
      for(int i=0;i<6;i++){
        vec3 test=coords+stride*(float(i)+jitter+.26);
        vec3 blocker=texture2D(sunMap,test.xy).xyz;
        float clear=step(test.z-.00008,blocker.x+blocker.y/255.);
        shafts+=mix(clear,1.,blocker.b);
      }
      c+=sunColor*vec3(1.,.97,.85)*atmosphere*(.046+.039*shafts);
    }
  }
}
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  float d=length(vP.xz),visiblePart=1.-smoothstep(18.,54.,distance(cameraPosition,vP));
  float edge=smoothstep(2.95,6.,d);
  vec2 q=vP.xz;
  float w=sin(q.x*.45+q.y*.26+sin(q.y*.38)*1.4)+.72*sin(q.y*.72-q.x*.18)+.26*sin(q.y*.76+q.x*.97);
  float val=(.38*vP.y+.26*w+.11*q.y+.18*sin(q.x*.46+sin(q.y*.45)))*13.;
  float ridge=sin(val*.63)*.5+.5;
  float dash=step(.96,fract(q.x*1.2+q.y*.62));
  float line=contour(val,.47)*(.19+ridge*.52)+contour(val*.125,.68)*(.42+dash);
  float hue=sin(q.y*.7+q.x*.41-.3*clock);
  float sheen=pow(max(0.,dot(n,normalize(vec3(.5,1.,.4)))),9.);
  float grazing=pow(1.-abs(dot(v,n)),3.);
  vec3 ink=vec3(.0018,.007,.013)+vec3(.002,.017,.026)*(grazing+.3*sheen+.2*w+.27);
  vec3 paper=vec3(.277,.384,.483)+vec3(.29)*(.88*sheen+.28*w-.11)+vec3(.08,.17,.25)*grazing;
  vec3 c=mix(ink,paper,day);
  float gain=(.18+.57*edge)*(.55+.27*hue)*(.95-.45*zoom)*(.98-.7*libraryMix);
  c+=mix(vec3(.001,.31,.45),vec3(-.36,-.28,-.19),day)*line*gain;
  float r=length(q);
  float a=atan(q.y,q.x);
  float circles=contour(r*2.8,.52)*(.16+.65*step(.4,sin(a*12.+r)));
  c+=vec3(.015,.29,.33)*circles*(1.-smoothstep(3.5,5.9,d));
  c+=vec3(.0,.34,.48)*exp(-abs(d-3.58)*5.)*.55;
  c+=vec3(.0,.015,.022)*smoothstep(.85,1.,sin(w+.32*q.x+.13*clock));
  reflectedLight(c,n,q,grazing);
  c+=vec3(.003,.014,.025)*(1.-visiblePart)*(.8+.2*sin(w));
  float polar=sin(a*16.+.18*sin(r*5.));
  float notches=contour(r*8.5,.51)*step(.15,sin(a*49.));
  c+=vec3(.052,.37,.42)*notches*(1.-smoothstep(3.6,4.34,r));
  c+=vec3(.81,.36,.059)*contour(r*1.52,.65)*step(.88,polar)*(1.-smoothstep(4.,6.,r));
  float sparkle=pow(max(0.,sin(q.x*11.+q.y*3.6)),30.);
  c+=vec3(.004,.49,.64)*contour(val,.54)*sparkle*pow(abs(hue),6.)*edge;
  illuminate(c,n,v,ridge,line,val,grazing,sheen);
  c+=.003*(hash(floor(q*180.))-.5);
  gl_FragColor=vec4(max(c,vec3(.0008)),1.);
}`

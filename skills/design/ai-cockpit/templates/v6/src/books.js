import * as T from 'three'
import {sunlight} from './lighting.js'
import {rand} from './terrain.js'
import {workshop,gun,lit,brass,steel,black,ice} from './metal.js'

const vertex=`
attribute vec2 binding;
varying vec2 spine;
varying vec3 n,p,worldP,worldN;
void main(){
  p=position;n=normal;spine=binding;
  worldP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
  worldN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const fragment=`
${sunlight}
varying vec3 n,p,worldP,worldN;
varying vec2 spine;
uniform float clock,day;
float edge(float x,float w){return 1.-smoothstep(w,w+max(.001,fwidth(x)),abs(x));}
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
void main(){
  vec2 st=vec2(p.x,p.y);
  float leather=hash(floor(st*vec2(87.,489.)));
  float y=abs(st.y), x=abs(st.x);
  float roll=sin(3.141592*(.5+st.x));
  float rim=pow(x*2.,7.);
  float luster=pow(max(0.,sin(st.x*4.+1.1+spine.x)),10.);
  float line=edge(y-.39,.009)+edge(y-.415,.002)+edge(y-.44,.004);
  float emboss=edge(y-.307,.006)+edge(y-.279,.003)+edge(y-.24,.015)*edge(fract(x*8.)-.5,.23);
  float insignia=edge(y+x*.14-.071,.004)+edge(y+x*.14-.038,.003);
  float corner=edge(x-.489,.014);
  float top=smoothstep(.11,.52,st.y);
  vec3 gilt=vec3(1.,.53,.123)*(.25+.84*luster+top*.91+leather*.23);
  vec3 c=vec3(.004,.018,.032)*(.47+.85*roll+.79*leather+1.37*luster+day*4.);
  c+=gilt*(line+.59*emboss+.91*insignia+.34*corner);
  c+=gilt*edge(y-.19,.024)*pow(max(0.,cos((hash(floor(st*vec2(16.,87.))))*103.)),8.);
  c+=vec3(.05,.096,.14)*rim*(1.-.64*leather);
  c+=vec3(.16,.086,.03)*pow(.5+st.y,4.);
  c+=vec3(.084,.12,.125)*pow(roll,5.)*.28+vec3(.39,.17,.066)*pow(top,4.)*.3;
  if(spine.y>.5){
    float h=fract(st.y*27.+spine.x);
    float code=step(.81,h)*step(.42,hash(vec2(floor(st.x*9.),floor(st.y*27.))));
    float entry=pow(max(0.,cos(st.y*4.+spine.x*23.-clock*.96)),11.);
    c=vec3(.002,.29,.44)*(.11+.62*rim+.61*step(.442,y)+.43*code+.35*entry);
    c+=vec3(.25,1.38,1.72)*(corner*.68+edge(y-.486,.006)+.14*emboss+.21*line);
    c+=vec3(.051,.79,.92)*pow(.5-st.y,6.);
    c*=1.-.61*day;
  }
  if(abs(n.y)>.8) c=mix(vec3(.14,.073,.03),vec3(.08,.49,.65),spine.y);
  else if(abs(n.x)>.8) c=mix(vec3(.013,.022,.031),vec3(.002,.104,.157),spine.y);
  c*=.56+.44*smoothstep(-.52,-.22,st.y);
  if(skyLevel>0.){
    vec3 N=normalize(worldN);
    float amount=max(0.,dot(N,toSun))*visibility(worldP,N);
    c+=skyTint()*vec3(.014,.017,.024)+sunColor*amount*(c*.74+vec3(.072,.051,.026));
  }
  gl_FragColor=vec4(c,1.);
}`
export function volumes(shared,slots){
  const count=slots*24
  const geo=new T.BoxGeometry(1,1,1)
  const binding=new T.InstancedBufferAttribute(new Float32Array(count*2),2)
  geo.setAttribute('binding',binding)
  const obj=new T.InstancedMesh(geo,new T.ShaderMaterial({
    uniforms:shared,vertexShader:vertex,fragmentShader:fragment
  }),count)
  const matrix=new T.Matrix4(),transform=new T.Object3D()
  obj.frustumCulled=false
  function arrange(rows,base,capacity){
    let n=0
    rows.forEach((unit,j)=>{
      const amount=Math.max(1,Math.round(24*unit.gb/capacity))
      for(let i=0;i<amount;i++){
        const seed=unit.id*135+i*3
        const shelf=i%3,k=Math.floor(i/3)
        const center=(8-Math.ceil((amount-shelf)/3))*.0765
        const x=-.536+center+k*.153
        const h=.415+rand(seed)*.197
        transform.position.set(x,.227+.678*shelf+h/2,.044+rand(seed+3)*.045)
        transform.scale.set(.122+.025*rand(seed+125),h,.435+rand(seed+9)*.06)
        transform.updateMatrix()
        obj.setMatrixAt(n,matrix.multiplyMatrices(base[j],transform.matrix))
        binding.setXY(n++,rand(seed+1),Number((i+unit.id)%4===0||i===0))
      }
    })
    obj.count=n
    binding.needsUpdate=obj.instanceMatrix.needsUpdate=true
  }
  return {obj,arrange}
}
export function presentationBook(){
  const {box,put,finish}=workshop()
  box(0,0,0,1.04,.043,.85,steel)
  box(0,.032,0,1.016,.016,.85,black)
  box(0,.011,.429,1.02,.013,.012,lit,1.63)
  for(const sign of [-1,1]){
    box(sign*.506,.052,0,.028,.051,.86,brass)
    box(sign*.509,.056,.41,.031,.057,.042,lit,2.33)
  }
  box(.01,.142,0,.783,.141,.674,0xf4c366,1.46)
  for(let i=0;i<11;i++) box(.01,.082+i*.012,.339,.779,.002,.004,0xffe6af,i%4===0?4:.51)
  for(const y of [.059,.222]){
    box(0,y,0,.872,.034,.723,gun)
    box(0,y,.363,.866,.008,.006,lit,1.29)
    box(0,y-.012,.363,.866,.007,.006,black)
    for(const s of [-1,1]){
      box(s*.385,y+.018,0,.008,.004,.65,brass)
      box(0,y+.018,s*.321,.78,.004,.008,brass)
    }
  }
  const spine=(r,z,len,color,glow)=>put(new T.CylinderGeometry(r,r,len,24)
    .rotateX(Math.PI/2).translate(-.414,.14,z),color,glow)
  spine(.098,0,.729,0x384456,0)
  for(const z of [-.33,-.29,-.14,.14,.29,.33]) spine(.1,z,.01,lit,.79)
  for(let i=0;i<2;i++) for(const sign of [-1,1]){
    for(const j of [-1,1]){
      box(sign*(.076-.019*i),.242,j*(.076-.019*i),.219-.053*i,.003,.009,lit,1.3,sign*j*.7854)
      box(sign*.332,.242,j*(.235+.044*i),.086,.004,.011,lit,.8,sign*j*.29)
      box(sign*(.321+.042*i),.242,j*.269,.009,.004,.084,lit,.78,sign*j*.29)
    }
  }
  for(const z of [-.26,-.23,.23,.26]) spine(.1,z,.0025,lit,1.2)
  put(new T.TorusGeometry(.072,.006,7,12).rotateX(Math.PI/2).translate(0,.243,0),lit,1.16)
  put(new T.TorusGeometry(.109,.004,7,8).rotateX(Math.PI/2).translate(0,.242,0),lit,.92)
  for(const z of [-.318,.318])box(0,.241,z,.765,.003,.004,lit,.97)
  return finish()
}

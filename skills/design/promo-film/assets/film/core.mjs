import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export {T}
export const pi=Math.PI, clamp=x=>Math.min(1,Math.max(0,x))
export const mix=(a,b,r)=>a+(b-a)*r
export const ease=(x,a=0,b=1)=>T.MathUtils.smootherstep(x,a,b)
export const fade=(x,a,b,c,d)=>ease(x,a,b)-ease(x,c,d)
export function path(keys,t) {
  if(t<=keys[0][0]) return keys[0].slice(1)
  const i=keys.findIndex(k=>k[0]>t)
  if(i<0)return keys.at(-1).slice(1)
  const a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0])
  const k=u*u*(3-2*u)
  return a.slice(1).map((n,j)=>mix(n,b[j+1],k))
}
export function rand(seed){
  let n=seed
  return ()=>{n=(1664525*n+1013904223)>>>0; return n/4294967296}
}
export function group(parent,x=0,y=0,z=0){
  const o=new T.Group()
  parent.add(o); o.position.set(x,y,z)
  return o
}
export const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.61,metalness:.075,...extra})
export function mesh(parent,geo,color,x=0,y=0,z=0){
  const o=new T.Mesh(geo,color.isMaterial?color:mat(color))
  o.position.set(x,y,z)
  o.castShadow=o.receiveShadow=true
  parent.add(o)
  return o
}
export function box(p,w,h,d,x,y,z,c,r=0){
  const geo=r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d)
  return mesh(p,geo,c,x,y,z)
}
export const cyl=(p,rt,rb,h,x,y,z,c,n=32)=>mesh(p,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z)
export const ball=(p,r,x,y,z,c)=>mesh(p,new T.SphereGeometry(r,24,16),c,x,y,z)
export function rod(p,a,b,r,c,n=10){
  const A=new T.Vector3(...a), B=new T.Vector3(...b)
  const center=A.clone().lerp(B,.5)
  const o=cyl(p,r,r,A.distanceTo(B),...center.toArray(),c,n)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize())
  return o
}
export function rounded(g,x,y,w,h,r,color){
  g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
}
export const font=(size,weight=600)=>`${weight} ${size}px "Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`
export function text(g,label,x,y,size,color,align='left',weight=600){
  g.font=font(size,weight);g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
  g.fillText(label,x,y)
}
export function texture(w,h,paint){
  const paper=document.createElement('canvas')
  paper.width=w;paper.height=h
  paint(paper.getContext('2d'),w,h)
  const map=new T.CanvasTexture(paper)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}
export function face(p,w,h,x,y,z,draw,px=768){
  const map=texture(px,Math.round(px*h/w),draw)
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  const obj=mesh(p,new T.PlaneGeometry(w,h),material,x,y,z)
  obj.castShadow=obj.receiveShadow=false
  return obj
}
export function label(p,w,h,x,y,z,txt,color,size=.72,wg=700){
  return face(p,w,h,x,y,z,(g,a,b)=>text(g,txt,a/2,b*.53,b*size,color,'center',wg),512)
}
export function photo(scene,aim,from,angle=35){
  const cam=new T.PerspectiveCamera(angle,16/9,.04,200)
  cam.position.set(...from)
  cam.lookAt(...aim)
  cam.updateMatrixWorld()
  return cam
}
export function view(scene,keys,beat,sec){
  const [x,y,z,a,b,c,f]=path(keys,beat)
  return photo(scene,[a,b,c],[x+.032*Math.sin(sec*.6),y+.027*Math.cos(sec*.5),z],f)
}
export function sun(scene,x,y,z,span,tint,sky,ground){
  const key=new T.DirectionalLight(tint,2.58)
  key.position.set(x,y,z);key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  key.shadow.bias=-.00028;key.shadow.normalBias=.018
  Object.assign(key.shadow.camera,{near:.2,far:70,top:span,bottom:-span,left:-span,right:span})
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key)
  const fill=new T.HemisphereLight(sky,ground,1.94)
  scene.add(fill)
  return {key,fill}
}
export function sky(top,mid,bottom){
  return texture(16,1024,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,top);grad.addColorStop(.57,mid);grad.addColorStop(1,bottom)
    g.fillStyle=grad;g.fillRect(0,0,w,h)
  })
}
export function checkOrder(lines,expected){
  if(lines.map(l=>l.scene).join(' ')!==expected)throw Error('镜头顺序与美术脚本不一致，需同步修改场景实现')
}
export function planeShadow(parent,w,h,x,y,z){
  const o=face(parent,w,h,x,y,z,(g,a,b)=>{
    g.scale(a,b)
    const grad=g.createRadialGradient(.5,.5,.01,.5,.5,.5)
    grad.addColorStop(0,'#170d09ae');grad.addColorStop(1,'#170d0900')
    g.fillStyle=grad;g.fillRect(0,0,1,1)
  },128)
  o.rotation.x=-Math.PI/2
  return o
}

import * as T from 'three'
import {zones,seats,lampSites,rotate} from './layout.js'

export const library={x:13.31,z:-15.9,scale:.349,heading:-.171}
export const shelfAngle=i=>(9.5-i)*.033
export const shelfRadius=1.509/.033
export function shelfPoint(i,lateral=0,depth=0){
  const a=shelfAngle(i),r=shelfRadius-depth
  return [lateral*Math.cos(a)-r*Math.sin(a),shelfRadius-r*Math.cos(a)-lateral*Math.sin(a)]
}
export const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n))
export const lerp=(a,b,t)=>a+(b-a)*t
export const ease=t=>t*t*t*(10+t*(6*t-15))
const blend=(x,a,b)=>ease(clamp((x-a)/(b-a)))
export const rand=n=>Math.abs(Math.sin(n*18.793+1.028)*32904.813)%1
export function height(x,z){
  const d=Math.hypot(x,z)
  const back=blend(-z,3,20)
  const right=blend(Math.abs(x),7,20)
  const amp=.29+back*.59+right*.63
  const u=x+.61*Math.sin(.64*z)+.9*Math.sin(.47*x-.23*z)
  const v=z+.32*Math.sin(.88*x+.34*z)
  let h=amp*(.57*Math.sin(.6*u+.21*v)+.31*Math.cos(.32*u-.69*v)+.22*Math.sin(.59*v-.89*u))
  h+=.084*Math.cos(1.08*u+.89*v)+back*1.15+right*.55
  h*=blend(d,3.1,5.5)
  for(const [cx,cz] of zones){
    const dist=(x-cx)**2+(z-cz)**2
    if(dist<17) h=lerp(.15+Math.max(0,-cz-3)*.11,h,.26+.74*blend(dist,4.2,17))
  }
  for(const [cx,cz] of lampSites){
    const dist=(x-cx)**2+(z-cz)**2
    if(dist<6)h=lerp(.08,h,blend(dist,1,6))
  }
  const [a,b]=rotate(x-library.x,z-library.z,-library.heading)
  return lerp(1.36,h,blend(Math.hypot(a*.53,b),3.81,6.73))
}
export const wells=seats.map(({x,z})=>new T.Vector3(x,height(x,z),z))

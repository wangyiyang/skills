import * as T from 'three'
import {skills} from '../../shared/cockpit.js'
import {zones,mains,seats,lampSites,rotate,groupAt,skillAt} from './layout.js'
import {library,shelfPoint,clamp,lerp} from './terrain.js'

export const hubs=zones.map(([x,z])=>[x,z])
const terminals=seats.map(({x,z})=>[x,z])
function port(angle){
  const a=angle*Math.PI/180
  return [3.36*Math.cos(a),3.36*Math.sin(a)]
}
function libraryDock(){
  const [x,z]=rotate(...shelfPoint(0,-.28,.91),library.heading)
  return [library.x+x*library.scale,library.z+z*library.scale]
}
export const dock=libraryDock()

const none=-2 // 不属于任何一组，选中组时不跟着变亮
const hubAt=site=>hubs[groupAt(site)]
const padAt=(site,pad)=>terminals[skillAt(site,pad)]
const colorOf=site=>groupAt(site)<0?none:groupAt(site)

// 每段的端点都引用实体坐标，镜头近看时接缝藏在底座下。
function network(){
  const edges=[]
  // 任一端的组或技能不存在，这段路就不修，避免断头
  function add(kind,id,from,via,to){
    if(from&&to)edges.push({kind,id,from,via,to})
  }
  mains.forEach(({port:angle,via,site},id)=>{
    const [x,z]=hubs[id]
    add('main',id,port(angle),via,hubs[id])
    seats.forEach(({pad},i)=>{
      if(skills[i].group!==id)return
      const dest=terminals[i],dx=dest[0]-x,dz=dest[1]-z
      const bend=(site%2===0?1:-1)*(pad===3?0:.023)
      add('spur',id,hubs[id],[[x+.57*dx+bend*dz,z+.57*dz-bend*dx]],dest)
    })
  })
  const [left,right]=lampSites
  add('feed',colorOf(1),port(115),[[-2.05,4.45],[-2.94,5.83],[-3.49,7.68]],left)
  add('arc',colorOf(1),left,[[-6.48,8.02],[-6.34,6.06]],hubAt(1))
  add('bridge',none,left,[[-2.11,8.94],[-1.66,7.38],[-.95,6.57]],padAt(5,0))
  add('arc',colorOf(5),right,[[.87,9.67],[.16,8.49],[.6,7.59]],hubAt(5))
  add('bridge',none,right,[[3.87,11.42],[6.53,9.24],[6.13,8.14]],padAt(5,4))
  add('outer',none,hubAt(4),[[9.481,.118],[9.89,2.16],[6.57,4.98],[4.17,6.23]],hubAt(5))
  add('outer',none,hubAt(0),[[-11.15,-1.72],[-11.23,.41],[-8.95,2.23]],hubAt(1))
  add('rim',none,padAt(0,2),[[-9.84,-9.48],[-9.04,-11.87]],padAt(2,0))
  add('rim',none,padAt(3,4),[[9.44,-6.33],[9.73,-5.07]],padAt(4,2))
  add('feed',none,port(271),[[.23,-7.13],[1.83,-11.08],[5.61,-12.95],[7.14,-14.98]],dock)
  return edges
}
const smooth=x=>{const q=clamp(x);return q*q*(3-2*q)}
function halfWidth({kind,to},d,left){
  if(kind==='spur')return .092+.031*smooth(d/1.16)*smooth(left/1.05)-.026*smooth(1-left/.57)
  const wide={main:.345,feed:.33,arc:.295,bridge:.277,outer:.197,rim:.155}[kind]
  const start=kind==='main'||kind==='feed'?1:smooth((d-.36)/1.86)
  const end=smooth((left-.35)/Math.min(to===hubAt(0)?3.98:2.48,(d+left)*.77))
  return lerp(.097,wide,Math.min(start,end))
}
function sample(edge){
  const {from,via,to}=edge
  const anchors=[from,...via,to].map(([x,z])=>new T.Vector3(x,0,z))
  const spline=new T.CatmullRomCurve3(anchors)
  const length=spline.getLength(),count=Math.ceil(length/.05)
  const points=spline.getSpacedPoints(count)
  const rows=points.map(({x,z},i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(count,i+1)]
    const dx=next.x-prev.x,dz=next.z-prev.z,len=Math.hypot(dx,dz)
    const d=length*i/count
    const width=halfWidth(edge,d,length-d)
    const approach=terminals.includes(from)?d:Infinity
    const exit=terminals.includes(to)?length-d:Infinity
    const lift=to===dock?.18+.82*smooth((length-d-.24)/.69):.19+.81*smooth((Math.min(approach,exit)-.1)/.55)
    return {x,z,nx:dz/len,nz:-dx/len,width,d,lift}
  })
  return {...edge,length,rows}
}
export const roads=network().map(sample)
export const inletEdges=roads.filter(({kind})=>kind==='main'||kind==='feed')

export function itinerary(index){
  if(index===null)return [roads.findIndex(r=>r.to===dock),-1,1]
  const branch=roads.findIndex(r=>r.kind==='spur'&&r.to===terminals[index])
  if(branch<0)throw Error('没有对应技能的支路')
  const main=roads.findIndex(r=>r.kind==='main'&&r.to===roads[branch].from)
  return [main,branch,roads[main].length/(roads[main].length+roads[branch].length)]
}
// 路面和车流按同一段行程计算脉冲，经过分岔口时速度不变。
export const delivery=`
uniform vec3 trip;
uniform float surge;
float arrival(float route,float u){
  if(abs(route-trip.x)<.15)return abs(surge-u*trip.z);
  if(abs(route-trip.y)<.15)return abs(surge-mix(trip.z,1.,u));
  return 2.;
}`

import {lampSites} from './layout.js'
import {height,wells,lerp,clamp} from './terrain.js'
import {roads,hubs} from './routes.js'

const smooth=x=>x*x*(3-2*x)
const beds=new Map()
// 网格顶点坐标为 (i/5, j/5-.1)，索引与地形网格一一对应。
function paint(x,z,inner,margin,level,foundation=false){
  const radius=inner+margin
  for(let i=Math.ceil((x-radius)*5);i<=(x+radius)*5;i++){
    for(let j=Math.ceil((z-radius)*5+.5);j<=(z+radius)*5+.5;j++){
      const distance=Math.hypot(i*.2-x,j*.2-.1-z)
      if(distance>=radius)continue
      const key=i+500*j
      let cell=beds.get(key)
      if(!cell){
        cell={sum:0,weight:0,strength:0,pad:0,y:0}
        beds.set(key,cell)
      }
      const s=1-smooth(clamp((distance-inner)/margin))
      if(foundation){
        if(s>cell.pad){cell.pad=s;cell.y=level}
      }else{
        const w=s*s/(.019+distance*distance)
        cell.sum+=level*w
        cell.weight+=w
        cell.strength=Math.max(cell.strength,s)
      }
    }
  }
}
// 先按弧长设置纵坡，再在路肩平滑接回原地形。平台拥有最高优先级。
for(const {from,to,rows,length,kind} of roads){
  const a=height(...from),b=height(...to)
  for(let i=0;i<rows.length;i+=2){
    const {x,z,d,width}=rows[i]
    const t=d/length
    const approach=kind==='main'?Math.min(1.54,length*.29):0
    const grade=lerp(a,b,smooth(clamp(d/(length-approach))))
    const level=lerp(grade,height(x,z),.114*Math.sin(Math.PI*t)**2)
    paint(x,z,width+.17,1.03,level)
  }
}
for(const [x,z] of hubs)paint(x,z,.61,.51,height(x,z),true)
for(const p of wells)paint(p.x,p.z,.69,.48,p.y,true)
for(const [x,z] of lampSites)paint(x,z,.99,.76,height(x,z),true)
const levels=new Map()
for(const [key,cell] of beds){
  const j=Math.round(key/500),i=key-j*500
  const original=height(i*.2,j*.2-.1)
  const road=cell.weight?lerp(original,cell.sum/cell.weight,cell.strength):original
  const pad=cell.pad**(1+1.6*cell.strength)
  levels.set(key,lerp(road,cell.y,pad))
}
beds.clear()
export function gridHeight(i,j){
  return levels.get(i+500*j)??height(i*.2,j*.2-.1)
}
export function surfaceAt(x,z){
  const i=Math.floor(x*5),j=Math.floor(z*5+.5)
  const u=x*5-i,v=z*5+.5-j
  const b=gridHeight(i+1,j),c=gridHeight(i,j+1)
  if(u+v<=1)return gridHeight(i,j)*(1-u-v)+b*u+c*v
  return gridHeight(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u)
}

export function pointOnLane({x,z,nx,nz,width,lift},lane){
  const X=x+nx*lane*width,Z=z+nz*lane*width
  const skirt=smooth(clamp((Math.abs(lane)-.73)/.27))
  const crown=lerp(.022+.007*(1-lane*lane),.005,skirt)
  return [X,surfaceAt(X,Z)+crown*lift,Z]
}

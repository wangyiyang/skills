import {el} from './ui.js'
import {state,skills,members,comma,two,groups,statusName,sum,totals,units} from './data.js'
import {flags} from './layout.js'
import {wells,clamp} from './terrain.js'
import {hubs,roads} from './routes.js'
import {surfaceAt,pointOnLane} from './surface.js'

let places=[],marks=[],points=[],metrics
function measure(){
  const crumb=el('crumb').getBoundingClientRect()
  metrics={top:el('summary').getBoundingClientRect().bottom,
    end:el('sheet').getBoundingClientRect().left,crumb}
  for(const item of marks){
    const node=item[0]
    node.hidden=false
    item[2]=node.offsetWidth/2
    item[3]=node.offsetHeight/2
    if(!node.style.left)node.hidden=true
  }
}
window.addEventListener('resize',measure)
export function refreshTags(){
  el('hover').hidden=true
  state.hover=null
  places=[...el('places').children]
  el('picks').innerHTML=state.group===null||state.library?'':members(state.group).map((s,index)=>{
    const selected=state.skill===s
    const label=selected?`<strong>${s.short}</strong>今日调用 <b>${comma(s.calls)}</b> 次`:two(index+1)
    return `<button class="marker ${selected?'selected':''}" data-skill="${s.id}" aria-label="${s.short}">
      <span>${label}</span><i></i></button>`
  }).join('')
  marks=[...el('picks').children].map((node,j)=>[node,members(state.group)[j]])
  marks.sort((a,b)=>Number(b[1]===state.skill)-Number(a[1]===state.skill))
  measure()
}
export function leader(node,p,x,y){
  node.style.left=x+'px'
  node.style.top=y+'px'
  const stick=node.lastElementChild.style
  stick.width=Math.hypot(p.x-x,p.y-y)+'px'
  stick.transform=`rotate(${Math.atan2(p.y-y,p.x-x)}rad)`
}
function overview(w,h){
  places.forEach((node,j)=>{
    const {skill,dx,dy}=flags[j],p=points[skill]
    const y=clamp(p.y+dy*h,h*.166,h*.7)
    const x=clamp(p.x+dx*w,.078*w,w*.92)
    leader(node,p,x,y)
  })
}

function offsetLabel(p,halfW,halfH,bounds,extra){
  const {w,h,blocks}=bounds
  const dx=halfW+w*(extra?.047:.033),dy=halfH+h*.032
  const lower=Math.max(metrics.top+h*.013+halfH,h*.18)
  const limit=metrics.end-halfW-w*.008
  const trials=[[1,-1],[-1,-1],[1,1],[-1,1],[.25,-1.92],[-.08,1.92],[1.2,0],[-1.2,0],
    [1,-2.35],[-1,-2.35],[1,2.35],[-1,2.35],[.54,2.77],[-.54,2.77],[0,-3.1],[0,3.1]]
  let best=Infinity,pos
  for(const [i,j] of trials){
    const x=clamp(p.x+i*dx,halfW+w*.015,limit),y=clamp(p.y+j*dy,lower,h*.952-halfH)
    let cost=Math.hypot(x-p.x,y-p.y)+(i<0?5:0)+(j>=0?7:0)
    for(const [cx,cy,rx,ry,weight] of blocks){
      const ox=rx+halfW+7-Math.abs(cx-x),oy=ry+halfH+6-Math.abs(cy-y)
      if(ox>0&&oy>0)cost+=(100+Math.min(ox,oy))*weight
    }
    if(cost<best){best=cost;pos=[x,y]}
  }
  blocks.push([...pos,halfW,halfH,90])
  return pos
}
const laneSamples=roads.map(({rows})=>rows.filter((_,i)=>i%4===0).map(p=>{
  const [x,y,z]=pointOnLane(p,0)
  return {x,y,z,width:p.width}
}))
function protectRoads(blocks,project,w,h){
  if(typeof state.group!=='number')return
  roads.forEach(({id,from,to},index)=>{
    const hub=hubs[state.group]
    if(state.group!==id&&hub!==from&&hub!==to)return
    for(const p of laneSamples[index]){
      const [x,y,z]=project(p)
      if(z>=1||x<0||x>w||y<0||y>h)continue
      const radius=h*p.width*.13
      blocks.push([x,y,radius,radius*.54,.39])
    }
  })
}
function focus(w,h,moving,project){
  const {left,top,width,height}=metrics.crumb
  const blocks=[[left+width/2,top+height/2,width/2,height/2,90]]
  if(!moving)protectRoads(blocks,project,w,h)
  for(const [cx,cz] of hubs){
    const cy=surfaceAt(cx,cz)+.12
    const [px,py,depth]=project({x:cx,y:cy,z:cz})
    if(depth>=1||px<0||px>w||py<0||py>h)continue
    const radius=Math.abs(project({x:cx+.54,y:cy,z:cz})[0]-px)
    blocks.push([px,py,radius,radius*.6,8])
  }
  const [x,y]=project({x:0,y:.39,z:3.44})
  const [end]=project({x:.92,y:.39,z:3.44})
  blocks.push([x,y,Math.abs(end-x),Math.abs(end-x)*.24,12])
  for(const [,s] of marks){
    const p=points[s.index],d=Math.abs(p.by-p.y)
    blocks.push([p.x,p.y,d*.22,d*.34,11],[p.bx,p.by,d*.48,d*.109,2.8])
    blocks.push([(p.x+p.bx)/2,(p.y+p.by)/2,Math.abs(p.x-p.bx)/2+d*.13,d*.5,12])
  }
  for(const [node,s,halfW,halfH] of marks){
    const p=points[s.index]
    node.hidden=moving||p.x<0||p.y<.128*h||p.y>h||p.x>metrics.end
    if(node.hidden)continue
    leader(node,p,...offsetLabel(p,halfW,halfH,{w,h,blocks},state.skill===s))
  }
}
function shelfLink(stacks,project,w,h){
  const link=el('kbLink')
  const corners=[stacks.pins[0],stacks.pins.at(-1),stacks.pins[stacks.pins.length>>1]].flat().map(project)
  const left=Math.min(...corners.map(p=>p[0])),right=Math.max(...corners.map(p=>p[0]))
  const top=Math.min(...corners.map(p=>p[1])),bottom=Math.max(...corners.map(p=>p[1]))
  link.style.left=(left-.006*w)+'px'
  link.style.top=(top-.02*h)+'px'
  link.style.width=(right-left+.013*w)+'px'
  link.style.height=(bottom-top+.04*h)+'px'
}
export function overlay({gems,stacks,project,moving}){
  const w=innerWidth,h=innerHeight
  if(state.library) return
  points=gems.tips.map((tip,i)=>{
    const [x,y]=project(tip),[bx,by]=project(wells[i])
    return {x,y,bx,by,skill:skills[i]}
  })
  if(state.group===null){
    el('places').style.visibility=moving?'hidden':'visible'
    el('kbLink').hidden=moving
    if(!moving){overview(w,h);shelfLink(stacks,project,w,h)}
  }
  else focus(w,h,moving,project)
}
export function hit(x,y){
  if(state.library) return
  let best=Infinity,skill
  for(const p of points){
    if(state.group!==null&&p.skill.group!==state.group&&p.skill.status!==state.group) continue
    const dy=p.by-p.y
    const t=clamp((y-p.y)/Math.max(1,dy))
    const d=Math.hypot(x-p.x-t*(p.bx-p.x),y-p.y-t*dy)
    if(d<best&&d<Math.max(10,dy*.25)){best=d;skill=p.skill}
  }
  return skill
}
export function hover(s,x,y){
  const tip=el('hover')
  state.hover=s?.index??null
  el('scene').style.cursor=s?'pointer':''
  tip.hidden=!s
  if(!s) return
  tip.innerHTML=`${groups[s.group].name} · ${s.short}<br>${statusName[s.status]}　今日调用 <b>${comma(s.calls)}</b> 次`
  tip.style.left=clamp(x+17,14,innerWidth-tip.offsetWidth-18)+'px'
  tip.style.top=clamp(y+14,10,innerHeight-tip.offsetHeight-18)+'px'
}
export function overviewHint(event){
  const item=event.target.closest('.place,#kbLink')
  if(!item)return
  const tip=el('hover')
  tip.hidden=false
  if(item.id==='kbLink'){
    tip.innerHTML='知识库 · '+units.length+' 个单位'+(totals.hasToday?'<br>今日新增 <b>'+comma(sum(units,'todayItems'))+'</b> 条知识':'')
  }else{
    const rows=members(Number(item.dataset.group))
    const busy=rows.filter(s=>s.status==='busy').length
    const alert=rows.filter(s=>s.status==='warn').length
    const counts=[alert?'告警 '+alert:'',busy?'高负载 '+busy:''].filter(Boolean)
    tip.innerHTML=rows.length+' 项技能　今日调用 <b>'+comma(sum(rows,'calls'))+'</b> 次<br>'+(counts.join('　')||'全部运行正常')
  }
  const r=item.getBoundingClientRect()
  tip.style.left=clamp((r.left+r.right-tip.offsetWidth)/2,10,innerWidth-tip.offsetWidth-10)+'px'
  tip.style.top=(r.top-tip.offsetHeight>metrics.top+6?r.top-9-tip.offsetHeight:r.bottom+9)+'px'
}

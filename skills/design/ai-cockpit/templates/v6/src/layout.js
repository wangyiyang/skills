import {groups,skills} from '../../shared/cockpit.js'

// 六个固定方位。zone 是平面坐标和朝向，port 是主路离开中央枢纽的角度，via 是主路途经点，
// flag 是组名标签指向的台位，以及标签的横、纵偏移（占画面的比例）
const sites=[
  {zone:[-8.66,-4.11,.03],port:198,via:[[-4.74,-1.65],[-6.38,-3.332]],flag:[1,.013,-.084]},
  {zone:[-5.28,3.72,.37],port:152,via:[[-3.961,2.084]],flag:[1,.009,-.086]},
  {zone:[-4.78,-13.11,.13],port:244,via:[[-3.12,-6.1],[-3.17,-8.25],[-4.01,-11.04]],flag:[5,-.018,-.076]},
  {zone:[5.27,-7.65,-.14],port:292,via:[[2.17,-5.46],[3.47,-6.69]],flag:[2,.018,-.077]},
  {zone:[7.97,-1.2,-.4],port:355,via:[[4.72,-.34],[6.14,-.85]],flag:[3,.035,-.062]},
  {zone:[2.28,6.77,-.196],port:63,via:[[1.74,4.1],[1.43,5.21]],flag:[4,.054,-.081]}
]
// 每个方位的六个台位，相对组中心
const pads=[[-2.26,.05],[-.66,1.9],[.058,-2.66],[1.61,-2.08],[2.39,-.1],[1.47,1.41]]
// 不足六组时，选环绕中央枢纽夹角最均匀的方位
const spread={2:[1,4],3:[0,3,5],4:[1,2,4,5],5:[0,1,3,4,5],6:[0,1,2,3,4,5]}[groups.length]

export function rotate(x,z,a){
  const c=Math.cos(a),s=Math.sin(a)
  return [x*c+z*s,z*c-x*s]
}
const turn=Math.PI*2
function unevenness(angles){
  const sorted=angles.map(a=>(a+turn*2)%turn).sort((a,b)=>a-b)
  return sorted.reduce((n,a,i)=>n+(i?a-sorted[i-1]:a+turn-sorted.at(-1))**2,0)
}
// 不足六项时从原有台位里挑，支路不会交叉，坡度也不变。主路算作一根辐条，技能分布在其余方向
function choosePads({zone:[x,z,heading],via},count){
  const [ex,ez]=via.at(-1)
  const entry=Math.atan2(ez-z,ex-x)+heading
  let best=Infinity,chosen
  for(let mask=1;mask<64;mask++){
    const picked=pads.map((_,i)=>i).filter(i=>mask>>i&1)
    if(picked.length!==count)continue
    const score=unevenness([entry,...picked.map(i=>Math.atan2(pads[i][1],pads[i][0]))])
    if(score<best){best=score;chosen=picked}
  }
  return chosen
}
const used=groups.map(({index})=>{
  const site=sites[spread[index]]
  return {...site,pads:choosePads(site,skills.filter(s=>s.group===index).length)}
})
export const zones=used.map(({zone})=>zone)
export const mains=used.map(({port,via},i)=>({port,via,site:spread[i]}))
// 各技能的平面坐标，顺序与 skills 一致
export const seats=skills.map(({group,slot})=>{
  const {zone:[x,z,heading],pads:chosen}=used[group],pad=chosen[slot]
  const [dx,dz]=rotate(...pads[pad],heading)
  return {pad,x:x+dx,z:z+dz}
})
// 方位没有用到、台位空着时返回 -1
export const groupAt=site=>spread.indexOf(site)
export const skillAt=(site,pad)=>skills.findIndex((s,i)=>s.group===groupAt(site)&&seats[i].pad===pad)
// 组名标签指向的技能。首选台位空着时换成最近的一个
export const flags=used.map(({flag:[pad,dx,dy],pads:chosen},group)=>{
  const away=i=>Math.hypot(pads[i][0]-pads[pad][0],pads[i][1]-pads[pad][1])
  const nearest=chosen.reduce((a,b)=>away(b)<away(a)?b:a)
  return {skill:skillAt(spread[group],nearest),dx,dy}
})
// 两盏路灯给场边的道路收尾。右侧这盏挨着正前方的组，那组空着就不立
export const lampSites=[[-4.18,10.71],...groupAt(5)<0?[]:[[1.98,12.06]]]

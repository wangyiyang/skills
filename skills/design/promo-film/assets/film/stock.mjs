import {T,ease as e,path,view,text,checkOrder,rounded,fade,font} from './core.mjs'
import {yard,crate} from './warehouse.mjs'
import {guide} from './assistant.mjs'

const angles=[
 [0,5.6,8.21,14.83,-3.08,.56,.05,40],
 [1,1.88,9.1,12.58,-1.81,.693,-.12,39],
 [1.66,-.86,6.92,8.86,-1.06,1.51,-1.24,36],
 [2.11,-2.12,9.73,8.66,-1.25,1.12,-.02,39],
 [2.75,-1.99,10.26,8.86,-.45,.31,.14,39],
 [3.53,6.93,4.52,3.46,3.63,1.14,-1.73,38],
 [4,4.34,6.93,8.18,.316,.633,.353,39],
 [4.69,1.16,10.4,8.33,-1.35,1.2,1.433,37],
 [5.72,.4,6.12,9.27,-1.91,1.21,1.12,38],
 [6.36,3.1,10.41,15.63,3.25,.44,1.02,40],
 [7.31,9.85,5.44,9.18,11.9,1.55,2.016,37],
 [8.23,10.58,4.62,9.26,11.92,1.65,2.03,37],
 [9,7.735,9.168,12.636,5.38,1.41,1.09,42],
 [9.8,4.755,8.7,13,5.396,1.27,1.5,40],
 [10,8.8,5.44,10.381,11.58,1.53,2.08,38],
 [10.31,8.92,4.98,9.64,11.55,1.69,2.38,37],
 [10.84,-1.75,5.6,9.45,-1.126,1.45,1.6,38],
 [11.07,-3.65,6,9.42,-1.95,1.36,1.8,38],
 [11.41,-8.48,5.42,9.67,-4.83,1.47,1.72,39],
 [12,-23,4.5,10.23,-19.631,1.144,1.52,40]
]
const botPath=[
 [0,-5.1,3.63,-1.2],[1,2.1,3.66,.33],[1.57,3.54,2.7,-1.38],
 [2.61,3.37,2.82,-.39],[3.57,1.15,2.14,-.46],[4.35,2.59,2.77,2.54],
 [5.61,1.83,2.67,1.93],[6.41,6.77,4.04,1.11],[7.25,13.49,2.68,2.84],
 [8.43,13.94,2.69,2.34],[9.14,8.33,3.32,1.08],[9.67,9.11,3.12,.55],[10,14.17,2.74,2.21],
 [10.305,14.27,2.79,2.27],[10.86,1.53,2.55,2.27],[11.41,.3,2.69,2.07],[12,2.78,2.69,2.25]
]
function validate(data){
  const {total,reserved,pending,order}=data
  if(![total,reserved,pending,order].every(Number.isInteger)||reserved<1||reserved>5||pending<1||pending>2||
      order<2||order>6||total-reserved-pending!==order-1)
    throw Error('可配置 1–5 预留、1–2 待验、2–6 需求，差额必须为 1。其他情节请重设货位')
}
const colors=['#226ed2','#efa436','#11b6a3','#b6c5c9'].map(c=>new T.Color(c))
function pallet(item,index,s,travel,info){
  const {o,ink,shadow}=item
  const booked=index<info.reserved, held=index>=info.reserved&&index<info.reserved+info.pending
  const a=index-info.reserved-info.pending
  const hi=booked?e(s,1.05+.085*index,1.26+.085*index):held?e(s,3.1,3.4):e(s,3.89,4.38)
  ink.color.lerpColors(colors[3],colors[booked?0:held?1:2],hi)
  const rise=booked?fade(s,1.04+index*.08,1.33+index*.08,1.77,2.1):
    held?fade(s,3.2,3.48,3.8,4.04):fade(s,4.08+.066*a,4.33+.066*a,4.6,4.94)
  const x=booked?-4.49+1.68*index:held?3.41+(index-info.reserved)*1.3:-3.58+1.535*(a%3)+travel
  const z=booked||held?-2.07:a<3?.79:2.38
  const y=booked||held?.162:.823
  o.position.set(x,y+rise*.524,z)
  shadow.position.set(x,y+.009,z)
  shadow.material.opacity=.95-.52*rise
}
function display(g,s,words,at,x,y,accent){
  g.save()
  const a=fade(s,at[0],at[0]+.12,at[1]-.09,at[1])
  if(a<=0){g.restore();return}
  g.globalAlpha=a
  const top=y+22*(1-a)
  g.font=font(46,700)
  const w=Math.ceil(g.measureText(words).width)+88
  rounded(g,x,top,w,95,17,'#041326e6')
  rounded(g,x+24,top+25,7,45,4,accent)
  text(g,words,x+54,top+51,46,'#fff')
  g.restore()
}
function annotate(g,s,doc){
  const {total,reserved,pending,order}=doc.data
  const free=total-reserved-pending
  const a=1-e(s,.53,.72)
  if(a){
    g.save();g.globalAlpha=a
    const grad=g.createLinearGradient(0,0,930,0)
    grad.addColorStop(0,'#05152bfa');grad.addColorStop(.49,'#061931e8');grad.addColorStop(1,'#05152b00')
    g.fillStyle=grad;g.fillRect(0,0,950,1080)
    text(g,doc.data.site+'   /   库存问答',114,290,37,'#8aece0')
    text(g,doc.title.slice(0,Math.ceil(doc.title.length/2)),102,443,141,'#fbfbec','left',760)
    text(g,doc.title.slice(Math.ceil(doc.title.length/2)),102,620,138,'#ffb660','left',760)
    g.restore()
  }
  const mint='#3de8c7',amber='#ffbe60'
  display(g,s,`在库 ${total} 箱     需求 ${order} 箱`,[.67,1.03],96,97,mint)
  display(g,s,`其他订单已预留 ${reserved} 箱`,[1.08,1.98],96,97,'#598dff')
  display(g,s,`剩下 ${total-reserved} 箱，都能发吗？`,[2,2.9],96,97,amber)
  display(g,s,`待验收 ${pending} 箱`,[3.1,3.92],96,97,amber)
  display(g,s,`可用  ${total} − ${reserved} − ${pending} = ${free} 箱`,[4.07,5.05],96,97,mint)
  display(g,s,'待补 1 箱',[5.05,6.01],96,97,amber)
  display(g,s,doc.data.source+'有货     '+doc.data.sku+' × 1',[7.09,8.86],96,97,mint)
  display(g,s,'调拨申请  ·  待确认',[9.11,10],96,97,amber)
  display(g,s,doc.data.source+'已确认',[10,10.72],96,97,mint)
  display(g,s,`${order} / ${order}     齐套发车`,[10.85,12.16],96,97,mint)
}
export function makeStock(doc,renderer){
  checkOrder(doc.lines,'puzzle reserved enough inbound count short search east route request approved depart')
  validate(doc.data)
  const {scene,deckLights,cab}=yard(doc.data)
  const {reserved,pending,order}=doc.data
  const titles=Array(reserved).fill('锁').concat(Array(pending).fill('验'),
    Array.from({length:order-1},(_,i)=>'0'+(i+1)))
  const items=titles.map(k=>crate(scene,k,doc.data.sku))
  const last=crate(scene,'0'+order,doc.data.sku)
  const target=-3.58+1.535*((order-1)%3), row=order>3?2.38:.79
  const bot=guide(scene)
  return (g,t,s,v,line)=>{
    const travel=-17*e(s,11.2,12.15)
    cab.position.x=travel
    items.forEach((item,i)=>pallet(item,i,s,travel,doc.data))
    const transit=e(s,10.305,10.86)
    last.o.position.set(11.55+(target-11.55)*transit+travel,.823,2.38+(row-2.38)*transit)
    last.shadow.position.copy(last.o.position);last.shadow.position.y=.832
    last.ink.color.copy(colors[2])
    deckLights.forEach((lamp,i)=>{lamp.visible=s>8&&s<10.89&&(i+Math.floor(t*7))%6<3})
    const camera=view(scene,angles,s,t)
    const pos=new T.Vector3(...path(botPath,s)).project(camera)
    pos.x=Math.min(pos.x,.799 + 1.35*e(s,11.42,11.72))
    pos.y=Math.min(pos.y,.435)
    bot(camera,pos.unproject(camera).toArray(),t,line.role===doc.lines[1].role?v:0,.782)
    renderer.render(scene,camera)
    g.drawImage(renderer.domElement,0,0,1920,1080)
    annotate(g,s,doc)
  }
}

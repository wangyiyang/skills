import {aircraft} from './drone.mjs'
import {pi,path,ease as e,fade,rounded,view,text,checkOrder} from './core.mjs'
import {buildField} from './field.mjs'
import {kit} from './props.mjs'

const angles=[
 [0,-5.6,4.5,10.7,-2.14,4.27,0,44],[1.2,-1,3.15,8.75,-1.61,3.48,0,44],
 [3,2.84,1.76,8.33,-.46,2.8,0,35],[5,3.88,2.08,7.5,.15,3.25,0,35],
 [7.3,.05,1.6,6.9,.01,2.1,0,42],[8.45,.04,1.57,1.81,.005,1.53,.27,39],
 [9.3,-.04,1.53,1.68,0,1.53,.29,40],[10.3,-.7,2.17,6.83,-1.03,2.7,0,45],
 [11.45,0,1.52,1.7,0,1.53,.3,40],[12,.01,1.52,1.73,0,1.52,.32,40],
 [12.77,-1.2,2.35,9.31,-1.51,3.5,0,44],[13,-2,3.12,9.96,-1.54,3.7,0,44]
]
function board(k,s,t){
  const reveal=e(s,.92,1.48), both=e(s,1.86,2.33)
  const folding=e(s,7.56,8.11)
  const revisit=fade(s,8.90,9.46,10.55,11.05)
  const exit=e(s,11.87,12.29)
  const open=Math.max(reveal-folding,revisit,exit)
  const big=fade(s,3.42,4.18,4.92,5.43)
  k.form.position.set(-.63-1.48*both-7.42*big-.013*exit,-6.54*(1-open)+.17+.076*Math.sin(t),.18)
  k.form.rotation.set(-.06-.55*(1-open),.16-.05*both,-.09+.15*both)
  k.form.scale.setScalar(1-.12*exit)
  const states=[fade(s,2.69,2.87,3.2,3.32),fade(s,3.32,3.47,4.41,4.58),
    fade(s,4.61,4.75,6.87,7.07),fade(s,8.97,9.31,10.65,10.93),e(s,12.33,12.58)]
  k.stamps.forEach((o,i)=>{
    const v=states[i];o.visible=v>0
    o.scale.setScalar(v*(1+.15*Math.sin(pi*v)))
    o.rotation.z=.14
  })
  const appear=both-folding
  k.shots[0].visible=s<8;k.shots[1].visible=s>=8
  k.print.visible=appear>0||exit>0
  if(exit>0)k.print.scale.setScalar(.88)
  else k.print.scale.setScalar(1)
  k.print.position.set(2.04-2.04*big+6.6*(1-appear-exit),.2+.06*Math.cos(t*1.16),.57+2.35*big)
  k.print.rotation.set(.055,.06*big-.1,-.095+.103*big+.5*(1-appear-exit))
  const uncover=e(s,4.14,4.66)
  k.mask.position.set(-.92-4.6*uncover,.285+3.85*uncover,.08+1.3*uncover)
  k.mask.rotation.z=uncover*.6
  k.mask.visible=uncover<1
  return open
}
function point(k,s){
  const [x,y,z,r]=path([[1.13,7,3,1,-1],[1.82,1.92,-.46,1,-.85],[2.16,1.05,-.5,1,-1.1],
    [2.6,.4,-.4,1,-.91],[2.73,.1,-.68,.78,-1.06],[2.92,.65,.15,1,-.85],
    [3.25,.54,1.19,1.2,-.72],[3.6,4.23,6,1,-.23],
    [5.4,6.5,-2.6,1,-2.16],[5.91,3.77,-1.65,1.42,-2.14],[6.82,-.72,-1.55,1.21,-2.16],
    [7.32,3.57,-1.61,1.46,-2.11],[7.9,6.2,-5,1,-1.94]],s)
  k.pencil.position.set(x,y,z);k.pencil.rotation.set(-.31,.04,r)
}
function glass(g,s){
  const show=fade(s,8.08,8.39,8.98,9.2)+fade(s,11,11.25,11.84,12.02)
  if(!show)return
  g.save();g.globalAlpha=show
  const unclear=1-e(s,11.46,11.70)
  const mist=g.createRadialGradient(636,536,27,636,536,504)
  mist.addColorStop(0,'#cfe3ee');mist.addColorStop(.51,'#c9e0ec');mist.addColorStop(1,'#c4dfed00')
  g.fillStyle=mist;g.globalAlpha=show*unclear;g.fillRect(0,0,1920,1080)
  g.globalAlpha=show;g.strokeStyle='#fff';g.lineWidth=6
  for(let i of [-1,1])for(let j of [-1,1]){
    g.beginPath();g.moveTo(960+357*i,532+173*j);g.lineTo(960+357*i,532+239*j)
    g.lineTo(960+287*i,532+239*j);g.stroke()
  }
  const accent=unclear>.4?'#78451b':'#09604e'
  rounded(g,779,152,362,71,35,accent)
  text(g,unclear>.4?'请核对完整编号':'编号清晰',960,190,34,'#fff','center')
  g.restore()
}
function copy(g,s,data){
  const a=1-e(s,.83,1.13)
  if(a){
    g.save();g.globalAlpha=a
    const glow=g.createLinearGradient(0,0,965,0)
    glow.addColorStop(0,'#f0fbffc9');glow.addColorStop(.5,'#eaf9ff85');glow.addColorStop(.97,'#f3faff00')
    g.fillStyle=glow;g.fillRect(0,0,960,1080)
    const ink='#103b50'
    rounded(g,132,293,91,9,4,'#e55f33')
    text(g,data.data.site+'    /    巡检助手手记',132,354,34,ink,'left',600)
    text(g,data.title,122,491,121,ink,'left',780)
    g.restore()
  }
  const b=fade(s,9.16,9.57,10.6,10.94)
  if(b){
    g.save();g.globalAlpha=b
    rounded(g,1032,313,634,281,31,'#082f46ed')
    text(g,'给现场师傅',1086,374,32,'#a1dfce')
    text(g,s<10?'工单待核对':'请补拍完整编号',1086,469,62,'#fff')
    rounded(g,1088,539,492*e(s,9.48,10.4),6,3,'#6ad9ba');g.restore()
  }
}
export function makeWind(data,renderer){
  checkOrder(data.lines,'ridge order snap doubt zoom reject learn rule fog hold message sun seal')
  const {target,mismatch}=data.data
  if(!/^\d\d$/.test(target)||!/^\d\d$/.test(mismatch)||target===mismatch||target[1]!==mismatch[1])
    throw Error('需要两个末位相同、首位不同的两位编号')
  const field=buildField(data.data)
  field.animate(0,0)
  const k=kit(field,renderer,data.data)
  const drone=aircraft(field.scene)
  return (g,t,s)=>{
    const fog=fade(s,7.5,8.16,10.75,11.73)
    field.animate(t,fog)
    drone(t,s)
    field.missing.visible=s>=7.58&&s<11.55
    field.main.sign.visible=!field.missing.visible
    const camera=view(field.scene,angles,s,t)
    renderer.render(field.scene,camera)
    const open=board(k,s,t)
    g.save()
    if(open>0)g.filter=`blur(${Math.ceil(open*5)}px)`
    g.drawImage(renderer.domElement,-10,-6,1940,1092)
    g.restore()
    g.fillStyle=`rgba(3,28,41,${open*.37})`;g.fillRect(0,0,1920,1080)
    g.fillStyle=`rgba(210,230,240,${fog*.20})`;g.fillRect(0,0,1920,1080)
    glass(g,s)
    if(open>0){
      point(k,s)
      const [x,y,z,aim]=path([[0,-.72,0,12.6,0],[1.8,.4,0,11.61,-.32],
        [2.64,0,0,12.54,0],[3.41,0,0,12.53,0],[4.37,.12,0,12.12,0],
        [5.8,0,0,12.84,0],[6.55,.38,.3,12.32,0],[6.97,-2.84,.35,7.56,-1.99],
        [7.29,2.08,.41,7.85,2.12],[7.72,.48,0,12.67,.13],[8.1,0,0,12.38,0],
        [10.8,-.53,.17,12.31,0],[12.33,0,0,11.85,0],[13,.22,0,12.89,0]],s)
      k.camera.position.set(x,y,z)
      k.camera.lookAt(aim,0,0)
      renderer.render(k.scene,k.camera)
      g.drawImage(renderer.domElement,0,0,1920,1080)
    }
    copy(g,s,data)
  }
}

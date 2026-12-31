import {T,pi,mat,box,cyl,ball,group,mesh,face,text,label,rounded,sun,sky,planeShadow,rod} from './core.mjs'

const iron='#203854',deck='#597789',wheat='#ffe6af',base='#113249'
const signal=new T.MeshBasicMaterial({color:'#71ffde'})
function pad(p,w,d,x,y,z,tint=deck){
  const deckBase=group(p,x,y,z)
  box(deckBase,w,.52,d,0,-.3,0,iron,.18)
  box(deckBase,w-.08,.10,d-.08,0,-.045,0,tint,.06)
  box(deckBase,w-.45,.055,d-.38,0,-.006,0,'#3e5769',.028)
  for(let k of [-1,1]){
    box(deckBase,w-.8,.055,.01,0,-.24,k*d/2,signal)
    for(let q of [-1,1])box(deckBase,.53,.36,.058,q*(w/2-.59),-.3,k*d/2,'#f3a53e',.04)
  }
  return deckBase
}
function gate(p,x,z,name){
  const o=group(p,x,0,z)
  for(const dir of [-1,1]){
    const u=2.67*dir
    box(o,.22,3.16,.29,u,1.58,0,deck,.04)
    box(o,.48,.67,.57,u,.35,0,'#f4a335',.06)
    box(o,.52,.145,.6,u,.42,0,iron)
    box(o,.045,1.82,.032,u,1.84,.151,signal)
    rod(o,[u,2,0],[u*.68,3,0],.081,deck)
  }
  box(o,6.08,.28,.52,0,3.15,0,'#e99a31',.06)
  box(o,3.54,.766,.3,0,3.12,.24,iron,.05)
  label(o,3.34,.59,0,3.12,.40,name,'#fff8dc',.69)
  box(o,5,.064,.33,0,3,0,signal)
}
function road(parent){
  const road=group(parent)
  box(road,47,.35,4.77,-2,-.084,1.6,'#263748',.122)
  for(let i=-19;i<=19;i++){
    for(let dir of [-1,1]){
      const z=1.6+dir*2.15
      box(road,.61,.018,.066,i,.112,z,'#ebe6bd')
    }
  }
  for(let z of [-.73,3.93])box(road,45,.17,.1,-2,.132,z,deck,.028)
  return road
}
function light(p,x,z,h){
  const o=group(p,x,0,z)
  cyl(o,.041,.072,h,0,h/2,0,iron,12)
  box(o,.28,.12,.81,0,h,.29,deck,.05)
  box(o,.26,.067,.68,0,h-.07,.34,signal,.023)
}
function warehouse(scene,data){
  pad(scene,11.96,8.83,-.5,0,-.12)
  pad(scene,6.75,6,11.6,0,1.1)
  road(scene)
  gate(scene,-1.15,-3.82,data.site)
  gate(scene,11.7,-1.46,data.source)
  for(let i=0;i<5;i++){
    box(scene,1.62,.12,1.68,-4.49+i*1.68,.086,-2.07,'#789ab8',.045)
    box(scene,1.4,.018,1.43,-4.49+i*1.68,.157,-2.07,'#1d435e',.014)
  }
  for(let i=0;i<2;i++){
    box(scene,1.62,.12,1.68,3.41+i*1.3,.085,-2.07,'#eaa94d',.045)
  }
  for(let i=-6;i<6;i++)box(scene,.064,.032,1.6,5.97+i*.31,.125,-2.1,wheat)
  for(let i=-4;i<=4;i++){
    const rail=box(scene,1.52,.05,.18,i*1.64,1.12,4.23,'#ffc159')
    rail.visible=i<3&&i>-4
    if(rail.visible)cyl(scene,.044,.061,1.11,i*1.64,.57,4.23,iron,10)
  }
  for(const x of [-6.2,4.98,9.18,14.2])light(scene,x,-2.95,3)
  for(const x of [-6.4,-1,4.43,8.15,14.38])light(scene,x,4.53,1)
}
function belt(scene){
  const o=group(scene)
  pad(o,12.5,1.68,7.02,.64,2.38,iron)
  for(let i=0;i<57;i++){
    const j=1.02+i*.215
    cyl(o,.088,.088,1.395,j,.717,2.38,i%3===1?'#637f8c':'#99b2b8',12).rotation.x=pi/2
  }
  for(let k of [-1,1]){
    box(o,12.24,.155,.052,7.05,.743,2.38+.76*k,'#ec9f27')
    for(let i=0;i<5;i++)box(o,.25,.77,.15,1.82+2.65*i,.38,2.38+.73*k,iron)
  }
  const active=[]
  for(let i=0;i<25;i++)active.push(box(o,.21,.12,.053,1.28+i*.49,.48,3.21,signal))
  return active
}
function truck(scene){
  const o=group(scene)
  box(o,5.02,.34,3.35,-2.05,.52,1.58,'#182637',.12)
  box(o,4.98,.136,3.27,-2.05,.745,1.58,'#e5c69a',.071)
  for(const i of [-1,1]){
    box(o,4.94,.081,.08,-2.05,.58,1.58+i*1.68,'#e08f44')
    box(o,1.72,1.12,2.98,-5.38,.867,1.58,'#e96833',.25)
    for(const j of [-3.64,-.79,-5.44]){
      cyl(o,.33,.33,.251,j,.427,1.58+1.56*i,'#101923',24).rotation.x=pi/2
      cyl(o,.18,.18,.268,j,.427,1.58+1.56*i,'#9faebe',24).rotation.x=pi/2
    }
    box(o,.09,.157,.424,-6.269,.809,1.58+i*.96,signal,.042)
  }
  box(o,1.39,.854,2.82,-5.265,1.516,1.58,'#13344d',.22)
  box(o,1.56,.22,3,-5.26,1.968,1.58,'#ff8945',.087)
  box(o,.47,.14,1.04,-5.2,2.15,1.58,'#ffbf3f',.07)
  box(o,.071,.79,.073,-5.97,1.51,1.58,deck)
  const mark=label(o,1.35,.266,-5.33,.968,3.089,'EXPRESS','#fff',.86,800)
  mark.renderOrder=1
  for(const edge of [-1,1]){
    box(o,1.4,.023,.055,-.51,.819,2.38+edge*.688,'#ffd26c')
    box(o,.055,.023,1.4,-.51+edge*.692,.819,2.38,'#ffd26c')
  }
  return o
}
export function crate(scene,index,code){
  const o=group(scene)
  const ink=mat('#4c9997',{roughness:.44})
  box(o,1.27,1.218,1.2,0,.628,0,ink,.071)
  box(o,1.309,.122,1.252,0,1.205,0,ink,.038)
  for(let d of [-1,1]){
    box(o,.113,.015,1.273,d*.454,1.269,0,'#ecc687',.004)
    box(o,.113,1.246,.024,d*.454,.639,.618,'#ebc48a',.008)
    box(o,.028,.075,.45,d*.645,.76,0,iron,.015)
    box(o,1.255,.101,1.237,0,.063,0,'#243e51',.018)
  }
  const plate=face(o,1,.962,0,1.284,0,(g,w,h)=>{
    text(g,index,w/2,h*.53,h*.55,'#fff','center',800)
  },256)
  plate.rotation.x=-pi/2
  face(o,.637,.67,0,.665,.612,(g,w,h)=>{
    rounded(g,4,4,w-8,h-8,14,'#fffbdf')
    text(g,code,w/2,h*.32,h*.255,'#163349','center',750)
    for(let j=0;j<25;j++)g.fillStyle='#193d4a',g.fillRect(29+j*8,h*.582,j%3?5:2,h*.224)
  },256)
  const shadow=planeShadow(scene,2.2,2.08,0,0,0)
  return {o,ink,shadow}
}
export function yard(data){
  const scene=new T.Scene()
  scene.background=sky('#041321','#183755','#0e213c')
  scene.fog=new T.FogExp2('#11304a',.022)
  sun(scene,-5,12,6,15,'#ffebd2','#ddeefa','#8cbedc')
  scene.add(new T.AmbientLight('#c2ebff',.3))
  warehouse(scene,data)
  const deckLights=belt(scene)
  const cab=truck(scene)
  for(let i=0;i<33;i++){
    const x=-40+i*2.53
    const h=.35+1.1*(.5+.5*Math.sin(i*.711))
    box(scene,2.39,h,1.5,x,h/2-1.78,-9.1+Math.cos(i*1.07),'#193145',.1)
    box(scene,1.99,.046,.1,x,h-1.96,-8.364+Math.cos(i*1.07),'#468091')
  }
  const grid=new T.GridHelper(90,72,'#275673','#244560')
  grid.position.y=-1.78;scene.add(grid)
  const base=box(scene,90,.5,90,0,-2.061,0,'#0c1d34')
  base.castShadow=false
  return {scene,deckLights,cab}
}

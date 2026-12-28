import * as T from 'three'
import {library,clamp,shelfRadius,shelfPoint,shelfAngle as heading} from './terrain.js'
import {workshop,steel,gun,black,lit,brass,ice} from './metal.js'
import {volumes,presentationBook} from './books.js'
import {units,sortedUnits,state,reduced} from './data.js'

const level=2.43
function slot(i){
  const [x,z]=shelfPoint(i)
  return new T.Matrix4().makeRotationY(heading(i)).setPosition(x,0,z)
}
function rim(b,margin,z,width,depth,color,glow=0){
  const w=.726-margin,h=1.139-margin,corner=.114
  for(const sign of [-1,1]){
    b.box(0,1.227+sign*h,z,2*(w-corner)+width*.41,width,depth,color,glow)
    b.box(sign*w,1.227,z,width,2*(h-corner)+width*.41,depth,color,glow)
    for(const s of [-1,1]){
      const x=sign*(w-corner/2),y=1.227+s*(h-corner/2)
      const bevel=new T.BoxGeometry(width,corner*1.422+width*.46,depth)
      b.put(bevel.rotateZ(sign*s*Math.PI*.25).translate(x,y,z),color,glow)
    }
  }
}
function cabinet(){
  const b=workshop()
  b.box(0,1.2,-.347,1.477,2.398,.213,0x010203)
  b.box(0,.056,0,1.498,.119,.98,gun)
  b.box(0,.127,0,1.48,.029,.895,steel)
  b.box(0,.057,.498,1.489,.018,.038,ice,1.62)
  b.box(0,level-.069,-.006,1.483,.129,.886,gun)
  b.box(0,level-.013,.03,1.415,.027,.778,steel)
  for(let i=0;i<3;i++){
    const y=.195+.678*i
    b.box(0,y,0,1.443,.062,.791,gun)
    b.box(0,y-.016,.399,1.421,.023,.016,brass)
    b.box(0,y+.021,.405,1.394,.009,.015,lit,1.15)
    b.box(0,y+.609,.282,1.27,.014,.173,lit,i===2?3.21:.65)
    b.box(0,y+.076,-.23,1.305,.029,.018,ice,.62)
  }
  for(const s of [-1,1]){
    b.box(.713*s,1.216,0,.079,2.218,.882,gun)
    b.box(.723*s,1.196,.448,.014,2.024,.025,steel)
    b.box(.738*s,1.222,0,.026,2.08,.793,0x050c14)
    b.box(.679*s,.168,.418,.138,.082,.136,brass)
    b.box(.679*s,.173,.491,.118,.03,.026,lit,2.24)
    b.box(.725*s,2.386,.033,.031,.041,.62,brass)
  }
  rim(b,.02,.424,.073,.098,gun)
  rim(b,.043,.481,.017,.015,steel)
  rim(b,.065,.445,.018,.022,brass)
  rim(b,.072,.468,.009,.016,0xfac277,.46)
  b.box(0,2.284,.397,1.077,.031,.092,lit,4.11)
  b.box(0,2.361,.448,1.13,.014,.031,lit,1.03)
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      b.box(.748*side,1.204,-.27+i*.109,.019,2.121,.007,steel)
    }
    b.box(.747*side,1.222,.274,.02,2.192,.021,lit,.71)
    for(let i=0;i<19;i++){
      b.box(.752*side,.255+i*.095,.154,.014,.016,.078,gun)
    }
    for(const h of [.113,.191,2.234,2.334]){
      b.box(.742*side,h,-.014,.021,.036,.91,steel)
    }
  }
  return b.finish()
}
function highlight(){
  const b=workshop()
  rim(b,.031,.491,.018,.016,lit,1.27)
  rim(b,.092,.435,.021,.033,lit,3.18)
  b.box(0,.194,.429,1.129,.023,.012,lit,3.56)
  b.box(0,2.279,.465,1.049,.049,.077,lit,3.58)
  return b.finish()
}
function walk(){
  const b=workshop()
  b.box(0,-.01,.797,1,.078,2.632,gun)
  b.box(0,.029,1.66,1,.015,.077,brass)
  b.box(0,.031,1.828,1,.01,.207,black)
  b.box(0,.036,1.773,1,.009,.015,ice,.64)
  b.box(0,.036,1.882,1,.009,.013,steel)
  b.box(0,.03,1.98,1,.012,.025,lit,1.56)
  b.box(0,.03,2.09,1,.008,.051,brass)
  // 每节做成沿圆心切分的梯形，端面相接，避免弧面拼接时重叠闪烁。
  const geo=b.finish(),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const half=(shelfRadius-p.getZ(i))*Math.tan(heading(9))
    p.setX(i,Math.sign(p.getX(i))*half)
  }
  geo.computeVertexNormals()
  return geo
}
function endCap(){
  const b=workshop()
  b.box(0,.029,.787,.052,.035,2.64,steel)
  b.box(0,.05,.785,.029,.011,2.62,brass)
  b.box(0,.058,1.824,.043,.01,.31,lit,1.38)
  b.box(0,.049,2.064,.086,.041,.083,gun)
  return b.finish()
}
function instanced(root,geo,metal,matrices){
  const parts=new T.InstancedMesh(geo,metal,matrices.length)
  matrices.forEach((m,i)=>parts.setMatrixAt(i,m))
  parts.frustumCulled=false
  root.add(parts)
  return parts
}
function makeDisplay(root,metal,slots,shared){
  const cases=instanced(root,cabinet(),metal,slots)
  const platform=instanced(root,walk(),metal,slots)
  const ends=new T.InstancedMesh(endCap(),metal,2)
  ends.frustumCulled=false
  root.add(ends)
  const items=volumes(shared,slots.length)
  root.add(items.obj)
  const mark=new T.Group()
  mark.add(new T.Mesh(highlight(),metal))
  const drawer=new T.Mesh(presentationBook(),metal)
  mark.add(drawer)
  root.add(mark)
  let rows=[],id=null,amount=0,moving=false
  function arrange(){
    rows=state.library?sortedUnits():units
    platform.count=cases.count=rows.length
    ends.setMatrixAt(0,slot(-.5))
    ends.setMatrixAt(1,slot(rows.length-.5))
    ends.instanceMatrix.needsUpdate=true
    items.arrange(rows,slots,Math.max(...units.map(u=>u.gb)))
  }
  function update(dt){
    moving=false
    const selected=rows.indexOf(state.unit)
    mark.visible=state.library&&selected!==-1
    if(!mark.visible){amount=0;return}
    if(state.unit.id!==id){id=state.unit.id;amount=0}
    mark.position.setFromMatrixPosition(slots[selected])
    mark.rotation.y=heading(selected)
    const receipt=shared.destination.value===null?shared.surge.value:2
    const arrival=Math.sin(Math.PI*clamp(receipt*.835))
    const slide=state.document!==null?1.21:1-.85*arrival
    amount+=clamp(reduced.matches?1:dt*5)*(slide-amount)
    moving=Math.abs(amount-slide)>.002||arrival>.001
    drawer.position.set(.012,.872,.126+amount*.821)
    drawer.rotation.x=.111*amount+Math.min(0,1-amount)-arrival*.23
    drawer.rotation.y=arrival*.14
  }
  return {arrange,update,rows:()=>rows,moving:()=>moving}
}
// 总览始终停在第一个书柜前。单位越少镜头越接近正对，让整排书柜占满面板左侧
function survey(count){
  const few=clamp((20-count)/16)**2
  return {view:0,distance:8.33+.45*few,turn:1.11-.58*few,offset:-.418+.06*few+.063*Math.max(0,4-count)}
}
// 选中的单位居中偏左，靠近末尾时右移，画面里始终有相邻的书柜
function closeup(index,count){
  const tail=count-index-1
  return {view:index,distance:6.56,turn:.817,offset:-.288+clamp(3-tail,0,index)*.104}
}
export function makeStacks(scene,metal,shared){
  const root=new T.Group()
  root.position.set(library.x,1.36,library.z)
  root.scale.setScalar(library.scale)
  root.rotation.y=library.heading
  scene.add(root)
  root.updateMatrixWorld(true)
  const slots=units.map((_,i)=>slot(i))
  const display=makeDisplay(root,metal,slots,shared)
  const pins=slots.map(matrix=>[new T.Vector3(0,level,.455),new T.Vector3(0,.12,.45)]
    .map(p=>p.applyMatrix4(matrix).applyMatrix4(root.matrixWorld)))
  display.arrange()
  function camera(){
    const rows=display.rows(),index=rows.indexOf(state.unit)
    const {view,distance,turn,offset}=index<0?survey(rows.length):closeup(index,rows.length)
    const p=new T.Vector3(0,1.267,.31).applyMatrix4(slots[view]).applyMatrix4(root.matrixWorld)
    return [p.x,p.y,p.z,distance*library.scale,.106,library.heading+heading(view)-turn,offset,.066,1,1]
  }
  return {...display,pins,camera}
}

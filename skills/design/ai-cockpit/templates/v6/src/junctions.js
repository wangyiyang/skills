import * as T from 'three'
import {workshop,steel,gun,black,brass,lit,ice} from './metal.js'
import {hubs,inletEdges} from './routes.js'
import {surfaceAt} from './surface.js'

function rosette(){
  const {ring,dial,finish}=workshop()
  ring(.555,-.28,.553,.326,black)
  ring(.553,.041,.048,.022,gun)
  ring(.528,.061,.01,.006,steel)
  ring(.503,.046,.028,.023,brass)
  ring(.471,.045,.025,.011,ice,.53)
  ring(.446,.045,.393,.036,gun)
  ring(.417,.081,.027,.012,steel,12,.88)
  ring(.376,.081,.009,.013,brass)
  dial(.331,.086,.012,.009,.051,48,steel)
  dial(.332,.087,.024,.013,.062,12,lit,1.32)
  ring(.281,.081,.1,.027,brass)
  ring(.272,.107,.062,.021,black)
  ring(.241,.127,.011,.005,lit,2.82)
  ring(.202,.108,.201,.031,steel)
  ring(.153,.14,.15,.005,black)
  ring(.117,.144,.113,.008,ice,1.4)
  return finish()
}
function gate(){
  const {box,finish}=workshop()
  box(0,.063,0,.665,.153,.158,gun)
  box(0,.059,.082,.572,.083,.01,black)
  box(0,.047,.091,.492,.052,.009,lit,2.21)
  box(0,.126,.093,.616,.015,.025,steel)
  for(const side of [-1,1]){
    box(side*.301,.059,.074,.062,.123,.118,brass)
    box(side*.304,.076,.13,.017,.082,.012,ice,1.47)
  }
  return finish()
}
export function junctions(scene,metal){
  const keys=new T.InstancedMesh(rosette(),metal,hubs.length)
  hubs.forEach(([x,z],i)=>{
    keys.setMatrixAt(i,new T.Matrix4().makeTranslation(x,surfaceAt(x,z),z))
  })
  const ports=new T.InstancedMesh(gate(),metal,inletEdges.length)
  inletEdges.forEach(({rows},i)=>{
    const {x,z,nx,nz}=rows.find(row=>Math.hypot(row.x,row.z)>=3.57)
    const scale=3.58/Math.hypot(x,z)
    ports.setMatrixAt(i,new T.Matrix4().makeRotationY(Math.atan2(-nz,nx)).setPosition(x*scale,0,z*scale))
  })
  scene.add(keys,ports)
}

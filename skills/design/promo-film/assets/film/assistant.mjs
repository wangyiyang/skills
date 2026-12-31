import {T,group,ball,box,cyl,label,rod,mat,pi} from './core.mjs'
export function guide(parent){
  const p=group(parent)
  const shell=mat('#fdf6df',{roughness:.32,metalness:.19})
  const visor=mat('#081c32',{roughness:.16,metalness:.35})
  const orange='#ff753e'
  const glow=new T.MeshBasicMaterial({color:'#68ffdc'})
  const head=group(p,0,.31,0)
  box(head,1.616,1.138,.96,0,0,0,shell,.39)
  box(head,1.392,.858,.477,0,-.02,.334,visor,.21)
  box(head,.735,.113,.372,0,.548,-.035,orange,.053)
  const eyes=[-.282,.282].map(x=>box(head,.122,.264,.052,x,.047,.58,glow,.029))
  const voice=Array.from({length:5},(_,i)=>box(head,.055,.045,.038,(i-2)*.078,-.207,.59,glow,.012))
  const left=group(p),right=group(p)
  for(let i of [-1,1]){
    cyl(head,.26,.26,.15,.811*i,0,0,orange).rotation.z=pi/2
    cyl(head,.152,.152,.058,.902*i,0,0,visor).rotation.z=pi/2
    const hand=i===1?right:left
    hand.position.set(.496*i,-.343,0)
    rod(hand,[0,0,0],[.28*i,-.28,.22],.081,visor)
    ball(hand,.152,.29*i,-.28,.226,shell)
  }
  cyl(p,.33,.48,.412,0,-.397,0,orange)
  cyl(p,.461,.31,.168,0,-.673,0,visor)
  cyl(p,.32,.27,.066,0,-.786,0,glow)
  label(p,.56,.26,0,-.435,.444,'AI','#fff',.78)
  rod(head,[.51,.44,-.22],[.56,.887,-.22],.028,visor)
  ball(head,.095,.56,.887,-.22,orange)
  return (camera,position,t,level,scale)=>{
    p.position.set(...position)
    p.position.y+=.095*Math.sin(t*3.4)
    p.quaternion.copy(camera.quaternion)
    p.scale.setScalar(scale)
    head.rotation.set(.039*Math.cos(t*3),-.16+.195*Math.cos(t*1.7),.061*Math.sin(t*2))
    eyes.forEach(o=>{o.scale.y=1-.925*Math.pow(Math.abs(Math.cos(t*.917)),160)})
    voice.forEach((o,i)=>{o.scale.y=1+(2.1-Math.abs(i-2))*(.54+.54*Math.sin(t*33+i*1.25))*level})
    left.rotation.z=.388*Math.sin(2.2*t)
    right.rotation.z=.66+1.52*level+.14*Math.sin(t*2.7)
  }
}

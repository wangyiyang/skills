import {T,pi,group,cyl,box,ball,rod,mat,path} from './core.mjs'

const schedule=[
 [0,.54,3.48,5.46],[.43,-1.31,3.32,5.36],[.88,-.14,2.63,4.67],[1.24,1.482,2.54,4.22],[1.84,6.1,2,4.54],
 [4,8,5,4],[7.6,-5,4,1],[8.04,-1.26,2.52,1.04],[8.43,-.533,1.708,.66],
 [8.81,-.424,1.395,.64],[9.1,-.493,1.423,.7],[9.66,-5,3,1],
 [10.37,5,3,1],[11.06,.945,2.159,.48],[11.5,.457,1.69,.49],
 [11.91,.635,1.39,.51],[12.24,1.5,2.38,2],[13,3.81,2.91,2.21]
]
export function aircraft(scene){
  const drone=group(scene)
  const cream=mat('#fff4d2',{metalness:.32,roughness:.29}), coal=mat('#143747')
  const casing=box(drone,.395,.148,.246,0,.018,0,cream,.07)
  box(casing,.367,.048,.247,0,-.018,.002,'#e55e2f',.023)
  const sensor=group(drone,0,-.106,.047)
  box(sensor,.19,.144,.159,0,0,0,coal,.048)
  cyl(sensor,.061,.058,.044,0,0,.086,'#f07d3b').rotation.x=pi/2
  ball(sensor,.046,0,0,.106,mat('#037994',{roughness:.21,metalness:.45}))
  ball(sensor,.012,.017,.019,.142,'#ddfdff')
  const rotors=[]
  for(let x of [-1,1])for(let z of [-1,1]){
    rod(drone,[.098*x,.022,.048*z],[.309*x,.04,.206*z],.027,coal,10)
    cyl(drone,.047,.041,.073,.309*x,.072,.206*z,'#e76c31')
    const hub=group(drone,.309*x,.126,.206*z)
    const prop=box(hub,.33,.016,.04,0,0,0,coal,.008)
    prop.rotation.z=.038
    cyl(hub,.166,.166,.006,0,0,0,new T.MeshBasicMaterial({color:'#31778b',transparent:true,opacity:.21}))
    ball(hub,.023,0,.008,0,'#ffd18d')
    rotors.push(hub)
  }
  return (t,s)=>{
    drone.position.set(...path(schedule,s))
    drone.position.y+=Math.sin(t*4.2)*(s<2?.054:.014)
    drone.scale.setScalar(s<2?1.27:.315)
    drone.rotation.set(.13+.033*Math.sin(t*2.7),s>10.5?-.62:.45,.11*Math.sin(t*1.69))
    sensor.rotation.y=.264*Math.sin(t*2)
    rotors.forEach((r,i)=>r.rotation.y=t*27*(i%2===1?1:-1))
  }
}

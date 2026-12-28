import * as T from 'three'
import {makeTerrain} from './ground.js'
import {rotate,zones} from './layout.js'
import {clamp,ease,lerp,height} from './terrain.js'
import {hub,loadStudio,material} from './metal.js'
import {crystals} from './crystal.js'
import {junctions} from './junctions.js'
import {streams} from './streams.js'
import {itinerary} from './routes.js'
import {optics} from './optics.js'
import {qualityController} from './quality.js'
import {castShadows,setLight,solarUniforms} from './lighting.js'
import {horizon} from './backdrop.js'
import {makeStacks} from './stacks.js'
import {state,reduced} from './data.js'

const canvas=document.querySelector('#scene')
const context=canvas.getContext('webgl2',{alpha:false,powerPreference:'high-performance'})
const renderer=context?new T.WebGLRenderer({canvas,context}):null
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(37,1,.1,140)
const mirrorCamera=camera.clone()
const uniform=value=>({value})
const shared={
  ...solarUniforms(),
  clock:uniform(0),day:uniform(0),surge:uniform(2),trip:uniform(new T.Vector3(-1,-1,1)),destination:uniform(null),
  litGroup:uniform(-1),zoom:uniform(0),libraryMix:uniform(0),
  reflection:uniform(null),resolution:uniform(new T.Vector2()),studio:uniform(renderer?loadStudio():null)
}
let ground,gems,stacks,fx,renderSun
let newSun=true,settling=false
export function changeSun(position){
  setLight(shared,position)
  newSun=dirty=true
}
function buildScene(){
  const metal=material(shared)
  scene.background=new T.Color(.002,.012,.021)
  horizon(scene,shared)
  ground=makeTerrain(scene,shared)
  hub(scene,metal)
  gems=crystals(scene,shared,metal)
  junctions(scene,metal)
  streams(scene,shared)
  stacks=makeStacks(scene,metal,shared)
  renderSun=castShadows(renderer,scene,ground,shared)
  fx=optics(renderer,shared)
}
const home=[0,.56,0,18.62,.308,0,0,-.025,0,0]
let pose=home.slice(),move=null,surgeAt=-9999,start=0,previous=0,frame=0
const quality=qualityController()
let yaw=0,yawGoal=0,zoom=1,zoomGoal=1,tourAngle=0
let dirty=true

export function pulse(target){
  shared.trip.value.set(...itinerary(target))
  shared.destination.value=target
  surgeAt=performance.now()
}
export function orbit(dx,scale=1){
  dirty=true
  yawGoal=clamp(yawGoal+dx,-.44,.44)
  zoomGoal=clamp(zoomGoal*scale,.85,1.22)
}
function resize(){
  newSun=dirty=true
  const w=innerWidth,h=innerHeight
  const ratio=Math.min(Math.max(1.37,devicePixelRatio),1.62,2190/w)*quality.scale
  camera.aspect=w/h
  renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
  fx.resize(renderer.domElement.width,renderer.domElement.height,quality.multisample)
}
if(renderer){
  buildScene()
  resize()
  window.addEventListener('resize',resize)
}
export const supported=!!renderer
const currentGroup=()=>state.library?null:(state.skill?.group??state.group)
function goal(){
  if(state.library) return stacks.camera()
  const id=currentGroup()
  if(typeof id==='string')return [0,.61,-2.01,29.24,.409,0,-.162,.025,.36,0]
  if(typeof id!=='number') return home
  const [x,z,a]=zones[id]
  return [x,height(x,z)+.79,z,7.92,.468,a,-.15,-.012,1,0]
}
export function fly(){
  if(!renderer)return
  dirty=true
  newSun=true
  stacks.arrange()
  const to=goal()
  const far=Math.hypot(to[0]-pose[0],to[2]-pose[2])
  yawGoal=0;zoomGoal=1
  if(!move&&to.every((v,i)=>Math.abs(v-pose[i])<.0001))return
  move={from:pose.slice(),to,at:performance.now(),duration:far>12?1890:far>1?1350:440,lift:Math.min(far*.23,4.1)}
}
function updateCamera(now,time,dt){
  if(move){
    const t=reduced.matches?1:clamp((now-move.at)/move.duration)
    const u=ease(t)
    pose=move.to.map((value,i)=>lerp(move.from[i],value,u))
    pose[3]+=Math.sin(u*Math.PI)*move.lift
    pose[4]+=Math.sin(u*Math.PI)*.037*move.lift
    if(t===1) move=null
  }
  const [x,y,z,r,pitch,heading,sx,sy,focus,lib]=pose
  const smooth=reduced.matches?1:Math.min(1,dt*9)
  yaw=lerp(yaw,yawGoal,smooth)
  zoom=lerp(zoom,zoomGoal,smooth)
  const launch=reduced.matches?0:(1-ease(clamp(time/1.7)))
  const aspect=Math.max(1,1.7/(innerWidth/innerHeight))
  const dist=r*(1+.135*launch)*aspect*zoom
  tourAngle=lerp(tourAngle,state.tour&&!reduced.matches?Math.sin(time*.51)*.059:0,smooth)
  const angle=heading+yaw-.079*launch+tourAngle
  const [dx,dz]=rotate(0,dist*Math.cos(pitch),angle)
  camera.position.set(x+dx,y+dist*Math.sin(pitch+launch*.073),z+dz)
  camera.lookAt(x,y,z)
  camera.setViewOffset(innerWidth,innerHeight,-sx*innerWidth,-sy*innerHeight,innerWidth,innerHeight)
  camera.updateMatrixWorld()
  shared.zoom.value=focus
  shared.libraryMix.value=lib
  return dist
}
const vec=new T.Vector3()
export function project(pos){
  vec.copy(pos).project(camera)
  return [(vec.x+1)*innerWidth/2,(1-vec.y)*innerHeight/2,vec.z]
}
function reflection(){
  mirrorCamera.copy(camera)
  mirrorCamera.position.y=2.72*shared.libraryMix.value-mirrorCamera.position.y
  mirrorCamera.rotation.x*=-1
  mirrorCamera.rotation.z*=-1
  mirrorCamera.setViewOffset(innerWidth,innerHeight,-pose[6]*innerWidth,pose[7]*innerHeight,innerWidth,innerHeight)
  mirrorCamera.updateMatrixWorld()
  ground.visible=false
  renderer.setRenderTarget(fx.mirror)
  renderer.render(scene,mirrorCamera)
  ground.visible=true
}
let lastLight=false,lastHover=null,lastDoc=null
function needsFrame(){
  const changed=lastLight!==state.light||lastHover!==state.hover||lastDoc!==state.document
  lastLight=state.light
  lastHover=state.hover
  lastDoc=state.document
  const needs=dirty||changed||!reduced.matches
  dirty=false
  return needs
}
function draw(now){
  if(context.isContextLost()||!needsFrame()){requestAnimationFrame(draw);return}
  if(!start) start=now
  const elapsed=(now-start)/1000
  const frameTime=(now-previous)/1000
  const dt=Math.min(.1,frameTime)
  previous=now
  if(elapsed>.9&&!reduced.matches&&quality.observe(frameTime))resize()
  const k=reduced.matches?1:clamp(dt*7)
  shared.day.value=lerp(shared.day.value,Number(state.light),k)
  const day=shared.day.value
  scene.background.setRGB(.002+.23*day,.012+.33*day,.021+.44*day)
  shared.clock.value=reduced.matches?0:elapsed
  shared.surge.value=reduced.matches?2:Math.min(2,(now-surgeAt)*.0011)
  shared.litGroup.value=typeof currentGroup()==='number'?currentGroup():-1
  const dist=updateCamera(now,elapsed,dt)
  gems.update(reduced.matches?1:dt)
  stacks.update(dt)
  const shadowMotion=gems.moving()||stacks.moving()||!!move
  if(newSun||frame%(shadowMotion?2:4)===0||(!shadowMotion&&settling))renderSun()
  settling=shadowMotion
  if(newSun||frame%3===0||move||elapsed<2||reduced.matches) reflection()
  newSun=false
  fx.render(scene,camera,dist,1.22+.46*shared.zoom.value-1.27*shared.libraryMix.value)
  frame++
  if(overlay) overlay({gems,stacks,project,moving:!!move})
  requestAnimationFrame(draw)
}
let overlay
export function begin(update){
  if(!renderer)return
  overlay=update
  requestAnimationFrame(draw)
}

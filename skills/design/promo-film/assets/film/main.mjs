import {T,clamp,fade,rounded,text,font} from './core.mjs'
import {makeWind} from './wind.mjs'
import {makeStock} from './stock.mjs'

const data=await (await fetch('timeline.json')).json()
const {lines,level,width,duration}=data
const canvas=window.finalCanvas=document.querySelector('#film')
canvas.width=width;canvas.height=width*9/16
const g=canvas.getContext('2d',{alpha:false})
g.scale(width/1920,width/1920)
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setSize(width,width*9/16)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
await document.fonts.ready
const project=new Map([['wind',makeWind],['stock',makeStock]]).get(data.kind)
if(!project)throw Error('未注册影片场景 '+data.kind)
const scene=project(data,renderer)
const isDialog=new Set(lines.map(cue=>cue.role)).size>1
const gradient=g.createLinearGradient(0,810,0,1080)
gradient.addColorStop(0,'#05162600')
gradient.addColorStop(1,'#041322b0')
function caption(cue,t){
  const words=cue.text
  const fontSize=44
  g.save()
  g.globalAlpha=fade(t,cue.start-.03,cue.start+.065,cue.end-.07,cue.end+.015)
  g.font=font(fontSize,600)
  const length=g.measureText(words).width
  g.font=font(27,650)
  const offset=isDialog?g.measureText(cue.role).width+52:0
  const x=(1920-length-offset)/2
  if(x<64)throw Error('需拆分过长字幕 '+words)
  rounded(g,x-29,931,length+offset+58,84,17,'rgba(5,24,37,.81)')
  if(isDialog) {
    const title=cue.role
    const color=title===lines[0].role?'#ffba6d':'#7defe2'
    text(g,title,x+1,974,27,color,'left',650)
    rounded(g,x+offset-27,957,2,33,1,'#ffffff68')
  }
  text(g,words,x+offset,975,fontSize,'#fff','left',600)
  g.restore()
}
function draw(t){
  const i=Math.max(0,lines.findLastIndex(line=>t>=line.start))
  const line=lines[i]
  const u=clamp((t-line.start)/((lines[i+1]?.start??duration)-line.start))
  const voice=level[Math.floor(t*30)]||0
  scene(g,t,i+u,voice,line)
  g.fillStyle=gradient;g.fillRect(0,810,1920,270)
  g.save()
  g.font=font(24,550)
  const w=g.measureText(data.label).width+62
  rounded(g,1850-w,52,w,51,25,'#092638b8')
  rounded(g,1870-w,72,11,11,6,'#a6e7d6')
  text(g,data.label,1890-w,79,24,'#fff','left',550)
  g.restore()
  if(t>=line.start-.03&&t<line.end+.015)caption(line,t)
}
window.drawFrame=draw
draw(0)
window.filmReady=true
if(!window.__seekRender) {
  const start=performance.now()
  requestAnimationFrame(function preview(now){
    draw(((now-start)/1000)%duration)
    requestAnimationFrame(preview)
  })
}

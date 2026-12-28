import {el,icon,sun,moon,notice} from './ui.js'
import {state,skills,cases,sortedUnits,members,units,comma} from './data.js'
import {pulse,fly} from './scene.js'
import {activity,summary,record,drawHome,resetActivity} from './overview.js'
import {trace,chooseGroup} from './skills.js'

const original={calls:skills.map(s=>s.calls),units:units.map(u=>({...u})),state:{...state}}
let timer,tourIndex=0
const menuItems=[
  ['tour','自动巡览','M7 4l13 8-13 8z'],
  ['simulate','模拟技能调用','M2 12h5l3-9 4 18 3-9h5'],
  ['center','复位镜头','M9 3H4v5M16 3h5v5M4 16v5h5M21 16v5h-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0'],
  ['fullscreen','全屏演示','M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6'],
  ['reset','还原演示数据','M3 3v6h6M3 9a9 9 0 1 1 0 6'],
  ['help','演示说明','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 10v6M12 7v.4']
]
export function menu(show){
  el('menu').hidden=!show
  el('tools').setAttribute('aria-expanded',show)
  if(!show) return
  el('menu').innerHTML=menuItems.map(([id,title,path])=>{
    if(id==='tour'&&state.tour)title='停止巡览'
    if(id==='fullscreen'&&document.fullscreenElement)title='退出全屏'
    if(id==='simulate'&&state.library)title='模拟知识入库'
    return (id==='reset'?'<hr>':'')+`<button data-tool="${id}">${icon(path)}${title}</button>`
  }).join('')
}
export function theme(toggle=false){
  if(toggle) state.light=!state.light
  document.body.classList.toggle('light',state.light)
  el('theme').innerHTML=state.light?moon:sun
  el('theme').title=state.light?'切换到深色':'切换到浅色'
  el('theme').setAttribute('aria-label',el('theme').title)
}
export function stopTour(){
  clearInterval(timer)
  state.tour=false
  el('pauseTour').hidden=true
}
// 先看案例和异常技能，再看知识库里最大的和居中的单位。没有高负载或告警时跳过
function tourSteps(){
  const stops=[skills[cases[0].skill],members('busy')[0],members('warn')[0]].filter(Boolean)
  const shelf=[units[0],units[(units.length-1)>>1]]
  return [
    ()=>chooseGroup(null),...[...new Set(stops)].map(s=>()=>trace(s)),
    ()=>Object.assign(state,{library:true,unit:null,category:'',sort:'gb'}),...shelf.map(unit=>()=>{state.unit=unit})
  ]
}
function tour(draw){
  if(state.tour)return stopTour()
  state.tour=true
  el('pauseTour').hidden=false
  tourIndex=0
  const steps=tourSteps()
  function next(){
    if(document.hidden) return
    steps[tourIndex++%steps.length]()
    draw()
  }
  next()
  timer=setInterval(next,6800)
}
function simulate(){
  let target=null
  if(state.library){
    const u=state.unit||sortedUnits()[0]
    u.gb=+(u.gb+.08).toFixed(2)
    u.todayGb=+(u.todayGb+.08).toFixed(2)
    u.todayItems+=120
    u.items=+(u.items+.012).toFixed(3)
    u.docs+=3
    state.unit=u
    notice(`模拟：${u.short} 新增 3 份文档、120 条知识、0.08 GB`)
  }else{
    const s=state.skill||(state.group===null?skills[cases[state.example].skill]:members(state.group)[0])
    target=s.index
    s.calls+=36
    record(s,36)
    activity()
    notice(`模拟：${s.short} 新增 36 次调用，累计 ${comma(s.calls)} 次`)
  }
  summary()
  pulse(target)
}
function reset(){
  const light=state.light
  Object.assign(state,original.state,{light})
  skills.forEach((s,i)=>{s.calls=original.calls[i]})
  units.forEach((u,i)=>Object.assign(u,original.units[i]))
  resetActivity()
  drawHome()
  summary()
  notice('演示数据已还原')
}
async function fullscreen(){
  try{
    if(document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch(error){
    console.warn('无法切换全屏',error)
    notice('当前浏览器未允许全屏，请使用浏览器的全屏命令')
  }
}
export function demo(action,draw){
  if(action==='tour')return tour(draw)
  stopTour()
  if(action==='center')return fly()
  if(action==='fullscreen')return fullscreen()
  if(action==='reset') reset()
  if(action==='simulate') simulate()
  draw()
}

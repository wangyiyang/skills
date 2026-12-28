import {annotate,drawLibrary,bookHit} from './library.js'
import {el,icon} from './ui.js'
import {state,skills,cases,units,sortedUnits,members} from './data.js'
import {displayList} from './compat.js'
import {begin,fly,orbit,supported} from './scene.js'
import {drawHome,summary,example} from './overview.js'
import {chooseGroup,trace,showSheet,stepSkill} from './skills.js'
import {refreshTags,overlay,hit,hover,overviewHint} from './labels.js'
import {openInfo} from './report.js'
import {menu,theme,stopTour,demo} from './demo.js'
import {sunPanel,initSun} from './sun-panel.js'

const dialog=el('modal'),stage=el('scene')
let available=supported
stage.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  available=false
  sunPanel(false)
  displayList()
})
stage.addEventListener('webglcontextrestored',()=>{
  available=true
  document.body.classList.remove('compat')
  el('fault').hidden=true
  draw()
})
el('overview').addEventListener('pointerover',overviewHint)
el('overview').addEventListener('focusin',overviewHint)
el('overview').addEventListener('pointerout',e=>{
  const place=e.target.closest('.place,#kbLink')
  if(place&&!place.contains(e.relatedTarget))hover()
})
el('overview').addEventListener('focusout',()=>hover())
const find=id=>skills.find(s=>s.id===id)
function draw(){
  el('overview').hidden=state.library||state.group!==null
  showSheet()
  refreshTags()
  drawLibrary()
  if(!available)return displayList()
  fly()
}
function pick(s){
  if(state.group===null) trace(s)
  else if(members(state.group).includes(s)) state.skill=s
  draw()
}
function exit(){
  if(state.library) state.library=false
  else chooseGroup(null)
  draw()
}
function collapse(){
  if(state.library&&state.unit) state.unit=null
  else if(!state.library&&state.skill) state.skill=null
  else return exit()
  draw()
}
function next(by){
  if(state.library){
    const rows=sortedUnits()
    state.unit=rows[state.unit?(rows.indexOf(state.unit)+by+rows.length)%rows.length:by>0?0:rows.length-1]
  }else if(state.group!==null){
    stepSkill(by)
  }else{
    state.example=(state.example+by+cases.length)%cases.length
    return example()
  }
  draw()
}
function navigate(d){
  if(d.group) chooseGroup(Number(d.group))
  else if(d.status) chooseGroup(d.status)
  else if(d.skill) return pick(find(d.skill))
  else if(d.action==='trace') trace(skills[cases[state.example].skill])
  else if(d.unit) state.unit=units.find(u=>u.id===+d.unit)
  else if(d.category!==undefined){state.category=d.category;state.unit=null}
  else if(d.dimension) state.dimension=d.dimension
  else if(d.period) state.period=d.period
  else if(d.case||d.step) return next(Number(d.case||d.step))
  else if(d.action==='units') state.unit=null
  else if(d.action==='close') return collapse()
  else if(d.action==='exit') return exit()
  else if(d.action==='library'){
    state.library=true
    state.unit=null
    state.category=''
  }
  else return
  draw()
}
function click(button){
  const d=button.dataset
  if(button.id==='sunToggle'){
    menu(false)
    stopTour()
    hover()
    return sunPanel(el('sunPanel').hidden)
  }
  sunPanel(false)
  if(button.id==='tools')return menu(el('menu').hidden)
  menu(false)
  if(button.id==='theme')return theme(true)
  if(d.tool==='tour') return demo(d.tool,draw)
  stopTour()
  if(dialog.open)dialog.close()
  if(button.id==='pauseTour'||d.action==='dismiss') return
  if(d.info||d.tool==='help') return openInfo(d.info||'notes')
  if(d.doc){
    state.document=Number(d.doc)
    return openInfo('document')
  }
  if(d.tool)return demo(d.tool,draw)
  navigate(d)
}
dialog.addEventListener('close',()=>{state.document=null})
document.addEventListener('click',e=>{
  if(e.target.closest('#sunPanel'))return
  const button=e.target.closest('button')
  if(button)return click(button)
  sunPanel(false)
  if(!el('menu').hidden)menu(false)
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom) dialog.close()
  }
})
document.addEventListener('change',e=>{
  if(e.target.id==='order'){stopTour();state.sort=e.target.value;draw()}
})
document.addEventListener('keydown',e=>{
  if(dialog.open||e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==='SELECT')return
  if(!el('sunPanel').hidden){
    if(e.key==='Escape'){sunPanel(false);el('sunToggle').focus()}
    return
  }
  if(e.key==='Escape'){
    if(!el('menu').hidden)return menu(false)
    if(state.tour)return stopTour()
    collapse()
  }
  if(['ArrowRight','ArrowLeft','1','2'].includes(e.key)){
    stopTour()
    menu(false)
    if(e.key==='1'){chooseGroup(null);return draw()}
    if(e.key==='2')return navigate({action:'library'})
    e.preventDefault()
    next(e.key==='ArrowLeft'?-1:1)
  }
})
let drag=null
stage.onpointerdown=e=>{
  if(e.button!==0)return
  stopTour()
  if(!el('sunPanel').hidden){sunPanel(false);return}
  if(!el('menu').hidden){menu(false);return}
  drag={x:e.clientX,y:e.clientY,active:false}
  stage.setPointerCapture(e.pointerId)
}
stage.onpointermove=e=>{
  const x=e.clientX,y=e.clientY
  if(drag){
    if(Math.hypot(x-drag.x,y-drag.y)>4)drag.active=true
    if(drag.active){
      orbit((drag.x-x)*.0025,Math.exp((y-drag.y)*.002))
      Object.assign(drag,{x,y})
      hover()
    }
  }else if(state.library){
    stage.style.cursor=bookHit(x,y)?'pointer':''
  }else hover(hit(x,y),x,y)
}
stage.onpointerup=e=>{
  const press=drag&&!drag.active
  drag=null
  if(!press)return
  if(state.library){
    const unit=bookHit(e.clientX,e.clientY)
    if(unit)navigate({unit:unit.id})
  }else{
    const skill=hit(e.clientX,e.clientY)
    if(skill)pick(skill)
  }
}
stage.onpointercancel=()=>{drag=null}
stage.onpointerleave=()=>hover()
stage.ondblclick=()=>fly()
stage.addEventListener('wheel',e=>{
  e.preventDefault()
  stopTour()
  hover()
  orbit(0,Math.exp(e.deltaY*.00064))
},{passive:false})
el('tools').innerHTML='演示工具'+icon('M6 9l6 6 6-6')
theme()
initSun()
summary()
drawHome()
begin(info=>state.library?annotate(info):overlay(info))
refreshTags()
if(!available)displayList()

// 验收和实拍脚本从这里切换画面
window.cockpit={
  tier:'v6',views:['overview','library'],
  count:view=>(view==='library'?units:skills).length,
  show(view,index){
    stopTour()
    menu(false)
    sunPanel(false)
    if(dialog.open)dialog.close()
    chooseGroup(null)
    Object.assign(state,{library:view==='library',unit:null,category:''})
    if(index!==undefined){
      if(state.library)state.unit=units[index]
      else trace(skills[index])
    }
    draw()
  },
  theme:name=>theme(state.light!==(name==='light'))
}

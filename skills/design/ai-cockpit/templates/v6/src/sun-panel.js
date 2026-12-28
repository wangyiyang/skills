import {el,icon} from './ui.js'
import {two,reduced,location} from './data.js'
import {clamp,ease,lerp} from './terrain.js'
import {present,localTime,daylight,sunAtMinute} from './sun.js'
import {changeSun,supported} from './scene.js'

const toggle=el('sunToggle'),panel=el('sunPanel'),range=el('sunMinute')
const clock=t=>two(Math.floor(t/60))+':'+two(t%60)
const angle=a=>a.toFixed(1)+'°'
const direction=a=>['北','东北','东','东南','南','西南','西','西北'][Math.round(a/45)%8]
const skyline=icon('M2 17h20M5 21h14M7 17a5 5 0 1 1 10 0M12 4v3M3.5 8.5l2.2 2.2m12.6 0 2.2-2.2')
const night=icon('M2 18h20M6 21h12M17 11A6 6 0 0 1 10 4a6 6 0 1 0 7 7M19 3v4m-2-2h4')
const chartX=t=>t/1439*320
const chartY=h=>h<0?43-h*.29:43-h*.51
const place=location.name
let dateStart,events,preview=false,anim=0,timer=0

function chart(){
  const path=[]
  for(let i=0;i<=144;i++){
    const t=i*1439/144
    path.push([chartX(t).toFixed(2),chartY(sunAtMinute(dateStart,t).elevation).toFixed(2)].join(','))
  }
  const {rise,noon,set}=events
  const marks=[rise,noon,set].map(t=>`<line x1="${chartX(t)}" x2="${chartX(t)}" y1="15" y2="69" stroke="var(--line)" stroke-dasharray="2 3"/>`).join('')
  el('sunChart').innerHTML=`<svg viewBox="0 0 320 69" aria-hidden="true">
    <defs><clipPath id="above"><rect width="320" height="43"/></clipPath></defs>
    ${marks}<path d="M0 43H320" stroke="var(--rim)" stroke-width=".6"/>
    <path d="M${path.join(' ')}" stroke="var(--cyan)" opacity=".69" fill="none" stroke-dasharray="3 3"/>
    <path d="M${path.join(' ')}" stroke="var(--accent)" stroke-width="1.65" fill="none" clip-path="url(#above)"/>
    <path id="sunGuide" stroke="var(--dim)" stroke-width=".7"/>
    <g id="sunDot" fill="currentColor"><circle r="9" opacity=".18"/><circle r="4.3"/></g>
  </svg>`
}
function prepareDay(start,date){
  dateStart=start
  el('sunDate').textContent=date
  events=daylight(start)
  const {rise,noon,set}=events
  for(const [key,t] of Object.entries(events))range.style.setProperty('--'+key,t/1439*100+'%')
  const row=(label,value)=>`<span>${label}<b>${clock(value)}</b></span>`
  el('sunTimes').innerHTML=row('日出',rise)+row('正午',noon)+row('日落',set)
  const options=[['晨光',rise+55],['正午',noon],['夕照',set-55],['夜间',clamp(set+70,1260,1439)]]
  el('sunOptions').innerHTML=options.map(([label,t])=>
    `<button data-minute="${t}" title="预览 ${clock(t)}">${label}</button>`).join('')
  chart()
}
function phase({elevation, hours}){
  if(elevation<-6)return '夜间'
  if(elevation<0)return hours<0?'黎明':'暮光'
  if(elevation<13)return hours<0?'晨光':'夕照'
  return Math.abs(hours)<8?'正午':'日间'
}
function display(t){
  const m=Math.round(t),sun=sunAtMinute(dateStart,t)
  const {azimuth:a,elevation:h}=sun,label=clock(m),period=phase(sun)
  const status=preview?'预览':'实时'
  changeSun(sun)
  toggle.innerHTML=`${h>0?skyline:night}${place} <time>${label}</time>${preview?'<span class="preview">预览</span>':''}`
  toggle.title=`${place}日照 · ${status} ${label} · ${period}，点击预览全天光线`
  toggle.setAttribute('aria-label',toggle.title)
  range.value=m
  range.setAttribute('aria-valuetext',label+' '+period)
  el('sunTime').textContent=label
  el('sunState').textContent=preview?'预览 · '+period:period
  el('sunLive').disabled=!preview
  el('sunLive').textContent=preview?'恢复实时':`跟随${place}时间`
  const x=chartX(t),y=chartY(h)
  el('sunDot').style.color=h<0?'var(--cyan)':'var(--accent)'
  el('sunDot').setAttribute('transform',`translate(${x} ${y})`)
  el('sunGuide').setAttribute('d',`M${x} ${y}V77`)
  el('sunPosition').innerHTML=`<span>太阳方位<b>${direction(a)} ${angle(a)}</b></span><span>高度角<b>${angle(h)}</b></span>`
  for(const node of el('sunOptions').children)node.setAttribute('aria-pressed',preview&&Number(node.dataset.minute)===m)
}
function realTime(){
  clearTimeout(timer)
  cancelAnimationFrame(anim)
  const epoch=present(),{start,minute,date}=localTime(epoch)
  if(start!==dateStart)prepareDay(start,date)
  preview=false
  display(minute)
  timer=setTimeout(realTime,60015-epoch%60000)
}
function seek(minute,animate=false){
  if(!Number.isFinite(minute))return
  clearTimeout(timer)
  cancelAnimationFrame(anim)
  preview=true
  const target=clamp(minute,0,1439),initial=Number(range.value)
  if(!animate||reduced.matches||Math.abs(target-initial)<2)return display(target)
  const start=performance.now(),duration=450+Math.abs(target-initial)*.55
  function move(now){
    const t=clamp((now-start)/duration)
    display(lerp(initial,target,ease(t)))
    if(t<1)anim=requestAnimationFrame(move)
  }
  anim=requestAnimationFrame(move)
}
export function sunPanel(show){
  panel.hidden=!show
  toggle.setAttribute('aria-expanded',show)
  if(show)range.focus({preventScroll:true})
}
export function initSun(){
  if(!supported)return
  toggle.hidden=false
  el('sunClose').innerHTML=icon('M6 6l12 12M18 6 6 18')
  range.addEventListener('input',()=>seek(range.valueAsNumber))
  panel.addEventListener('click',event=>{
    const node=event.target.closest('button')
    if(node===el('sunLive'))realTime()
    if(node===el('sunClose')){sunPanel(false);toggle.focus()}
    if(node?.dataset.minute)seek(Number(node.dataset.minute),true)
    if(event.target.closest('#sunChart')){
      const rect=el('sunChart').getBoundingClientRect()
      seek(Math.round((event.clientX-rect.left)/rect.width*1439),true)
    }
  })
  function refresh(){if(!preview&&!document.hidden)realTime()}
  window.addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  realTime()
}

import {state,units,categories,dimensions,totals,buckets,comma,brief,size,sum,sortedUnits,two,trend} from './data.js'
import {el,arrow,back,icon,close,switcher,chart} from './ui.js'
import {clamp} from './terrain.js'
import {leader} from './labels.js'

const filters=[['','全部　'+units.length],...categories.map(({name,count})=>[name,name+'　'+count])]
const orders=[['gb','按容量排序'],...totals.hasToday?[['todayGb','按新增排序']]:[],['id','按原顺序']]
const periods=[
  trend.days.length?['days',`近 ${trend.days.length} 天`]:null,
  trend.months.length?['months',`近 ${trend.months.length} 个月`]:null
].filter(Boolean)
const hasSamples=units.some(u=>u.samples.length)
const file=icon('M7 3h7l5 5v13H5V3z M14 3v5h5M9 13h6m-6 4h6')
const periodKey=()=>periods.some(([id])=>id===state.period)?state.period:periods[0]?.[0]

function distribution(unit){
  if(!buckets.length)return ''
  const {labels,share}=dimensions[state.dimension],own=unit.mix?.[state.dimension]
  const shares=own??share
  const rows=labels.map((label,i)=>({label,share:shares[i]})).sort((a,b)=>b.share-a.share)
  const head=buckets.length>1?switcher(buckets,state.dimension,'dimension'):`<h3 class="single">${buckets[0][1]}</h3>`
  const scope=own?'':'<small class="scope">该单位未单独统计，以下为全部单位的占比</small>'
  return `${head}<div class="distribution">${scope}${rows.map(({label,share})=>`
    <div title="${label} · ${size(unit.gb*share/100)} GB">
      <span>${label}</span>
      <i><em style="width:${share/rows[0].share*98}%"></em></i>
      <b>${share.toFixed(1)}%</b>
    </div>`).join('')}</div>`
}
// 单位没有自己的历史，按容量占比折算；日趋势最后一天用该单位真实的今日新增
function unitSeries(unit,rows,daily){
  const share=totals.gb?unit.gb/totals.gb:0
  return rows.map((point,i)=>daily&&i===rows.length-1?unit.todayGb:+(point.gb*share).toFixed(2))
}
function trendView(unit){
  if(!periods.length)return ''
  const key=periodKey(),rows=trend[key],daily=key==='days'
  const seq=unit?unitSeries(unit,rows,daily):rows.map(point=>point.gb)
  const labels=[rows[0].label,rows.at(-1).label]
  const simulated=Boolean(unit)
  const tip=(i,v)=>{
    if(unit&&daily&&i===seq.length-1)return `${rows[i].label} · 今日新增 +${v.toFixed(2)} GB`
    return `${rows[i].label} · ${simulated?'模拟 ':''}+${v.toFixed(2)} GB`
  }
  const head=`<div class="trendHead"><h3>入库趋势 <small>GB</small></h3>${
    periods.length>1?switcher(periods,key,'period'):`<small>${periods[0][1]}</small>`}</div>`
  return `${head}${chart(seq,labels,tip,simulated)}`
}

const label=u=>state.sort==='todayGb'?'+'+u.todayGb.toFixed(2):size(u.gb)
function stats(rows){
  const count=sum(rows,'items')
  const today=totals.hasToday?`<span>今日新增 <b>+${size(sum(rows,'todayGb'))} GB</b></span>`:''
  const hint=totals.hasToday?` title="今日新增 ${comma(sum(rows,'todayItems'))} 条"`:''
  return `<div class="kbSize">
    <strong>${size(sum(rows,'gb'))} <small>GB</small></strong>
    ${today}
    </div><div class="kbCount">
    <span>文档 <b>${brief(sum(rows,'docs'))}</b> 份</span>
    <span${hint}>知识条目 <b>${count>=10?size(count):comma(Math.round(count*10000))}</b> ${count>=10?'万条':'条'}</span>
    </div>`
}
function ranking(rows){
  const max=Math.max(...rows.map(u=>state.sort==='todayGb'?u.todayGb:u.gb))
  const bits=[buckets.length&&'分类',periods.length&&'趋势',hasSamples&&'代表文档'].filter(Boolean)
  return `<div class="panelHeader"><h2>${state.category||'知识库总览'}</h2>${close}</div>
    ${stats(rows)}
    ${trendView()}
    <div class="rankHead"><h3>${rows.length} 个单位</h3><span>${state.sort==='todayGb'?'今日新增':'容量'}（GB）</span></div>
    <div class="rank ${rows.length>10?'double':''}" style="--rows:${Math.ceil(rows.length/2)}">${rows.map((u,i)=>
      `<button data-unit="${u.id}" title="${u.name} · ${u.gb} GB${totals.hasToday?`，今日新增 ${u.todayGb} GB`:''}">
        <small>${two(i+1)}</small><span>${u.short}</span><b>${label(u)}</b>
        <i style="width:${100*(state.sort==='todayGb'?u.todayGb:u.gb)/max}%"></i></button>`).join('')}</div>
    <div class="rankFoot">选择单位查看${bits.length?bits.join('、'):'明细'}</div>`
}
function documents(samples){
  if(!samples.length)return ''
  return `<div class="sampleDocs"><h3>代表文档</h3>${samples.map((doc,i)=>
    `<button title="${doc.title}" data-doc="${i}">${file}<span>${doc.title}</span>${arrow}</button>`).join('')}</div>`
}
function unitSheet(u){
  return `<div class="panelHeader"><h2 title="${u.name}">${u.name}</h2>${close}</div>
    ${stats([u])}
    ${distribution(u)}
    ${trendView(u)}
    ${documents(u.samples)}
    <button class="primary" data-action="units">查看${state.category?state.category+'列表':'全部单位'}${arrow}</button>`
}
export function documentPanel(){
  const u=state.unit,d=u.samples[state.document]
  return [d.title,`<p class="explain">${u.name} · ${d.tier}</p>
    <div class="summaryGrid"><div>格式<strong>${d.format}</strong></div><div>大小<strong>${d.size}</strong></div>
    <div>引用次数<strong>${comma(d.cites)}</strong></div></div>
    <p class="fine">仅包含文档信息和累计引用次数，未提供正文和每次引用的记录。</p>`]
}
let markers=[],hitBoxes=[],placed=[]
export function drawLibrary(){
  const wrap=el('library')
  wrap.hidden=!state.library
  if(wrap.hidden){wrap.replaceChildren();return}
  const rows=sortedUnits(),u=state.unit
  const start=Math.max(0,rows.indexOf(u))
  el('sheet').hidden=false
  const short=u?!buckets.length||!u.samples.length||!periods.length:rows.length<10&&!periods.length
  el('sheet').className='cut '+(u?'bookDetail':'bookIndex')+(short?' short':'')
  el('sheet').innerHTML=u?unitSheet(u):ranking(rows)
  wrap.innerHTML=`<div id="unitLabels">${rows.map(r=>
    `<button class="marker bookLabel" data-unit="${r.id}" aria-pressed="${r===u}" hidden>
      <span>${r.short} <b>${label(r)} GB</b></span><i></i></button>`).join('')}</div>
    <div id="kbTools" class="cut">${categories.length>1?switcher(filters,state.category,'category'):''}
      <label><select aria-label="书架排序" id="order">${orders.map(([id,name])=>
        `<option value="${id}" ${id===state.sort?'selected':''}>${name}</option>`).join('')}</select>
        ${icon('M6 9l6 6 6-6')}</label>
    </div>${u?`<nav class="kbNav cut"><button data-step="-1" aria-label="上一个单位">${back}</button>
        ${two(start+1)} / ${two(rows.length)}
        <button data-step="1" aria-label="下一个单位">${arrow}</button></nav>`:''}`
  markers=[...el('unitLabels').children]
}
function panelLimit(w){
  const sheet=el('sheet')
  return sheet.hidden?w*.96:sheet.getBoundingClientRect().left-10
}
function overlaps(x,y,half,halfH){
  return placed.some(b=>Math.abs(b.x-x)<b.half+half+5&&Math.abs(b.y-y)<b.halfH+halfH+4)
}
function placeFlag(n,i,p,w,h){
  const primary=n.getAttribute('aria-pressed')==='true'
  const scale=primary?1:[.95,.91,.82,.78][i]??.78
  n.hidden=false
  n.style.fontSize=`max(12px,${scale}rem)`
  const half=n.offsetWidth/2,halfH=n.offsetHeight/2,limit=panelLimit(w)
  const y0=clamp(p.y-h*(.106-i*.017),h*.219,h*.44)
  const prefer=state.unit?[.151,.321,.473,.61][i]*w:p.x+.041*w
  // 同一行放不下时改到钉点另一侧或上一行，保证名称仍可见且不重叠
  const trials=[
    [prefer,y0],[p.x+.041*w,y0],[p.x-.041*w,y0],
    [prefer,y0-h*.052],[p.x,y0-h*.058],[limit-half,y0-h*.05],
    [half+10,y0-h*.05],[p.x,y0+h*.03]
  ]
  let best=null
  for(const [tx,ty] of trials){
    let x=clamp(tx,half+8,limit-half),y=clamp(ty,h*.168,h*.46)
    for(const b of placed){
      if(Math.abs(b.y-y)<b.halfH+halfH+4&&x-half<b.x+b.half+6) x=b.x+b.half+6+half
    }
    if(x+half>limit||overlaps(x,y,half,halfH)) continue
    best=[x,y]
    break
  }
  if(!best){
    const x=clamp(p.x,half+8,limit-half),y=clamp(y0-h*.07,h*.16,h*.46)
    best=[x,y]
  }
  placed.push({x:best[0],y:best[1],half,halfH})
  leader(n,p,best[0],best[1])
}
export function annotate({project,stacks,moving}){
  const rows=stacks.rows(),w=innerWidth,h=innerHeight
  const first=Math.max(0,rows.indexOf(state.unit))
  placed=[]
  const index=clamp(first,0,Math.max(0,rows.length-4))
  const shown=Math.min(4,rows.length)
  const entries=state.unit
    ?Array.from({length:shown},(_,i)=>index+i).filter(j=>j<rows.length)
    :[0,Math.round(rows.length*.21),Math.round(rows.length*.48),Math.round(rows.length*.76)]
      .filter((j,i,all)=>j<rows.length&&all.indexOf(j)===i)
  hitBoxes=[]
  rows.forEach((u,j)=>{
    const node=markers[j]
    if(!node) return
    const [[x,y],[bx,by]]=stacks.pins[j].map(v=>project(v))
    if(!moving) hitBoxes.push({x,y,bx,by,u})
    const rank=entries.indexOf(j)
    if(moving||rank<0){node.hidden=true;return}
    placeFlag(node,rank,{x,y},w,h)
  })
}
export function bookHit(x,y){
  let best=Infinity,unit
  for(let i=0;i<hitBoxes.length;i++){
    const box=hitBoxes[i]
    const distance=Math.abs(x-(box.x+box.bx)/2)
    const bound=Math.max(10,Math.abs((hitBoxes[i+1]||hitBoxes[i-1])?.x-box.x||innerWidth*.12)*.53)
    if(y>box.y&&y<box.by&&distance<bound&&distance<best){unit=box.u;best=distance}
  }
  return unit
}

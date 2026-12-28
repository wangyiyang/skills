import {groups,comma,sum,members,state,caseOf,statusName,two} from './data.js'
import {el,arrow,back,close,chart,allocate,emphasize} from './ui.js'

export const outcome=s=>caseOf(s)?.result??s.summary
const groupTitle=()=>groups[state.group]?.name??statusName[state.group]+'技能'
export const badge=s=>`<span class="status ${s.status}"><i></i>${statusName[s.status]}</span>`
function row(s,i){
  const filtered=typeof state.group==='string'
  const info=state.skill?'':`<small>${s.owner}</small>${filtered?`<em>${s.summary}</em>`:''}`
  return `<button data-skill="${s.id}" title="${s.name}" aria-pressed="${state.skill===s}">
    <span class="rowTitle"><i>${two(i+1)}</i><span>${s.short}</span></span>
    ${state.skill?'':badge(s)}<b>${comma(s.calls)}</b>${arrow}${info}</button>`
}
function list(rows){
  const filtered=typeof state.group==='string'
  return `<div class="panelHeader"><h2>${groupTitle()}</h2>${close}</div>
    <div class="hint">${rows.length} 项技能 <span>今日调用 <b>${comma(sum(rows,'calls'))}</b> 次</span></div>
    <div class="skillRows ${filtered?'filtered':''}">${rows.map(row).join('')}</div>`
}
export function skillTrend(s){
  const seed=s.index+1
  const weights=Array.from({length:24},(_,i)=>(.018+.043*Math.sin((i+2)*.138)**2)*(.75+.25*Math.cos(seed+i*2.7)))
  const hours=allocate(weights,s.calls)
  return chart(hours,[],(i,v)=>`${i+1} 时段 · 模拟调用 ${comma(v)} 次`)
}
function detail(s){
  return `<div class="detail">
    <div class="skillName"><h3 title="${s.name}">${s.short}</h3>${badge(s)}</div>
    <div class="owner">${s.owner}</div>
    <p class="fact ${s.status}">${emphasize(outcome(s))}</p>
    <div class="metrics">成功率 <strong>${s.rate}%</strong><span>平均耗时</span> <strong>${(s.ms/1000).toFixed(2)} 秒</strong></div>
    ${skillTrend(s)}
    <button class="primary" data-info="evidence">${caseOf(s)?.question?'查看分析依据':'查看运行详情'}${arrow}</button>
  </div>`
}
export function showSheet(){
  const open=state.group!==null&&!state.library
  el('sheet').hidden=!open
  el('crumb').hidden=!open&&!state.library
  const label=state.library?'知识库':groupTitle()
  const resume=state.library&&state.group!==null
  const switcher=state.skill&&!state.library?`<nav class="stepper">
    <button data-step="-1" aria-label="上一项技能">${back}</button>
    <button data-step="1" aria-label="下一项技能">下一项 ${arrow}</button></nav>`:''
  el('crumb').innerHTML=`<button data-action="exit">${back}返回${resume?'技能':'总览'}</button><i>/</i>${label}${switcher}`
  if(!open) return
  const rows=members(state.group)
  el('sheet').innerHTML=list(rows)+(state.skill?detail(state.skill):'')
  el('sheet').className='cut '+(state.skill?'inspector':'groupList')+(rows.length<6?' short':'')
}
export function chooseGroup(group){
  state.library=false
  state.group=group
  state.skill=null
}
export function stepSkill(by){
  const rows=members(state.group)
  const current=rows.indexOf(state.skill)
  state.skill=rows[current<0?(by>0?0:rows.length-1):(current+by+rows.length)%rows.length]
}
export function trace(skill){
  state.library=false
  state.group=skill.group
  state.skill=skill
}

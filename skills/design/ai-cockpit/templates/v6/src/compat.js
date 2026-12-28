import {state,groups,totals,members,comma,size,sum,sortedUnits,statusName} from './data.js'
import {el,arrow} from './ui.js'

function groupsIndex(){
  return groups.map(({name,index})=>{
    const rows=members(index)
    return `<button data-group="${index}"><strong>${name}${arrow}</strong>${rows.length} 项技能　今日调用 ${comma(sum(rows,'calls'))} 次</button>`
  }).join('')
}
function details(){
  return members(state.group).map(s=>`<button data-skill="${s.id}" aria-pressed="${s===state.skill}">
    <strong>${s.short}${arrow}</strong>${statusName[s.status]}　·　${comma(s.calls)} 次</button>`).join('')
}
function index(){
  return sortedUnits().map(u=>`<button data-unit="${u.id}" aria-pressed="${u===state.unit}">
    <strong>${u.short}</strong>${size(u.gb)} GB${totals.hasToday?`　+${size(u.todayGb)} GB`:''}</button>`).join('')
}
// 禁用图形加速的会议终端仍可访问所有明细。
export function displayList(){
  const panel=el('fault')
  document.body.classList.add('compat')
  panel.hidden=false
  panel.className=state.library?'units':state.group===null?'home':'group'
  const buttons=state.library?index():state.group===null?groupsIndex():details()
  panel.innerHTML=`<div>${buttons}</div><p>当前使用列表模式。启用 WebGL 2 和硬件加速后可查看三维场景。</p>`
}

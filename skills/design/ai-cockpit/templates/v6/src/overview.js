import {el,arrow,back,chart,allocate,emphasize} from './ui.js'
import {groups,skills,units,staff,totals,cases,activity as events,comma,brief,size,sum,members,state,two} from './data.js'

// 只取曲线的起伏，总量按实际调用次数分配
const shape=[21,17,33,26,31,48,61,47,35,43,46,84,57,65,47,56,42,46,68,84,77,65,73,91]
const latest=()=>events.slice(0,2).map(({skill,seconds})=>[skills[skill],seconds+' 秒'])
let recent=latest(),readings=shape.slice()
export function resetActivity(){recent=latest();readings=shape.slice()}
export function summary(){
  const today=totals.hasToday?`<em>今日 +${size(sum(units,'todayGb'))} GB</em>`:''
  el('summary').innerHTML=`
    <button data-info="staff"><span>数字员工</span><b class="accent">${comma(staff.total)}</b>名<em>在线 ${comma(staff.online)}</em></button>
    <button data-info="bots"><span>机器人</span><b>${comma(totals.bots)}</b>台<em>在线 ${comma(totals.botsOnline)}</em></button>
    <div class="ai">
      <button data-info="groups"><span>AI 技能</span><b>${skills.length}</b>项</button>
      <button data-status="busy" ${totals.busy?'':'disabled'}>高负载 <strong>${totals.busy}</strong></button>
      <button data-status="warn" ${totals.warn?'':'disabled'}>告警 <strong>${totals.warn}</strong></button>
    </div>
    <button data-action="library" id="knowledge"><span>知识库</span><b class="accent">${size(sum(units,'gb'))}</b>GB${today}${arrow}</button>`
}
export function example(){
  const {title,result,question}=cases[state.example]
  const pager=cases.length>1?`<nav><button data-case="-1" aria-label="上一个案例">${back}</button>
      <span>${two(state.example+1)} / ${two(cases.length)}</span>
      <button data-case="1" aria-label="下一个案例">${arrow}</button></nav>`:''
  el('examples').innerHTML=`
    <div class="cap"><h2>${cases.some(c=>c.question)?'经营决策支持':'重点技能'}</h2>${pager}</div>
    <div class="story"><strong>${title}</strong><p>${emphasize(result)}</p></div>
    <button data-action="trace" class="primary">${question?'查看分析':'查看技能'}${arrow}</button>`
}
export function activity(){
  const total=sum(skills,'calls')
  const series=allocate(readings,total)
  el('activity').innerHTML=`
    <div class="cap"><h2>今日技能调用</h2><b>${brief(total)}</b> 次</div>
    ${chart(series,[],(i,v)=>`${i+1} 时段 · 模拟调用 ${comma(v)} 次`)}
    <h3>最近运行</h3>
    ${recent.map(([skill,value])=>`<button class="recent" data-skill="${skill.id}">${arrow}${skill.short}<strong>${value}</strong></button>`).join('')}`
}
export function record(skill,amount){
  recent.pop()
  recent.unshift([skill,`模拟 +${amount} 次`])
  readings.shift()
  readings.push(74+amount%20)
}
export function drawHome(){
  el('places').innerHTML=groups.map(({name,index})=>{
    const rows=members(index)
    return `<button class="place" data-group="${index}"
      aria-label="${name} · ${rows.length} 项技能 · 今日调用 ${comma(sum(rows,'calls'))} 次"><span>${name}${arrow}</span><i></i></button>`
  }).join('')
  example()
  activity()
}

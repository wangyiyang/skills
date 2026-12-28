import {groups,skills,units,staff,bots,totals,cases,state,location,caseOf,comma,size,members,sum} from './data.js'
import {arrow,el,icon} from './ui.js'
import {documentPanel} from './library.js'
import {badge,outcome} from './skills.js'

const percent=(part,total)=>(part/total*100).toFixed(1)+'%'
const offline=(total,online,unit)=>online<total?`当前有 ${comma(total-online)} ${unit}离线`:'当前全部在线'
function grid(rows){
  return `<div class="summaryGrid">${rows.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</div>`
}
const separate='<p class="fine">协同、执行、技能调用分别计数，三项不合计。</p>'
function staffPanel(){
  const {total,online,tasks}=staff
  return ['数字员工协同情况',grid([['在线',`${comma(online)} / ${comma(total)} 名`],['在线率',percent(online,total)],['今日协同',comma(tasks)+' 次']])+
    `<p class="explain">数字员工今日协同处理 ${comma(tasks)} 次，${offline(total,online,'名')}。一次协同可能涉及多项技能或机器人执行。</p>`+separate]
}
function botPanel(){
  const {bots:total,botsOnline:online,botRuns:runs}=totals
  const table=`<table><thead><tr><th>类别</th><th>总数</th><th>在线</th><th>今日执行</th></tr></thead><tbody>${bots.map(b=>
    `<tr><td>${b.name}</td><td>${comma(b.total)} 台</td><td>${comma(b.online)} 台</td><td>${comma(b.runs)} 次</td></tr>`).join('')}</tbody></table>`
  const single=`<p class="explain">机器人今日执行 ${comma(runs)} 次，${offline(total,online,'台')}。</p>`
  return ['机器人执行情况',grid([['在线',`${comma(online)} / ${comma(total)} 台`],['在线率',percent(online,total)],['今日执行',comma(runs)+' 次']])+
    (bots.length>1?table:single)+separate]
}
function directory(){
  const metrics=grid([['今日调用',comma(sum(skills,'calls'))+' 次'],['告警',totals.warn+' 项'],['高负载',totals.busy+' 项']])
  return [`AI 技能 · ${'两三四五六'[groups.length-2]}个业务组`,metrics+`<div class="directory">${groups.map(({name,index})=>{
    const rows=members(index)
    const count=status=>rows.filter(s=>s.status===status).length
    return `<button data-group="${index}"><b>${name}</b><small>${rows.length} 项</small>
      <div><span class="warn">${count('warn')?'告警 '+count('warn'):''}</span>
      <span class="busy">${count('busy')?'高负载 '+count('busy'):''}</span></div>
      <strong>${comma(sum(rows,'calls'))} 次</strong>${arrow}</button>`
  }).join('')}</div>`]
}
function sourcePanel(shares){
  const names=['数字员工','机器人','人工']
  return `<h3 class="sourceTitle">调用来源</h3>
    <div class="sourceBar">${shares.map(v=>`<i style="width:${v}%"></i>`).join('')}</div>
    <div class="sourceKey">${shares.map((v,i)=>`<span>${names[i]}　<b>${v}%</b></span>`).join('')}</div>`
}
function evidence(){
  const s=state.skill,{title=s.short,question,advice,note}=caseOf(s)??{}
  const summary=outcome(s)===s.summary?'':'　·　'+s.summary
  return [title,`<p class="explain">${groups[s.group].name}　/　${s.short}　·　${s.owner}</p>
    <div class="keyResult">${badge(s)}<h3>${outcome(s)}</h3>${note?`<p>${note}</p>`:''}</div>
    ${question?`<div class="decision"><h3>${question}</h3><p>建议核验　${advice}</p></div>`:''}
    ${grid([['今日调用',comma(s.calls)+' 次'],['每秒调用',s.qps+' 次'],['成功率',s.rate+'%'],['平均耗时',comma(s.ms)+' 毫秒']])}
    ${s.sources?sourcePanel(s.sources):''}
    <p class="fine">${s.id}　${s.name}${summary}</p>`]
}
function notes(){
  return ['演示说明',`<h3>数据口径</h3>
    <p>合计由 ${skills.length} 项技能和 ${units.length} 个单位的明细相加得出。协同、执行和调用分别统计。</p>
    <p>标有「模拟」的曲线只示意走势，演示工具增加的次数和文档也是模拟数据。书架上的藏书数按容量比例近似展示，精确数值见右侧。</p>
    <h3>演示操作</h3><p>单击组名展开技能，选中发光节点或列表行查看详情。红色表示告警，暖金色表示选中。</p>
    <p>在场景中拖动可改变视角，滚轮可缩放，双击复位。方向键切换案例、技能或单位，Esc 逐层返回。按 1 回到总览，按 2 进入知识库。</p>
    <p>点击顶部的${location.name}时间可预览一天的日照。太阳方位按当地经纬度估算，正对远处为北，右侧为东。仅改变场景光影，演示数据保持不变。</p>
    <p class="fine">离线演示 · 当前 ${comma(sum(skills,'calls'))} 次调用，知识库 ${size(sum(units,'gb'))} GB。刷新页面会还原演示数据。</p>`]
}
const pages={staff:staffPanel,bots:botPanel,groups:directory,evidence,notes,document:documentPanel}
export function openInfo(key){
  const dialog=el('modal'),[title,content]=pages[key]()
  dialog.innerHTML=`<div class="panelHeader"><h2 id="dialogTitle">${title}</h2>
    <button aria-label="关闭窗口" class="close" data-action="dismiss">${icon('M6 6l12 12M18 6 6 18')}</button></div>${content}`
  dialog.showModal()
}

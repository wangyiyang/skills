import { brand, bots, comma, metrics, size, staff, totals } from '../../shared/cockpit.js'
import { views } from './data.js'
import { state } from './state.js'

const hide = (ok, html) => ok ? html : ''

function overviewStation() {
  const token = metrics.tokens
    ? `<span class="llm-pulse-inline" title="生成速度心跳，数字来自配置"><canvas id="llm-spark-canvas"></canvas><span class="llm-tok-val" id="kpi-llm-tok">${metrics.tokens} tok/s</span></span>`
    : ''
  const gpu = metrics.gpu != null ? ` · GPU <strong id="kpi-gpu-load">${metrics.gpu}%</strong>` : ''
  return `<div class="kpi-station kpi-portal${state.view === 'overview' ? ' is-current' : ''}" id="portal-to-overview" data-station="overview" role="button" tabindex="0" aria-label="切换至总览">
    <div class="kpi-label-row"><span class="kpi-title" title="${totals.skills} 项 AI 技能">${totals.skills} 项 AI 技能</span><span class="kpi-tag" id="kpi-qps">${totals.qps.toFixed(1)} QPS</span></div>
    <div class="kpi-main-row"><span class="kpi-big-num" id="kpi-skill-total">${totals.skills}</span><span class="kpi-unit">项</span>
      <span class="kpi-inline-split" id="kpi-skill-health"><span class="dot-ind dot-ok"><i></i>${totals.ok}</span><span class="dot-ind dot-busy"><i></i>${totals.busy}</span><span class="dot-ind dot-warn"><i></i>${totals.warn}</span></span>${token}</div>
    <div class="kpi-sub">总调用 <strong id="kpi-skill-calls">${comma(totals.calls)}</strong> · 成功率 <strong id="kpi-skill-rate">${totals.rate.toFixed(1)}%</strong>${gpu}</div>
  </div>`
}

function staffStation() {
  if (!views.includes('staff')) return ''
  const extra = [
    metrics.savedDays != null && `替代人工 <strong>${comma(metrics.savedDays)}</strong> 人日`,
    metrics.closure != null && `自主闭环 <strong id="kpi-closure">${metrics.closure}%</strong>`
  ].filter(Boolean).join(' · ')
  return `<div class="kpi-station kpi-portal${state.view === 'staff' ? ' is-current' : ''}" id="portal-to-agents" data-station="staff" role="button" tabindex="0" aria-label="进入数字员工楼层">
    <div class="kpi-label-row"><span class="kpi-title">数字员工</span><span class="portal-link" id="kpi-link-agents">${state.view === 'staff' ? '当前页面 ●' : '查看楼层 →'}</span></div>
    <div class="kpi-main-row"><span class="kpi-big-num" id="kpi-agents">${staff.total}</span><span class="kpi-unit">名</span>
      <span class="kpi-inline-split">在线 <strong>${staff.online}</strong> · 协同 <strong id="kpi-agent-tasks">${comma(staff.tasks)}</strong></span></div>
    <div class="kpi-sub">${extra || `在线 ${staff.online} / ${staff.total}`}</div>
  </div>`
}

function botsStation() {
  if (!views.includes('bots')) return ''
  const first = bots[0]
  const second = bots[1]
  const ratio = second
    ? `<div class="robot-ratio-bar" aria-hidden="true"><span class="robot-ratio-proj" style="width:${(first.total / totals.bots * 100).toFixed(1)}%"></span><span class="robot-ratio-rpa" style="width:${(second.total / totals.bots * 100).toFixed(1)}%"></span></div>`
    : ''
  const split = second
    ? `在线 <strong>${first.online}</strong> · ${second.name.replace(/机器人$/, '') || second.name} <strong>${second.total}</strong>`
    : `在线 <strong>${first.online}</strong>`
  return `<div class="kpi-station kpi-portal${state.view === 'bots' ? ' is-current' : ''}" id="portal-to-robots" data-station="bots" role="button" tabindex="0" aria-label="进入机器人楼层">
    <div class="kpi-label-row"><span class="kpi-title" title="${first.name}">${first.name}</span><span class="portal-link" id="kpi-link-robots">${state.view === 'bots' ? '当前页面 ●' : '查看楼层 →'}</span></div>
    <div class="kpi-main-row"><span class="kpi-big-num" id="kpi-robots">${first.total}</span><span class="kpi-unit">台</span><span class="kpi-inline-split">${split}</span></div>
    ${ratio}
    <div class="kpi-sub">集群总计 <strong>${totals.bots}</strong> 台 · 今日执行 <strong id="kpi-robot-runs">${comma(totals.botRuns)}</strong> 次</div>
  </div>`
}

function libraryStation() {
  const today = totals.hasToday ? `今日净增 <strong id="kpi-kb-today">+${size(totals.todayGb)} GB</strong> · ` : ''
  return `<div class="kpi-station kpi-portal${state.view === 'library' ? ' is-current' : ''}" id="portal-to-kb" data-station="library" role="button" tabindex="0" aria-label="进入知识库">
    <div class="kpi-label-row"><span class="kpi-title">知识库资产</span><span class="portal-link">进入知识库 →</span></div>
    <div class="kpi-main-row"><span class="kpi-big-num" id="kpi-kb-gb">${size(totals.gb)}</span><span class="kpi-unit">GB</span>
      <span class="kpi-inline-split"><strong id="kpi-kb-items">${size(totals.items)} 万条</strong></span></div>
    <div class="kpi-sub">${today}覆盖 <strong>${totals.units}</strong> 个单位</div>
  </div>`
}

export function renderKpis() {
  const rail = document.getElementById('shared-kpi-rail')
  rail.hidden = state.view === 'library'
  rail.innerHTML = overviewStation() + staffStation() + botsStation() + libraryStation()
  const count = rail.querySelectorAll('.kpi-station').length
  rail.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`
}

export function syncViewTabs() {
  const labels = { overview: '总览', staff: '数字员工', bots: '机器人', library: '知识库' }
  const ids = { overview: 'tab-overview', staff: 'tab-agents', bots: 'tab-robots', library: 'tab-kb' }
  let shown = 0
  for (const [view, id] of Object.entries(ids)) {
    const tab = document.getElementById(id)
    const on = views.includes(view)
    tab.hidden = !on
    if (!on) continue
    shown += 1
    tab.querySelector('.tab-idx').textContent = String(shown).padStart(2, '0')
    tab.querySelector('span:last-child').textContent = labels[view]
    tab.classList.toggle('active', state.view === view)
    tab.setAttribute('aria-selected', String(state.view === view))
  }
  document.getElementById('view-overview').classList.toggle('active', state.view === 'overview')
  document.getElementById('view-agents').classList.toggle('active', state.view === 'staff')
  document.getElementById('view-robots').classList.toggle('active', state.view === 'bots')
  document.getElementById('view-kb').classList.toggle('active', state.view === 'library')
  document.getElementById('view-agents').hidden = !views.includes('staff')
  document.getElementById('view-robots').hidden = !views.includes('bots')
}

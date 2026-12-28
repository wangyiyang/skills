import { comma, groups, skills, statusName, totals } from '../../shared/cockpit.js'
import { attention, groupSkills } from './data.js'
import { sendPulse } from './overview/flow.js'
import { isListed } from './overview/skills.js'
import { state } from './state.js'

const pad = n => String(n).padStart(2, '0')

export function renderGroups() {
  const grid = document.getElementById('domain-grid')
  grid.style.gridTemplateColumns = `repeat(${Math.min(3, groups.length)}, minmax(0, 1fr))`
  grid.innerHTML = groups.map(group => {
    const rows = groupSkills(group.index)
    const warns = rows.filter(skill => skill.status === 'warn').length
    const busys = rows.filter(skill => skill.status === 'busy').length
    const calls = rows.reduce((sum, skill) => sum + skill.calls, 0)
    const active = state.filter === group.index
    const badge = warns ? `<span class="dt-badge warn">${warns}警${busys ? '·' + busys + '载' : ''}</span>`
      : busys ? `<span class="dt-badge busy">${busys}高载</span>` : `<span class="dt-badge ok">全绿</span>`
    return `<button class="domain-tile${active ? ' active' : ''}${warns ? ' has-warn' : ''}" data-domain="${group.index}" type="button" role="tab" aria-selected="${active}" title="${group.name}">
      <div class="dt-top"><span class="dt-name">${group.short}</span>${badge}</div>
      <div class="dt-bot"><span class="dt-pips">${rows.map(skill => `<i class="${skill.status}"></i>`).join('')}</span><span class="dt-calls">${(calls / 1000).toFixed(1)}k</span></div>
    </button>`
  }).join('')
}

export function renderFilters() {
  const box = document.getElementById('v1-quick-filters')
  const busy = skills.filter(skill => skill.status !== 'ok').length
  box.innerHTML = `<button class="qf-pill${state.filter === 'all' ? ' active' : ''}" data-domain="all" type="button">全部 ${totals.skills}</button>`
    + (busy ? `<button class="qf-pill warn-qf${state.filter === 'warn' ? ' active' : ''}" data-domain="warn" type="button">高载/告警 ${busy}</button>` : '')
  const warnBtn = document.getElementById('btn-jump-warn')
  warnBtn.hidden = !attention.length
  warnBtn.textContent = attention.length && skills[attention[0]].status === 'warn' ? `定位告警 [${attention.length}]` : `定位高负载 [${attention.length}]`
}

function rowHtml(skill, most) {
  const active = skill.index === state.skill
  const pct = Math.max(12, Math.min(100, skill.calls / most * 100)).toFixed(0)
  return `<div class="skill-row status-${skill.status}${active ? ' active' : ''}" data-skidx="${skill.index}" role="option" aria-selected="${active}" title="${skill.name}">
    <span class="sr-left"><i class="sr-dot ${skill.status}"></i><span class="sr-id">${skill.id}</span></span>
    <span class="sr-name">${skill.short}</span>
    <span class="sr-heat" aria-hidden="true"><span class="sr-heat-fill" style="width:${pct}%"></span></span>
    <span class="sr-nums"><span class="sr-calls">${comma(skill.calls)}</span><span class="sr-rate">${skill.rate.toFixed(1)}%</span></span>
  </div>`
}

export function renderSkillList(scroll) {
  const wrap = document.getElementById('skill-list')
  const most = Math.max(1, ...skills.map(skill => skill.calls))
  const filtered = skills.filter(isListed)
  document.getElementById('group-count-tag').textContent = `${filtered.length} 项`
  const focus = document.getElementById('overview-focus-label')
  if (state.filter === 'all') focus.textContent = `全部 ${totals.skills} 项技能`
  else if (state.filter === 'warn') focus.textContent = `重点监控 · 高载/告警 (${filtered.length} 项)`
  else focus.textContent = `${groups[state.filter].name} (${filtered.length} 项)`

  if (state.filter === 'all') {
    wrap.innerHTML = groups.map(group => {
      const rows = groupSkills(group.index)
      const sum = rows.reduce((total, skill) => total + skill.calls, 0)
      return `<div class="skill-group-hdr" data-jump-domain="${group.index}" title="${group.name}"><span>${pad(group.index + 1)} · ${group.name}</span><span class="sg-meta">${rows.length} 项 · ${comma(sum)} 次</span></div>`
        + rows.map(skill => rowHtml(skill, most)).join('')
    }).join('')
  } else {
    wrap.innerHTML = filtered.map(skill => rowHtml(skill, most)).join('')
  }
  if (!scroll) return
  const active = wrap.querySelector('.skill-row.active')
  if (active) active.scrollIntoView({ block: 'nearest' })
}

export function selectSkill(index, { scroll = false, pulse = false } = {}) {
  state.skill = ((index % skills.length) + skills.length) % skills.length
  const skill = skills[state.skill]
  const group = groups[skill.group]
  const cabin = document.getElementById('skill-detail-cabin')
  cabin.dataset.status = skill.status
  document.getElementById('det-counter').textContent = `${pad(state.skill + 1)} / ${skills.length}`
  document.getElementById('det-code').textContent = skill.id
  document.getElementById('det-name').textContent = skill.name
  document.getElementById('det-name').title = skill.name
  document.getElementById('det-domain').textContent = `${group.name} · ${skill.owner}`
  document.getElementById('det-domain').title = `${group.name} · ${skill.owner}`
  document.getElementById('det-status').textContent = skill.status === 'warn' ? '异常告警' : skill.status === 'busy' ? '高负载' : '运行正常'
  document.getElementById('det-calls').textContent = comma(skill.calls)
  document.getElementById('det-qps').textContent = skill.qps.toFixed(1)
  document.getElementById('det-rate').textContent = skill.rate.toFixed(1) + '%'
  document.getElementById('det-ms').textContent = comma(skill.ms) + 'ms'
  document.getElementById('det-qps-note').textContent = `${(skill.ms / 1000).toFixed(2)} 秒`
  document.getElementById('det-diag').textContent = skill.summary
  document.getElementById('det-diag').title = skill.summary
  document.querySelectorAll('#skill-list .skill-row').forEach(row => {
    const mine = Number(row.dataset.skidx) === state.skill
    row.classList.toggle('active', mine)
    row.setAttribute('aria-selected', String(mine))
    if (mine && scroll) row.scrollIntoView({ block: 'nearest' })
  })
  if (pulse) sendPulse(skill.index, skill.status)
}

export function setFilter(next, pick = true) {
  state.filter = next === 'all' || next === 'warn' ? next : Number(next)
  renderFilters()
  renderGroups()
  if (pick) {
    if (state.filter === 'warn' && attention.length) {
      selectSkill(attention[state.warnCursor % attention.length], { pulse: true, scroll: true })
      state.warnCursor += 1
    } else if (typeof state.filter === 'number') {
      const rows = groupSkills(state.filter)
      const pickSkill = rows.find(skill => skill.status === 'warn') || rows.find(skill => skill.status === 'busy') || rows[0]
      if (pickSkill) selectSkill(pickSkill.index, { pulse: true, scroll: true })
    }
  }
  renderSkillList(true)
}

export function renderLegend() {
  document.getElementById('overview-legend').innerHTML =
    `<span><i class="lg-dot ok"></i>正常 ${totals.ok}</span><span><i class="lg-dot busy"></i>高载 ${totals.busy}</span><span><i class="lg-dot warn"></i>告警 ${totals.warn}</span>`
}

export { statusName }

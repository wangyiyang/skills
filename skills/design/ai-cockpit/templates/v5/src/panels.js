// 指标栏、技能目录、详情和知识库面板。缺的数据对应区块不显示。
import {
  alerts, bots, brand, brief, categories, comma, dimensionName, dimensions, docsOf, groups, hasCategory,
  hasMix, hasTrend, largest, metrics, size, skills, smallest, staff, statusName, totals, trend, units
} from './data.js'
import { drawRadar, drawTrend, drawWave, mixRows } from './charts.js'
import { inScope, state } from './state.js'
import { el } from './ui.js'

const pct = (part, whole) => whole ? (part / whole * 100).toFixed(1) : '0.0'
const hide = (id, on) => { const node = el(id); if (node) node.hidden = !on }
const clip = (text, max) => [...text].length > max ? [...text].slice(0, max - 1).join('') + '…' : text

function metricBits(pairs) {
  return pairs.filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => `${label} <strong>${value}</strong>`).join(' · ')
}

export function renderKpis() {
  const onlineStaff = pct(staff.online, staff.total)
  const onlineBots = pct(totals.botsOnline, totals.bots)
  const botLine = bots.map(bot => `${bot.name.replace('机器人', '')} <strong>${bot.total}</strong> 台`).join(' / ')
  el('kpi-overview').innerHTML = `
    <div class="kpi-card gold">
      <div class="kpi-label"><span>数字员工</span><span class="kpi-code">在岗协同</span></div>
      <div class="kpi-val-row"><span class="kpi-num gold" id="ov-agents">${staff.total}</span><span class="kpi-unit">名</span>
        <span class="kpi-delta">在线 ${staff.online} · ${onlineStaff}%</span></div>
      <div class="kpi-meta" title="今日协同 ${comma(staff.tasks)} 次${metrics.savedDays != null ? ` · 替代人工 ${comma(metrics.savedDays)} 人日` : ''}">今日协同 <strong>${brief(staff.tasks)}</strong> 次${metrics.savedDays != null ? ` · 替代人工 <strong>${brief(metrics.savedDays)}</strong> 人日` : ''}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>智能机器人</span><span class="kpi-code">${bots.length > 1 ? '两类合计' : bots[0].name}</span></div>
      <div class="kpi-val-row"><span class="kpi-num" id="ov-robots">${totals.bots}</span><span class="kpi-unit">台</span>
        <span class="kpi-delta">在线 ${totals.botsOnline} · ${onlineBots}%</span></div>
      <div class="kpi-meta" title="${bots.map(bot => `${bot.name} ${bot.total} 台`).join(' / ')} · 执行 ${comma(totals.botRuns)} 次">在线 <strong>${brief(totals.botsOnline)}</strong> · 执行 <strong title="${comma(totals.botRuns)}">${brief(totals.botRuns)}</strong> 次</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>技能目录</span><span class="kpi-code">${totals.skills} 项实时监控</span></div>
      <div class="kpi-val-row"><span class="kpi-num" id="ov-skills">${totals.skills}</span><span class="kpi-unit">项</span>
        ${metrics.tokens ? `<span class="kpi-delta">${metrics.tokens} tok/s</span>` : ''}</div>
      <div class="kpi-meta" title="正常 ${totals.ok} · 高负载 ${totals.busy} · 告警 ${totals.warn} · 调用 ${comma(totals.calls)}">正常 <strong>${totals.ok}</strong> · 高负载 <strong class="gold">${totals.busy}</strong> · 告警 <strong class="warn">${totals.warn}</strong> · 调用 <strong id="ov-total-calls">${brief(totals.calls)}</strong></div>
    </div>
    <div class="kpi-card clickable" id="btn-jump-kb" title="点击进入知识库">
      <div class="kpi-label"><span>知识库</span><span class="kpi-code">进入书库 ▸</span></div>
      <div class="kpi-val-row"><span class="kpi-num gold" id="ov-kb-gb">${size(totals.gb)}</span><span class="kpi-unit">GB</span>
        ${totals.hasToday ? `<span class="kpi-delta">+${size(totals.todayGb)} GB</span>` : ''}</div>
      <div class="kpi-meta" title="${size(totals.items)} 万条 · ${totals.units} 个单位 · ${totals.ratio}× 容量差"><strong>${size(totals.items)}</strong> 万条 · <strong>${totals.units}</strong> 个单位 · ${totals.ratio}× 容量差</div>
    </div>`
  el('kpi-kb').innerHTML = `
    <div class="kpi-card gold" style="flex:1.25">
      <div class="kpi-label"><span>知识库总容量</span><span class="kpi-code">${brand.company}</span></div>
      <div class="kpi-val-row"><span class="kpi-num hero" id="kb-total-gb">${size(totals.gb)}</span><span class="kpi-unit">GB</span>
        ${totals.hasToday ? `<span class="kpi-delta">今日 +${size(totals.todayGb)} GB</span>` : ''}</div>
      <div class="kpi-meta" title="${metrics.growth != null ? `环比 ${metrics.growth}% · ` : ''}覆盖 ${totals.units} 个单位书架">${metrics.growth != null ? `环比 <strong>${metrics.growth > 0 ? '+' : ''}${metrics.growth}%</strong> · ` : ''}覆盖 ${totals.units} 个单位书架</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>知识条目</span><span class="kpi-code">累计总量</span></div>
      <div class="kpi-val-row"><span class="kpi-num" id="kb-total-chunks">${size(totals.items)}</span><span class="kpi-unit">万条</span>
        ${totals.hasToday ? `<span class="kpi-delta">+${comma(totals.todayItems)} 条</span>` : ''}</div>
      <div class="kpi-meta" title="${[metrics.indexed != null ? `向量化 ${metrics.indexed}%` : '', metrics.searchP95 != null ? `检索 P95 ${metrics.searchP95}ms` : ''].filter(Boolean).join(' · ')}">${metricBits([['向量化', metrics.indexed != null ? metrics.indexed + '%' : ''], ['检索 P95', metrics.searchP95 != null ? metrics.searchP95 + 'ms' : '']])}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>文档份数</span><span class="kpi-code">${metrics.tiers || '分层归档'}</span></div>
      <div class="kpi-val-row"><span class="kpi-num" id="kb-total-docs" title="${comma(totals.docs)}">${brief(totals.docs)}</span><span class="kpi-unit">份</span>
        ${metrics.tiers ? `<span class="kpi-delta" title="${metrics.tiers}">${metrics.tiers}</span>` : ''}</div>
      <div class="kpi-meta" title="${metrics.catalogs != null ? `覆盖 ${metrics.catalogs} 个一级目录` : `覆盖 ${totals.units} 个单位`}">${metrics.catalogs != null ? `覆盖 <strong>${metrics.catalogs}</strong> 个一级目录` : `覆盖 <strong>${totals.units}</strong> 个单位`}</div>
    </div>
    <div class="kpi-card gold">
      <div class="kpi-label"><span>单位分布与极差</span><span class="kpi-code">最多与最少</span></div>
      <div class="kpi-val-row"><span class="kpi-num gold">${totals.units} 单位 · ${totals.ratio}×</span></div>
      <div class="kpi-meta" title="最高 ${largest.short} ${size(largest.gb)}G · 最低 ${smallest.short} ${size(smallest.gb)}G">最高 <strong class="gold">${clip(largest.short, 4)} ${size(largest.gb)}G</strong> · 最低 <strong>${clip(smallest.short, 4)} ${size(smallest.gb)}G</strong></div>
    </div>`
}

function skillRows(group) {
  return skills.filter(skill => skill.group === group && (state.status === 'all' || inScope(skill, state.status)))
}

export function renderTree() {
  const allOpen = groups.every(group => state.expanded.has(group.index))
  el('btn-expand-all-groups').textContent = allOpen ? '全部收起' : '全部展开'
  el('skill-count').textContent = `${totals.skills} 项`
  el('pill-all').textContent = `全部 ${totals.skills}`
  el('pill-abnormal').textContent = `异常 ${totals.busy + totals.warn}`
  hide('pill-warn', alerts.length > 0)
  if (el('pill-warn')) el('pill-warn').textContent = `告警 ${alerts.length}`
  hide('btn-lock-alert', alerts.length > 0)
  if (el('btn-lock-alert')) el('btn-lock-alert').textContent = `告警 ${alerts.length}`
  el('skill-tree-list').innerHTML = groups.map(group => {
    const items = skillRows(group.index)
    if (!items.length) return ''
    const warn = items.filter(skill => skill.status === 'warn').length
    const busy = items.filter(skill => skill.status === 'busy').length
    const open = state.expanded.has(group.index)
    const badge = warn ? `<span class="group-badge warn">告警 ${warn}</span>` : busy ? `<span class="group-badge busy">高载 ${busy}</span>` : ''
    const rows = items.map(skill => {
      const metric = skill.status === 'warn' ? '告警' : skill.status === 'busy' ? `${skill.qps.toFixed(1)} QPS` : comma(skill.calls)
      return `<button class="skill-row ${skill.index === state.skill ? 'active' : ''}" data-skill-idx="${skill.index}" title="${skill.name} · ${skill.summary}">
        <span class="row-left"><i class="row-dot ${skill.status}"></i><span class="row-code">${skill.id}</span><span class="row-name" title="${skill.name}">${skill.short}</span></span>
        <span class="row-value ${skill.status === 'ok' ? '' : skill.status}">${skill.status === 'ok' ? brief(skill.calls) : metric}</span></button>`
    }).join('')
    return `<div class="group ${open ? 'expanded' : ''}">
      <button class="group-head" data-toggle-group="${group.index}" aria-expanded="${open}">
        <span class="group-left"><span class="group-arrow"><svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4.2 2.4L8.2 6L4.2 9.6"/></svg></span>
        <span class="group-name" title="${group.name}">${group.name}</span></span>
        <span class="group-right">${badge}<span class="group-count">${items.length} 项</span></span></button>
      <div class="group-skills">${rows}</div></div>`
  }).join('')
}

export function renderFeed() {
  el('feed-side').textContent = `${staff.total} 数字员工 · ${totals.bots} 机器人`
  el('dispatch-list').innerHTML = state.feed.slice(0, 2).map(item =>
    `<div class="feed-item ${item.tone}"><span class="feed-msg" title="${item.msg}">${clip(item.msg, 16)}</span><span class="feed-time">${item.time}</span></div>`).join('')
  el('feed-side').title = el('feed-side').textContent
}

export function renderInspector() {
  const skill = skills[state.skill]
  const group = groups[skill.group]
  el('ins-code').textContent = skill.id
  el('ins-name').textContent = skill.name
  el('ins-name').title = skill.name
  el('ins-owner').textContent = `${group.name} · ${skill.owner}`
  el('ins-owner').title = `${group.name} · ${skill.owner}`
  el('ins-status').className = 'status-pill ' + skill.status
  el('ins-status').textContent = skill.status === 'ok' ? '运行正常' : statusName[skill.status]
  el('ins-calls').textContent = comma(skill.calls)
  el('ins-qps').textContent = skill.qps.toFixed(1)
  el('ins-rate').textContent = skill.rate.toFixed(1) + '%'
  el('ins-rate').className = 'stat-value' + (skill.status === 'warn' ? ' warn' : '')
  el('ins-ms').textContent = comma(skill.ms) + 'ms'
  el('ins-ms').className = 'stat-value' + (skill.status === 'warn' ? ' warn' : skill.status === 'busy' ? ' gold' : '')
  const sources = skill.sources
  hide('sources', Boolean(sources))
  if (sources) {
    el('bar-staff').style.width = sources[0] + '%'
    el('bar-bots').style.width = sources[1] + '%'
    el('bar-people').style.width = sources[2] + '%'
    el('pct-staff').textContent = sources[0] + '%'
    el('pct-bots').textContent = sources[1] + '%'
    el('pct-people').textContent = sources[2] + '%'
  }
  el('ins-summary').textContent = skill.summary
  el('ins-summary').title = skill.summary
  el('ins-summary').className = 'summary' + (skill.status === 'warn' ? ' warn' : '')
  el('ov-total-calls').textContent = brief(skills.reduce((sum, item) => sum + item.calls, 0))
  drawWave()
}

export function renderFilter() {
  const cats = hasCategory
    ? `<span class="filter-label">单位分类</span><button class="pill-btn ${state.category ? '' : 'active'}" data-kb-cat="">全部 ${totals.units}</button>`
      + categories.map(item => `<button class="pill-btn ${state.category === item.name ? 'active' : ''}" data-kb-cat="${item.name}" title="${item.name}">${item.name} ${item.count}</button>`).join('')
      + '<span class="filter-gap"></span>'
    : ''
  const today = totals.hasToday ? `<button class="pill-btn ${state.sort === 'todayGb' ? 'active' : ''}" data-kb-sort="todayGb">按今日增量</button>` : ''
  el('library-filter').querySelector('.filter-row').innerHTML = `${cats}<span class="filter-label">排序</span>
    <button class="pill-btn ${state.sort === 'gb' ? 'active' : ''}" data-kb-sort="gb">按容量降序</button>${today}
    <button class="pill-btn ${state.sort === 'id' ? 'active' : ''}" data-kb-sort="id">按单位编号</button>`
  el('btn-focus-top').textContent = `定位最多 ${size(largest.gb)}GB`
  el('btn-focus-tail').textContent = `对比最少 ${size(smallest.gb)}GB`
}

export function renderLibrary() {
  const unit = state.unit != null ? units.find(item => item.id === state.unit) : null
  el('library-count').textContent = `${totals.units} 单位`
  el('btn-kb-reset').style.display = unit ? 'inline-flex' : 'none'
  el('kb-scope-name').textContent = unit ? unit.name : `全部 ${totals.units} 个单位汇总`
  el('kb-scope-name').title = el('kb-scope-name').textContent
  el('kb-scope-sub').title = unit
    ? `${size(unit.gb)} GB · ${size(unit.items)} 万条 · ${comma(unit.docs)} 份`
    : `${size(totals.gb)} GB · ${size(totals.items)} 万条 · ${comma(totals.docs)} 份`
  el('kb-scope-sub').textContent = unit
    ? `${size(unit.gb)} GB · ${size(unit.items)} 万条 · ${comma(unit.docs)} 份${totals.hasToday ? ` · 今日 +${size(unit.todayGb)} GB` : ''}`
    : `${size(totals.gb)} GB · ${size(totals.items)} 万条 · ${comma(totals.docs)} 份`
  const share = unit ? unit.gb / totals.gb : 1
  el('kb-scope-fill').textContent = unit ? `占比 ${(share * 100).toFixed(1)}%` : '全景'
  el('kb-scope-fill').className = 'status-pill ' + (share >= 0.08 ? 'ok' : share >= 0.03 ? 'busy' : 'warn')

  hide('mix-section', hasMix)
  if (hasMix) {
    el('dim-tabs').innerHTML = Object.keys(dimensionName).filter(key => dimensions[key]).map(key =>
      `<button class="tab-chip ${state.dimension === key ? 'active' : ''}" data-dim="${key}">${dimensionName[key]}</button>`).join('')
    const mix = mixRows()
    el('mix-scope').textContent = mix.whole ? '全部单位' : ''
    el('kb-spectral-bars').innerHTML = mix.rows.map((row, i) => {
      const pctText = (row.share * 100).toFixed(1)
      const color = i === 0 ? 'var(--gold)' : i === 1 ? 'var(--cyan)' : 'var(--text-secondary)'
      return `<div class="mix-row"><div class="mix-top"><span class="mix-name" title="${row.label}">${row.label}</span>
        <span class="mix-value">${pctText}% · ${size(row.gb)}G</span></div>
        <div class="mix-track"><div class="mix-fill" style="width:${pctText}%;background:${color}"></div></div></div>`
    }).join('')
    drawRadar(mix.rows)
  }

  hide('trend-section', hasTrend)
  if (hasTrend) {
    const days = trend.days.length, months = trend.months.length
    el('range-tabs').innerHTML = `${days ? `<button class="tab-chip ${state.range === 'days' ? 'active' : ''}" data-range="days">近 ${days} 天</button>` : ''}
      ${months ? `<button class="tab-chip ${state.range === 'months' ? 'active' : ''}" data-range="months">近 ${months} 个月</button>` : ''}`
    drawTrend()
  }

  const docs = docsOf(unit)
  hide('docs-section', docs.length > 0)
  if (docs.length) {
    el('kb-docs-heading').textContent = unit ? `${unit.short} · 代表文档` : '高频引用文档'
    el('docs-count').textContent = `TOP ${String(docs.length).padStart(2, '0')}`
    el('kb-doc-samples').innerHTML = docs.map(doc => `<div class="doc">
      <div class="doc-title" title="${doc.title}">${doc.title}</div>
      <div class="doc-meta"><span class="doc-badge">${doc.tier} · ${doc.format}</span>
      <span>${doc.size} · 引用 ${comma(doc.cites)} 次</span></div></div>`).join('')
  }
}

export function renderAll() {
  renderKpis()
  renderTree()
  renderFeed()
  renderInspector()
  renderFilter()
  renderLibrary()
}

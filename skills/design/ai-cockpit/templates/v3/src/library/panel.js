import { brand, categories, comma, dimensionName, metrics, size, totals, trend, units } from '../../../shared/cockpit.js'
import { dimKeys, hasTrend, largest, mixRows, smallest } from '../data.js'
import { state } from '../state.js'

export function renderLibraryHero() {
  const band = document.getElementById('kb-hero-band')
  const todayGb = totals.hasToday ? `今日净增 <b id="kb-today-gb">+${size(totals.todayGb)} GB</b>` : ''
  const growth = metrics.growth != null ? ` · 环比 <b>${metrics.growth > 0 ? '+' : ''}${metrics.growth}%</b>` : ''
  const todayItems = totals.hasToday ? `今日入库 <b id="kb-today-chunks">+${comma(totals.todayItems)} 条</b>` : ''
  const indexed = metrics.indexed != null ? ` · 向量化 <b>${metrics.indexed}%</b>` : ''
  const catalogs = metrics.catalogs != null ? `一级目录 <b>${metrics.catalogs}</b>` : ''
  const tiers = metrics.tiers ? `${catalogs ? ' · ' : ''}${metrics.tiers}` : ''
  const lock = `<button class="kb-lock-badge" id="kb-lock-badge" type="button" title="返回全部单位"><span id="kb-lock-name">聚焦中</span><span>×</span></button>`
  const recall = metrics.recall != null
    ? `<div class="kb-recall-rail"><span class="recall-kicker">向量检索召回率</span><span class="recall-num" id="kb-recall">${metrics.recall}%</span>${lock}</div>`
    : `<div class="kb-recall-rail">${lock}</div>`
  band.innerHTML = `<div class="kb-topic-chip"><canvas id="canvas-mini-topic"></canvas><span class="kb-chip-sub">${brand.topic} 知识库</span></div>
    <div class="kb-macro-grid">
      <div class="kb-macro-item"><div class="kb-macro-kicker">知识库总容量</div><div class="kb-macro-val-row"><span class="kb-big-num" id="kb-total-gb">${size(totals.gb)}</span><span class="kb-big-unit">GB</span></div><div class="kb-macro-sub">${todayGb}${growth}</div></div>
      <div class="kb-macro-item"><div class="kb-macro-kicker">知识切片总条数</div><div class="kb-macro-val-row"><span class="kb-big-num" id="kb-total-chunks">${size(totals.items)}</span><span class="kb-big-unit">万条</span></div><div class="kb-macro-sub">${todayItems}${indexed}</div></div>
      <div class="kb-macro-item m-amber"><div class="kb-macro-kicker">沉淀文档总份数</div><div class="kb-macro-val-row"><span class="kb-big-num" id="kb-total-docs">${comma(totals.docs)}</span><span class="kb-big-unit amber">份</span></div><div class="kb-macro-sub">${catalogs}${tiers}</div></div>
      <div class="kb-macro-item m-plasma"><div class="kb-macro-kicker">单位覆盖与容量差</div><div class="kb-macro-val-row"><span class="kb-big-num" id="kb-org-gap">${totals.ratio.toFixed(1)}</span><span class="kb-big-unit plasma">× · ${totals.units} 单位</span></div><div class="kb-macro-sub">最大 <b id="kb-max-gb">${largest.gb.toFixed(1)} GB</b> · 最小 <b id="kb-min-gb">${smallest.gb.toFixed(1)} GB</b></div></div>
    </div>${recall}`
}

export function renderLibraryControls() {
  const cats = document.getElementById('kb-cat-filter')
  cats.hidden = !categories.length
  cats.innerHTML = categories.length
    ? `<button class="domain-chip${state.category === 'all' ? ' active' : ''}" data-cat="all" type="button">全部 ${totals.units} 个单位</button>`
      + categories.map(item => `<button class="domain-chip${state.category === item.name ? ' active' : ''}" data-cat="${item.name}" type="button" title="${item.name}">${item.name} (${item.count})</button>`).join('')
    : ''
  const sort = document.getElementById('kb-sort-ctrl')
  sort.innerHTML = `<button class="domain-chip${state.sort === 'gb' ? ' active' : ''}" data-sort="gb" type="button">按容量</button>`
    + (totals.hasToday ? `<button class="domain-chip${state.sort === 'todayGb' ? ' active' : ''}" data-sort="todayGb" type="button">按今日增量</button>` : '')
    + `<button class="domain-chip${state.sort === 'id' ? ' active' : ''}" data-sort="id" type="button">按编号</button>`
  document.getElementById('kb-wall-legend').innerHTML =
    `<span>${totals.units} 个单位 · 宽度与高度代表知识容量</span><span><i class="lg-dot ok"></i>常规</span><span><i class="lg-dot busy"></i>高容量</span>${totals.hasToday ? '<span><i class="lg-dot warn"></i>今日新增</span>' : ''}`
}

function periodTabs() {
  return [
    trend.days.length && `<button class="seg-tab${state.period === 'days' ? ' active' : ''}" data-period="days" type="button">近 ${trend.days.length} 天</button>`,
    trend.months.length && `<button class="seg-tab${state.period === 'months' ? ' active' : ''}" data-period="months" type="button">近 ${trend.months.length} 个月</button>`
  ].filter(Boolean).join('')
}

export function renderDimBars() {
  const box = document.getElementById('dim-bars')
  if (!box || !state.dimension) return
  const unit = state.unit >= 0 ? units[state.unit] : null
  const { rows, whole } = mixRows(state.dimension, unit)
  const max = Math.max(...rows.map(row => row.share), 40)
  const scope = document.getElementById('radar-scope-tag')
  const trendScope = document.getElementById('trend-scope-tag')
  if (scope) scope.textContent = (unit ? unit.short : `全部 ${totals.units} 个单位`) + (whole ? ' · 全部单位' : '')
  if (trendScope) trendScope.textContent = unit ? unit.short : '全部单位'
  box.innerHTML = rows.map((row, i) => {
    const lit = Math.max(1, Math.round(row.share / max * 20))
    const cells = Array.from({ length: 20 }, (_, c) => `<span class="energy-cell${c < lit ? (c >= 16 ? ' lit-hot' : c >= 11 ? ' lit-mid' : ' lit') : ''}"></span>`).join('')
    return `<div class="energy-row${i === state.hoverShare ? ' active' : ''}" data-didx="${i}" title="${row.label}">
      <div class="energy-row-top"><span class="energy-name">${row.label}</span><span class="energy-nums">${row.gb.toFixed(1)} GB<b>${row.share.toFixed(1)}%</b></span></div>
      <div class="energy-cells">${cells}</div></div>`
  }).join('')
}

export function renderSpectrum() {
  const deck = document.getElementById('spectrum-deck')
  const showRadar = dimKeys.length > 0
  const showTrend = hasTrend
  deck.hidden = !showRadar && !showTrend
  document.querySelector('.kb-body')?.classList.toggle('wall-only', deck.hidden)
  if (deck.hidden) return
  const unit = state.unit >= 0 ? units[state.unit] : null
  const scope = unit ? unit.short : `全部 ${totals.units} 个单位`
  deck.innerHTML = `${showRadar ? `<div class="spec-mod mod-radar"><div class="mod-header"><div class="mod-title"><span>知识分布分析</span><span class="mod-scope-tag" id="radar-scope-tag">${scope}</span></div>
      <div class="seg-tabs" id="dim-tabs" role="tablist">${dimKeys.map(key => `<button class="seg-tab${state.dimension === key ? ' active' : ''}" data-dim="${key}" type="button">${dimensionName[key]}</button>`).join('')}</div></div>
      <div class="radar-split"><div class="radar-box"><canvas class="stage-canvas" id="canvas-radar"></canvas></div><div class="energy-bars-list" id="dim-bars"></div></div></div>` : ''}
    ${showTrend ? `<div class="spec-mod mod-trend"><div class="mod-header"><div class="mod-title"><span>知识增量趋势</span><span class="mod-scope-tag" id="trend-scope-tag">${unit ? unit.short : '全部单位'}</span></div>
      <div class="seg-tabs" id="period-tabs" role="tablist">${periodTabs()}</div></div>
      <div class="trend-canvas-wrap"><div class="trend-legend-overlay"><span class="trend-legend-keys"><span><i class="key-swatch bar"></i>容量新增 GB</span><span><i class="key-swatch line"></i>切片总量 万条</span></span><span id="trend-hover-readout">悬停查看明细 · 模拟</span></div>
      <canvas class="stage-canvas" id="canvas-trend"></canvas></div><div class="ingest-terminal" id="kb-ingest-log" aria-label="知识入库动态"></div></div>` : ''}`
  if (showRadar) renderDimBars()
  const badge = document.getElementById('kb-lock-badge')
  if (badge) {
    badge.classList.toggle('visible', state.unit >= 0)
    const name = document.getElementById('kb-lock-name')
    if (name && state.unit >= 0) name.textContent = `聚焦 · ${units[state.unit].short}`
  }
}

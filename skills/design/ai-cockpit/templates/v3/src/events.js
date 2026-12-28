import { attention, views } from './data.js'
import { pushDispatch } from './feed.js'
import { renderLibraryControls, renderSpectrum } from './library/panel.js'
import { bindOverview } from './overview/input.js'
import { sendWave } from './overview/backdrop.js'
import { renderSkillList, selectSkill, setFilter } from './panel.js'
import { palette } from './palette.js'
import { state } from './state.js'
import { showToast } from './toast.js'
import { applyRotate, applyTheme, switchView, updateClock } from './ui.js'
import { skills } from '../../shared/cockpit.js'

export function bindEvents(engines) {
  document.querySelectorAll('.view-tab').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view, engines))
  })
  document.getElementById('shared-kpi-rail').addEventListener('click', event => {
    const station = event.target.closest('.kpi-station')
    if (station) switchView(station.dataset.station, engines)
  })
  document.getElementById('btn-cruise').addEventListener('click', () => {
    applyRotate(!state.rotating)
    showToast(state.rotating ? '画面自动旋转已开启' : '自动旋转已暂停')
  })
  document.getElementById('btn-theme').addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'))
  document.getElementById('btn-refresh').addEventListener('click', () => {
    state.refreshed = performance.now()
    sendWave('ok')
    setTimeout(() => sendWave('busy'), 140)
    if (state.view === 'library' && state.unit >= 0) engines.library.pulse(state.unit)
    else if (state.view === 'staff') engines.staff.refresh()
    else if (state.view === 'bots') engines.bots.refresh()
    else pushDispatch(state.skill)
    updateClock()
    showToast('画面已刷新')
  })

  document.getElementById('v1-quick-filters').addEventListener('click', event => {
    const btn = event.target.closest('.qf-pill')
    if (btn) setFilter(btn.dataset.domain, true)
  })
  document.getElementById('domain-grid').addEventListener('click', event => {
    const tile = event.target.closest('.domain-tile')
    if (!tile) return
    setFilter(state.filter === Number(tile.dataset.domain) ? 'all' : tile.dataset.domain, true)
  })
  const list = document.getElementById('skill-list')
  list.addEventListener('click', event => {
    const head = event.target.closest('.skill-group-hdr')
    if (head) return setFilter(head.dataset.jumpDomain, true)
    const row = event.target.closest('.skill-row')
    if (row) selectSkill(Number(row.dataset.skidx), { pulse: true })
  })
  list.addEventListener('pointerover', event => {
    const row = event.target.closest('.skill-row')
    state.hoverFromList = row ? Number(row.dataset.skidx) : -1
    state.hoverSkill = state.hoverFromList
  })
  list.addEventListener('pointerleave', () => { state.hoverFromList = -1; state.hoverSkill = -1 })
  document.getElementById('neural-ticker-rows').addEventListener('click', event => {
    const line = event.target.closest('.ticker-line')
    if (line) selectSkill(Number(line.dataset.skidx), { scroll: true, pulse: true })
  })
  document.getElementById('btn-jump-warn').addEventListener('click', () => {
    if (!attention.length) return
    const index = attention[state.warnCursor % attention.length]
    state.warnCursor += 1
    setFilter('warn', false)
    selectSkill(index, { scroll: true, pulse: true })
    showToast(`已定位 · ${skills[index].id} ${skills[index].name}`)
  })
  document.getElementById('btn-skill-prev').addEventListener('click', () => selectSkill(state.skill - 1, { scroll: true, pulse: true }))
  document.getElementById('btn-skill-next').addEventListener('click', () => selectSkill(state.skill + 1, { scroll: true, pulse: true }))
  bindOverview(engines.overview)

  document.getElementById('kb-cat-filter').addEventListener('click', event => {
    const btn = event.target.closest('.domain-chip')
    if (!btn) return
    state.category = btn.dataset.cat
    renderLibraryControls()
  })
  document.getElementById('kb-sort-ctrl').addEventListener('click', event => {
    const btn = event.target.closest('.domain-chip')
    if (!btn) return
    state.sort = btn.dataset.sort
    renderLibraryControls()
  })
  document.getElementById('spectrum-deck').addEventListener('click', event => {
    const dim = event.target.closest('[data-dim]')
    const period = event.target.closest('[data-period]')
    if (dim) { state.dimension = dim.dataset.dim; renderSpectrum(); engines.radar = engines.makeRadar(); engines.trend = engines.makeTrend() }
    if (period) { state.period = period.dataset.period; renderSpectrum(); engines.radar = engines.makeRadar(); engines.trend = engines.makeTrend() }
  })
  document.getElementById('spectrum-deck').addEventListener('pointerover', event => {
    const row = event.target.closest('.energy-row')
    state.hoverShare = row ? Number(row.dataset.didx) : -1
  })
  window.addEventListener('cockpit-lock-unit', event => {
    state.unit = state.unit === event.detail ? -1 : event.detail
    renderSpectrum()
    engines.radar = engines.makeRadar()
    engines.trend = engines.makeTrend()
  })
  document.body.addEventListener('click', event => {
    if (event.target.closest('#kb-lock-badge') && state.unit >= 0) {
      state.unit = -1
      renderSpectrum()
      engines.radar = engines.makeRadar()
      engines.trend = engines.makeTrend()
    }
  })

  const keys = { 1: 'overview', 2: views[1], 3: views[2], 4: views[3] }
  window.addEventListener('keydown', event => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return
    if (keys[event.key]) switchView(keys[event.key], engines)
    else if (event.code === 'Space' && event.target.tagName !== 'BUTTON') { event.preventDefault(); applyRotate(!state.rotating) }
    else if (event.key === 'ArrowLeft' && state.view === 'overview') selectSkill(state.skill - 1, { scroll: true, pulse: true })
    else if (event.key === 'ArrowRight' && state.view === 'overview') selectSkill(state.skill + 1, { scroll: true, pulse: true })
    else if (event.key === 'ArrowUp' && state.view === 'staff') engines.staff.stepFloor(1)
    else if (event.key === 'ArrowDown' && state.view === 'staff') engines.staff.stepFloor(-1)
    else if (event.key === 'ArrowUp' && state.view === 'bots') engines.bots.stepFloor(1)
    else if (event.key === 'ArrowDown' && state.view === 'bots') engines.bots.stepFloor(-1)
    else if (event.key === 'Escape' && state.view === 'staff') engines.staff.closeCard()
    else if (event.key === 'Escape' && state.view === 'bots') engines.bots.closeCard()
    else if (event.key === 'Escape' && state.view === 'library' && state.unit >= 0) {
      state.unit = -1
      renderSpectrum()
    }
  })

  let resizeRaf = 0
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf)
    resizeRaf = requestAnimationFrame(() => {
      engines.overview.resize()
      engines.staff.resize()
      engines.bots.resize()
      engines.library.resize()
      engines.radar.resize()
      engines.trend.resize()
    })
  })
}

export { renderSkillList, palette }

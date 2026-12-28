// 按钮、键盘、拖拽和拾取。
import { alerts, groups, now, skills, units } from './data.js'
import { flyTo, orbit, stopFlight, zoom } from './camera.js'
import { flash, scan, scanView } from './effects.js'
import { GOLD } from './palette.js'
import { project } from './math.js'
import { inScope, state } from './state.js'
import { pillars, refreshShelves, routes, shelves } from './world.js'
import { applyTheme, cycleAlert, focusLargest, focusSkill, focusSmallest, focusUnit, refreshScene, switchView } from './actions.js'
import { renderFilter, renderInspector, renderLibrary, renderTree } from './panels.js'
import { drawTrend, trendPoints } from './charts.js'
import { sound } from './audio.js'
import { el, toast } from './ui.js'
import { beamTo } from './effects.js'

let scene = null
let drag = null

function pickSkill(x, y) {
  const view = scene.view()
  let best = -1, bestD = 30
  for (const pillar of pillars) {
    const top = project(view.matrix, [pillar.x, pillar.ground + pillar.height * 0.7, pillar.z], innerWidth, innerHeight)
    const base = project(view.matrix, [pillar.x, pillar.ground + 0.3, pillar.z], innerWidth, innerHeight)
    if (!top.visible && !base.visible) continue
    const dist = Math.min(Math.hypot(top.x - x, top.y - y), Math.hypot(base.x - x, base.y - y))
    if (dist < bestD) { bestD = dist; best = pillar.index }
  }
  return best
}

function pickUnit(x, y) {
  const view = scene.view()
  let best = null, bestD = 42
  for (const slot of shelves) {
    const mid = project(view.matrix, [slot.x, slot.ground + slot.height * 0.55, slot.z], innerWidth, innerHeight)
    const base = project(view.matrix, [slot.x, slot.ground + 0.3, slot.z], innerWidth, innerHeight)
    if (!mid.visible && !base.visible) continue
    const dist = Math.min(Math.hypot(mid.x - x, mid.y - y), Math.hypot(base.x - x, base.y - y))
    if (dist < bestD) { bestD = dist; best = slot.unit.id }
  }
  return best
}

function simulate() {
  const stamp = now().toTimeString().slice(0, 8)
  if (state.view === 'overview') {
    const a = skills[state.skill]
    const b = skills[(state.skill + 7) % skills.length]
    const da = 38 + Math.floor(Math.random() * 64)
    const db = 22 + Math.floor(Math.random() * 45)
    a.calls += da
    a.qps = +(a.qps + 0.3).toFixed(1)
    b.calls += db
    state.feed.unshift({ msg: `模拟增量 · ${a.id} ${a.short} +${da} 次 / ${b.id} +${db} 次`, time: stamp, tone: 'gold' })
    if (state.feed.length > 6) state.feed.pop()
    flash()
    scanView(23, [0.85, 0.71, 0.42])
    sound.beam()
    scene?.rebuildOverview()
    renderTree(); renderInspector()
    el('dispatch-list').innerHTML = state.feed.slice(0, 2).map(item =>
      `<div class="feed-item ${item.tone}"><span class="feed-msg">${item.msg}</span><span class="feed-time">${item.time}</span></div>`).join('')
    toast(`模拟调用：${a.id} ${a.short} 新增 ${da} 次`)
  } else {
    const unit = state.unit != null ? unitsFind(state.unit) : unitsFindRandom()
    const add = +(0.24 + Math.random() * 0.42).toFixed(2)
    const items = Math.round(add * 2650)
    unit.gb = +(unit.gb + add).toFixed(2)
    unit.items = +(unit.items + items / 10000).toFixed(2)
    unit.docs += Math.max(8, Math.round(add * 48))
    unit.todayGb = +(unit.todayGb + add).toFixed(2)
    unit.todayItems += items
    refreshShelves()
    scene?.rebuildShelves()
    const slot = shelves.find(item => item.unit.id === unit.id)
    if (slot) { beamTo(slot); scanView(20, [0.85, 0.71, 0.42]) }
    sound.beam()
    el('intake-text').textContent = `模拟入库：${unit.short} +${add.toFixed(2)} GB · +${items} 条`
    renderLibrary()
    toast(`模拟入库：${unit.short} 新增 ${add.toFixed(2)} GB`)
  }
}

const unitsFind = id => units.find(unit => unit.id === id)
const unitsFindRandom = () => units[Math.floor(Math.random() * Math.min(8, units.length))]

export function bindEvents(runtime) {
  scene = runtime
  const canvas = el('scene')
  el('btn-view-overview').onclick = () => switchView('overview')
  el('btn-view-kb').onclick = () => switchView('library')
  el('kpi-overview').onclick = event => { if (event.target.closest('#btn-jump-kb')) switchView('library') }
  el('btn-autopilot').onclick = () => {
    state.tour = !state.tour
    el('btn-autopilot').classList.toggle('active', state.tour)
  }
  el('btn-simulate').onclick = simulate
  el('btn-scan').onclick = () => { refreshScene(); toast('已刷新当前态势') }
  el('btn-audio').onclick = () => {
    state.sound = !state.sound
    el('btn-audio').classList.toggle('active', state.sound)
    el('audio-label').textContent = state.sound ? '音效开' : '音效关'
    if (state.sound) sound.scan()
  }
  el('btn-theme').onclick = () => applyTheme(state.theme === 'dark' ? 'light' : 'dark', true)
  const menu = el('demo-menu')
  const setMenu = open => {
    menu.hidden = !open
    el('btn-tools').setAttribute('aria-expanded', String(open))
  }
  el('btn-tools').onclick = event => {
    event.stopPropagation()
    setMenu(menu.hidden)
  }
  menu.onclick = event => event.stopPropagation()
  document.addEventListener('click', () => setMenu(false))
  el('btn-expand-all-groups').onclick = () => {
    const open = groups.every(group => state.expanded.has(group.index))
    if (open) { state.expanded.clear(); state.scope = 'all' }
    else groups.forEach(group => state.expanded.add(group.index))
    scene?.rebuildOverview(); renderTree()
  }
  el('btn-reset-overview').onclick = () => {
    state.status = 'all'; state.scope = 'all'
    document.querySelectorAll('#skill-status-pills .filter-pill').forEach(button => button.classList.toggle('active', button.dataset.st === 'all'))
    scene?.rebuildOverview(); renderTree()
    switchView('overview', true)
  }
  el('skill-status-pills').onclick = event => {
    const pill = event.target.closest('[data-st]')
    if (!pill) return
    state.status = pill.dataset.st
    state.scope = pill.dataset.st
    document.querySelectorAll('#skill-status-pills .filter-pill').forEach(button => button.classList.toggle('active', button === pill))
    if (pill.dataset.st === 'abnormal' || pill.dataset.st === 'warn') {
      groups.forEach(group => { if (skills.some(skill => skill.group === group.index && inScope(skill, pill.dataset.st))) state.expanded.add(group.index) })
      const target = alerts[0] ?? skills.find(skill => skill.status === 'busy')
      if (target) focusSkill(target.index, true)
      else { scene?.rebuildOverview(); renderTree() }
    } else {
      scene?.rebuildOverview(); renderTree()
    }
  }
  el('skill-tree-list').onclick = event => {
    const skillBtn = event.target.closest('[data-skill-idx]')
    if (skillBtn) {
      const index = Number(skillBtn.dataset.skillIdx)
      state.scope = skills[index].group
      focusSkill(index, true)
      return
    }
    const groupBtn = event.target.closest('[data-toggle-group]')
    if (!groupBtn) return
    const group = Number(groupBtn.dataset.toggleGroup)
    if (state.expanded.has(group)) {
      state.expanded.delete(group)
      if (state.scope === group) state.scope = 'all'
    } else {
      state.expanded.add(group)
      state.scope = group
      const angle = routes[group].angle
      flyTo({ target: [Math.cos(angle) * 4.5, 2, Math.sin(angle) * 4.5], yaw: -angle * 0.28 + 0.35, pitch: 0.5, dist: 22 }, 0.85, 2)
      scan([0, 2.2, 0], GOLD, 18)
    }
    scene?.rebuildOverview(); renderTree()
  }
  el('btn-prev-skill').onclick = () => focusSkill((state.skill - 1 + skills.length) % skills.length, true)
  el('btn-next-skill').onclick = () => focusSkill((state.skill + 1) % skills.length, true)
  el('btn-lock-alert').onclick = cycleAlert
  const fold = (button, panel) => {
    el(button).onclick = event => {
      el(panel).classList.toggle('collapsed')
      event.target.textContent = el(panel).classList.contains('collapsed') ? '展开' : '收折'
      if (panel === 'library-panel') state.libraryPanel = !el(panel).classList.contains('collapsed')
    }
  }
  fold('toggle-ov-left', 'skills-panel')
  fold('toggle-ov-right', 'detail-panel')
  fold('toggle-kb-right', 'library-panel')
  el('library-filter').onclick = event => {
    const cat = event.target.closest('[data-kb-cat]')
    if (cat) { state.category = cat.dataset.kbCat; renderFilter(); scene?.rebuildShelves(); return }
    const sort = event.target.closest('[data-kb-sort]')
    if (sort) { state.sort = sort.dataset.kbSort; refreshShelves(); renderFilter(); scene?.rebuildShelves() }
  }
  el('btn-focus-top').onclick = focusLargest
  el('btn-focus-tail').onclick = focusSmallest
  el('btn-kb-reset').onclick = () => focusUnit(null, true)
  el('library-panel').onclick = event => {
    const dim = event.target.closest('[data-dim]')
    if (dim) { state.dimension = dim.dataset.dim; renderLibrary(); return }
    const range = event.target.closest('[data-range]')
    if (range) { state.range = range.dataset.range; renderLibrary() }
  }
  el('trend')?.addEventListener('pointermove', event => {
    if (!trendPoints.length) return
    const box = el('trend').getBoundingClientRect()
    const frac = Math.max(0, Math.min(1, (event.clientX - box.left - 10) / Math.max(1, box.width - 20)))
    const index = Math.round(frac * (trendPoints.length - 1))
    if (index !== state.trendHover) { state.trendHover = index; drawTrend() }
  })
  el('trend')?.addEventListener('pointerleave', () => {
    state.trendHover = -1
    el('trend-tip').style.display = 'none'
    drawTrend()
  })
  addEventListener('keydown', event => {
    if (event.target && /INPUT|TEXTAREA/.test(event.target.tagName)) return
    if (event.key === 'Escape') setMenu(false)
    if (event.key === '1') switchView('overview')
    if (event.key === '2') switchView('library')
  })

  if (!scene) return
  canvas.addEventListener('pointerdown', event => {
    drag = { x: event.clientX, y: event.clientY, moved: 0 }
    stopFlight()
  })
  addEventListener('pointermove', event => {
    if (drag) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y
      drag.x = event.clientX; drag.y = event.clientY
      drag.moved += Math.hypot(dx, dy)
      if (drag.moved > 5 && state.tour) { state.tour = false; el('btn-autopilot').classList.remove('active') }
      orbit(dx, dy)
    } else if (state.view === 'overview') {
      state.hoverSkill = pickSkill(event.clientX, event.clientY)
      canvas.style.cursor = state.hoverSkill >= 0 ? 'pointer' : 'grab'
    } else {
      state.hoverUnit = pickUnit(event.clientX, event.clientY)
      canvas.style.cursor = state.hoverUnit != null ? 'pointer' : 'grab'
    }
  })
  addEventListener('pointerup', event => {
    if (!drag) return
    const moved = drag.moved
    drag = null
    if (moved >= 6) return
    if (state.view === 'overview') {
      const hit = pickSkill(event.clientX, event.clientY)
      if (hit >= 0) focusSkill(hit, true)
    } else {
      const hit = pickUnit(event.clientX, event.clientY)
      if (hit != null) focusUnit(state.unit === hit ? null : hit, true)
    }
  })
  canvas.addEventListener('wheel', event => { event.preventDefault(); zoom(event.deltaY) }, { passive: false })
}
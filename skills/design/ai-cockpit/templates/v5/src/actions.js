// 切换视图、选中技能或单位，并带动镜头、扫描和面板一起更新。
import { alerts, largest, skills, smallest, units } from './data.js'
import { LIBRARY_X } from './ground.js'
import { flyTo, jumpTo, shiftTo } from './camera.js'
import { beamTo, flash, scan, scanView } from './effects.js'
import { CYAN, GOLD, RED, STATUS_COLOR } from './palette.js'
import { reduced, saveTheme, state } from './state.js'
import { pillars, refreshShelves, shelfOf } from './world.js'
import { renderInspector, renderLibrary, renderTree } from './panels.js'
import { sound } from './audio.js'
import { el, toast } from './ui.js'
import { redrawCharts } from './charts.js'

let scene = null
export const bindScene = value => { scene = value }

const overviewPose = { target: [0, 1.55, -1.1], yaw: 0, pitch: 0.57, dist: 27.2 }
const libraryPose = () => {
  const rows = Math.ceil(units.length / 5)
  const cols = Math.ceil(units.length / rows)
  const fit = Math.max(0.62, Math.max(cols / 5, rows / 4))
  return {
    target: [LIBRARY_X + (state.libraryPanel ? (innerWidth <= 1366 ? 3.5 : 2.8) : 0) * fit, 0.55, 1.15],
    yaw: 0.14, pitch: 0.62, dist: (innerWidth <= 1366 ? 34.8 : 33.2) * fit
  }
}

function paintView() {
  const library = state.view === 'library'
  el('btn-view-overview').classList.toggle('active', !library)
  el('btn-view-kb').classList.toggle('active', library)
  el('kpi-overview').classList.toggle('hidden', library)
  el('kpi-kb').classList.toggle('hidden', !library)
  el('skills-panel').classList.toggle('hidden', library)
  el('detail-panel').classList.toggle('hidden', library)
  el('library-filter').classList.toggle('hidden', !library)
  el('library-panel').classList.toggle('hidden', !library)
}

export function switchView(view, instant) {
  if (state.view === view && !instant) return
  state.view = view
  paintView()
  const pose = view === 'library' ? libraryPose() : overviewPose
  if (instant || reduced) jumpTo(pose)
  else {
    flyTo(pose, 1.15, 7.5)
    scanView(21, view === 'library' ? [0.98, 0.74, 0.26] : CYAN)
    sound.fly()
  }
  if (view === 'library') renderLibrary()
}

export function focusSkill(index, fly) {
  state.skill = index
  state.expanded.add(skills[index].group)
  if (fly) {
    state.tour = false
    el('btn-autopilot').classList.remove('active')
    const pillar = pillars[index]
    flyTo({ target: [pillar.x * 0.65, pillar.ground + 1.8, pillar.z * 0.65], yaw: Math.atan2(pillar.x, pillar.z) * 0.45, pitch: 0.46, dist: 17.5 }, 0.85, 2.2)
    scan([pillar.x, pillar.ground, pillar.z], STATUS_COLOR[skills[index].status], 16)
    sound.lock()
  }
  scene?.rebuildOverview()
  renderTree()
  renderInspector()
  document.querySelector(`#skill-tree-list [data-skill-idx="${index}"]`)?.scrollIntoView({ block: 'nearest' })
}

export function focusUnit(id, fly) {
  state.unit = id
  if (id != null && fly) {
    const slot = shelfOf(id)
    if (slot) {
      state.tour = false
      el('btn-autopilot').classList.remove('active')
      flyTo({
        target: [slot.x + (state.libraryPanel ? 1.4 : 0), slot.ground + Math.min(3.4, slot.height * 0.55), slot.z],
        yaw: 0.22, pitch: 0.48, dist: 15.8
      }, 0.85, 2)
      scan([slot.x, slot.ground, slot.z], GOLD, 15)
      sound.lock()
    }
  } else if (id == null && fly) flyTo(libraryPose(), 0.85, 2)
  refreshShelves()
  scene?.rebuildShelves()
  renderLibrary()
}

export function applyTheme(theme, persist) {
  state.theme = theme
  document.documentElement.dataset.theme = theme
  el('theme-label').textContent = theme === 'light' ? '深色模式' : '浅色模式'
  if (persist) saveTheme(theme)
  redrawCharts()
}

export function refreshScene() {
  flash()
  scanView(20)
  sound.scan()
}

export function cycleAlert() {
  if (!alerts.length) return
  const skill = alerts[state.alertCycle % alerts.length]
  state.alertCycle++
  focusSkill(skill.index, true)
  toast(`已定位告警技能：${skill.id} ${skill.name}`)
}

export const focusLargest = () => focusUnit(largest.id, true)
export const focusSmallest = () => focusUnit(smallest.id, true)
export const unitById = id => units.find(unit => unit.id === id)

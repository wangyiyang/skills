import { floors, skills, units } from '../../shared/cockpit.js'
import { createRadar } from './charts/radar.js'
import { createTrend } from './charts/trend.js'
import { views } from './data.js'
import { bindEvents } from './events.js'
import { pushDispatch, seedFeed } from './feed.js'
import { renderKpis } from './kpi.js'
import { createLibrary } from './library/scene.js'
import { drawMini } from './library/mini.js'
import { still } from './motion.js'
import { createOverview } from './overview/scene.js'
import { renderFilters, renderGroups, renderLegend, renderSkillList, selectSkill } from './panel.js'
import { drawSpark } from './spark.js'
import { state } from './state.js'
import { createBotTower, createStaffTower } from './tower/index.js'
import { applyRotate, applyTheme, bootLibrary, switchView, updateClock } from './ui.js'

const engines = {
  overview: createOverview(document.getElementById('overview-canvas')),
  staff: createStaffTower(),
  bots: createBotTower(),
  library: createLibrary(),
  radar: { resize() {}, render() {} },
  trend: { resize() {}, render() {} },
  makeRadar: () => createRadar(),
  makeTrend: () => createTrend()
}

let last = performance.now()
state.started = last

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
  last = now
  const time = (now - state.started) / 1000
  if (state.view === 'overview') engines.overview.render(dt, time)
  else if (state.view === 'staff') engines.staff.render(dt, time)
  else if (state.view === 'bots') engines.bots.render(dt, time)
  else {
    drawMini(time)
    engines.library.render(dt, time)
    engines.radar.render(dt, time)
    engines.trend.render()
  }
  if (state.view !== 'library') drawSpark(time)
  requestAnimationFrame(tick)
}

function show(view, index) {
  switchView(view, engines)
  if (index === undefined) {
    if (view === 'overview') selectSkill(state.skill)
    if (view === 'library') state.unit = -1
    if (view === 'staff') engines.staff.closeCard()
    if (view === 'bots') engines.bots.closeCard()
    return
  }
  if (view === 'overview') selectSkill(index, { scroll: true })
  else if (view === 'library') state.unit = index
  else if (view === 'staff' || view === 'bots') {
    const rows = view === 'staff' ? floors.staff : floors.bots
    const tower = view === 'staff' ? engines.staff : engines.bots
    const floor = rows[index]
    if (floor) {
      tower.setFloor(floor.floor)
      tower.openFirst()
    }
  }
}

applyTheme(state.theme)
applyRotate(state.rotating)
renderKpis()
renderFilters()
renderGroups()
renderLegend()
renderSkillList(true)
selectSkill(state.skill, { scroll: true })
bootLibrary()
engines.radar = engines.makeRadar()
engines.trend = engines.makeTrend()
bindEvents(engines)
seedFeed()
updateClock()
setInterval(updateClock, 1000)
if (!still) setInterval(() => pushDispatch(), 2600)
switchView('overview', engines)
engines.overview.resize()
requestAnimationFrame(tick)

window.cockpit = {
  tier: 'v3',
  views,
  count(view) {
    if (view === 'overview') return skills.length
    if (view === 'library') return units.length
    if (view === 'staff') return floors.staff.length
    if (view === 'bots') return floors.bots.length
    return 0
  },
  show,
  theme(name) { applyTheme(name) }
}

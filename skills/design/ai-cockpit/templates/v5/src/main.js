// 进阶档入口：有 WebGL2 就画三维场景，否则改用列表。
import { skills, units, views } from './data.js'
import { reduced, state } from './state.js'
import { createScene } from './scene/render.js'
import { createLabels } from './labels.js'
import { applyTheme, bindScene, focusSkill, focusUnit, switchView } from './actions.js'
import { bindEvents } from './events.js'
import { renderAll } from './panels.js'
import { hideList, showList } from './compat.js'
import { tickClock } from './ui.js'
import { redrawCharts } from './charts.js'

applyTheme(state.theme, false)
renderAll()
tickClock()
setInterval(tickClock, 1000)

const canvas = document.getElementById('scene')
const overlay = document.getElementById('labels')
const scene = createScene(canvas, overlay)
bindScene(scene)
bindEvents(scene)

function paintList() {
  if (scene && !document.body.classList.contains('compat')) return
  showList(index => { focusSkill(index, false); paintList() }, id => { focusUnit(id, false); paintList() })
}

if (scene) {
  scene.start(createLabels(overlay))
  switchView(state.view, true)
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    paintList()
  })
} else {
  switchView('overview', true)
  paintList()
}

if (!reduced) {
  const start = performance.now()
  const targets = [
    ['ov-agents', Number(document.getElementById('ov-agents')?.textContent) || 0, value => String(Math.round(value))],
    ['ov-robots', Number(document.getElementById('ov-robots')?.textContent) || 0, value => String(Math.round(value))],
    ['ov-skills', Number(document.getElementById('ov-skills')?.textContent) || 0, value => String(Math.round(value))],
    ['ov-kb-gb', Number(document.getElementById('ov-kb-gb')?.textContent) || 0, value => value.toFixed(1)]
  ]
  const step = now => {
    const t = Math.min(1, (now - start) / 820)
    const ease = 1 - (1 - t) ** 3
    for (const [id, value, format] of targets) {
      const node = document.getElementById(id)
      if (node) node.textContent = format(value * ease)
    }
    if (t < 1) requestAnimationFrame(step)
    else renderAll()
  }
  requestAnimationFrame(step)
}

addEventListener('resize', redrawCharts)

window.cockpit = {
  tier: 'v5',
  views,
  count: view => (view === 'library' ? units : skills).length,
  show(view, index) {
    state.tour = false
    switchView(view, reduced)
    if (index === undefined) {
      if (view === 'library') focusUnit(null, false)
      paintList()
      return
    }
    if (view === 'library') focusUnit(units[index].id, !reduced)
    else focusSkill(index, !reduced)
    paintList()
  },
  theme(name) { applyTheme(name, false) }
}

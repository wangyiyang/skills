import { views } from './data.js'
import { clockText, dateText } from './clock.js'
import { renderKpis, syncViewTabs } from './kpi.js'
import { renderLibraryControls, renderLibraryHero, renderSpectrum } from './library/panel.js'
import { renderIngest } from './feed.js'
import { saveTheme, state } from './state.js'
import { still } from './motion.js'

export function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark'
  document.documentElement.dataset.theme = state.theme
  document.getElementById('btn-theme').textContent = state.theme === 'dark' ? '浅色模式' : '深色模式'
  saveTheme(state.theme)
}

export function applyRotate(on) {
  state.rotating = Boolean(on) && !still
  document.getElementById('btn-cruise').classList.toggle('cruise-on', state.rotating)
  document.getElementById('btn-cruise-label').textContent = state.rotating ? '自动旋转' : '已暂停'
}

export function updateClock() {
  document.getElementById('live-clock').textContent = clockText()
  document.getElementById('live-date').textContent = dateText()
}

export function switchView(next, engines) {
  state.view = views.includes(next) ? next : 'overview'
  document.getElementById('optical-toast')?.classList.remove('show')
  syncViewTabs()
  renderKpis()
  requestAnimationFrame(() => {
    if (state.view === 'overview') engines.overview.resize()
    else if (state.view === 'staff') engines.staff.resize()
    else if (state.view === 'bots') engines.bots.resize()
    else {
      engines.library.resize()
      engines.radar.resize()
      engines.trend.resize()
      renderSpectrum()
      renderIngest()
      engines.radar = engines.makeRadar()
      engines.trend = engines.makeTrend()
    }
  })
}

export function bootLibrary() {
  renderLibraryHero()
  renderLibraryControls()
  renderSpectrum()
  renderIngest()
}

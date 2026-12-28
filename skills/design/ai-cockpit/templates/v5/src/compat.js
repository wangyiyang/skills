// 没有 WebGL2 时改成可点的技能和单位列表，指标栏和详情仍可用。
import { groups, skills, sortUnits, statusName, totals, units } from './data.js'
import { state } from './state.js'
import { el } from './ui.js'

export function showList(onPickSkill, onPickUnit) {
  document.body.classList.add('compat')
  const panel = el('compat-list')
  panel.hidden = false
  if (state.view === 'library') {
    panel.innerHTML = `<p>当前使用列表模式。启用图形加速后可查看三维场景。</p>` + sortUnits(state.sort).map(unit =>
      `<button data-unit="${unit.id}" aria-pressed="${state.unit === unit.id}"><strong>${unit.short}</strong>${unit.gb} GB</button>`).join('')
    panel.onclick = event => {
      const button = event.target.closest('[data-unit]')
      if (button) onPickUnit(Number(button.dataset.unit))
    }
    return
  }
  panel.innerHTML = `<p>当前使用列表模式。启用图形加速后可查看三维场景。</p>` + groups.map(group => {
    const rows = skills.filter(skill => skill.group === group.index)
    return `<section><h2>${group.name}</h2>${rows.map(skill =>
      `<button data-skill-idx="${skill.index}" aria-pressed="${state.skill === skill.index}"><strong>${skill.short}</strong>${statusName[skill.status]} · ${skill.calls} 次</button>`).join('')}</section>`
  }).join('')
  panel.onclick = event => {
    const button = event.target.closest('[data-skill-idx]')
    if (button) onPickSkill(Number(button.dataset.skillIdx))
  }
}

export const hideList = () => {
  document.body.classList.remove('compat')
  el('compat-list').hidden = true
}

export const listReady = () => totals.skills + units.length > 0

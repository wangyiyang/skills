// 页面状态。动作只改这里，界面和三维画面照着它更新。
import { defaultSkill, dimensionName, dimensions, feedOf, trend } from './data.js'

const THEME_KEY = 'ai-cockpit-theme'

// 系统要求减少动态效果时，镜头和数字直接到位，装饰动画停住
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

function savedTheme() {
  try { return localStorage.getItem(THEME_KEY) } catch { return null }
}
export function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme) } catch { /* 浏览器禁用存储时不影响本次使用 */ }
}

export const state = {
  view: 'overview',
  theme: savedTheme() === 'light' ? 'light' : 'dark',
  tour: true,
  sound: false,
  // 总览。scope 是三维高亮范围，status 是目录筛选，取值见 inScope
  skill: defaultSkill.index,
  hoverSkill: -1,
  scope: 'all',
  status: 'all',
  expanded: new Set([defaultSkill.group]),
  alertCycle: 0,
  feed: feedOf(),
  // 知识库。unit 为 null 表示看全部单位
  unit: null,
  hoverUnit: null,
  category: '',
  sort: 'gb',
  dimension: Object.keys(dimensionName).find(key => dimensions[key]),
  range: trend.days.length ? 'days' : 'months',
  libraryPanel: true,
  trendHover: -1
}

// scope：all 全部、warn 告警、abnormal 告警和高负载、数字表示第几组
export const inScope = (skill, scope) => scope === 'all' || scope === skill.group || scope === skill.status
  || (scope === 'abnormal' && skill.status !== 'ok')
export const inCategory = unit => !state.category || unit.category === state.category

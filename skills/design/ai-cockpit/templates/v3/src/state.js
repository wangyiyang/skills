import { dimKeys, firstSkill, hasTrend } from './data.js'
import { still } from './motion.js'
import { trend } from '../../shared/cockpit.js'

const THEME_KEY = 'ai-cockpit-theme'

function savedTheme() {
  try {
    return localStorage.getItem(THEME_KEY)
  } catch {
    return null
  }
}
export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch { /* 不影响本次使用 */ }
}

export const state = {
  theme: savedTheme() === 'light' ? 'light' : 'dark',
  view: 'overview',
  rotating: !still,
  filter: 'all',
  skill: firstSkill,
  hoverSkill: -1,
  hoverFromList: -1,
  warnCursor: 0,
  category: 'all',
  sort: 'gb',
  unit: -1,
  hoverUnit: -1,
  dimension: dimKeys[0] ?? '',
  hoverShare: -1,
  period: trend.days.length ? 'days' : (hasTrend ? 'months' : ''),
  dispatch: 0,
  feed: [],
  ingest: [],
  started: 0,
  refreshed: -99
}

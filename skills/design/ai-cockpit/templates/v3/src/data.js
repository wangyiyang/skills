import {
  activity, bots, categories, dimensions, floors, groups, metrics, skills, staff, totals, trend, units
} from '../../shared/cockpit.js'

export const views = ['overview', floors.staff.length && 'staff', floors.bots.length && 'bots', 'library'].filter(Boolean)

const having = status => skills.filter(skill => skill.status === status).map(skill => skill.index)
export const attention = having('warn').length ? having('warn') : having('busy')
export const firstSkill = attention[0] ?? 0

export const largest = units.reduce((best, unit) => unit.gb > best.gb ? unit : best)
export const smallest = units.reduce((best, unit) => unit.gb < best.gb ? unit : best)

export const fillOf = unit => Math.round(unit.gb / Math.max(0.01, totals.maxGb) * 100)

export function focusOf(unit) {
  const mix = unit.mix
  if (!mix) return ''
  const pick = key => {
    const labels = dimensions[key]?.labels
    const share = mix[key]
    if (!labels || !share) return ''
    return labels[share.indexOf(Math.max(...share))]
  }
  return [pick('domain'), pick('usage')].filter(Boolean).join(' / ')
}

export const dimKeys = ['domain', 'usage', 'format'].filter(key => dimensions[key]?.labels?.length)
export const hasTrend = Boolean(trend.days.length || trend.months.length)
export const listedStaff = floors.staff.reduce((sum, floor) => sum + floor.members.length, 0)
export const listedBots = floors.bots.reduce((sum, floor) => sum + floor.members.length, 0)

export const groupSkills = index => skills.filter(skill => skill.group === index)
export const skillByIndex = index => skills[index]

export function mixRows(key, unit) {
  const meta = dimensions[key]
  if (!meta) return { whole: false, rows: [] }
  const own = unit?.mix?.[key]
  const share = own ?? meta.share
  const sum = share.reduce((total, part) => total + part, 0) || 1
  const gb = own ? unit.gb : totals.gb
  return {
    whole: Boolean(unit) && !own,
    rows: meta.labels.map((label, i) => ({ label, share: share[i] / sum * 100, gb: gb * share[i] / sum }))
  }
}

export function trendSeries(period, unit) {
  const rows = period === 'months' ? trend.months : trend.days
  const part = unit ? unit.gb / Math.max(0.01, totals.gb) : 1
  return rows.map(point => ({ label: point.label, gb: point.gb * part, items: point.items * part }))
}

export const ingestUnits = units.filter(unit => unit.todayGb > 0)
export { activity, bots, categories, dimensions, floors, groups, metrics, skills, staff, totals, trend, units }

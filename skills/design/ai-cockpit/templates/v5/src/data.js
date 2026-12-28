// 在共用数据之上，整理出这一档要用的默认选中、排序、分布、趋势和代表文档。
import { activity, categories, dimensions, groups, skills, totals, trend, units } from '../../shared/cockpit.js'

export * from '../../shared/cockpit.js'

const first = status => skills.find(skill => skill.status === status)

export const alerts = skills.filter(skill => skill.status === 'warn')
export const views = ['overview', 'library']
export const groupCounts = groups.map((_, group) => skills.filter(skill => skill.group === group).length)
export const largest = units.reduce((best, unit) => unit.gb > best.gb ? unit : best)
export const smallest = units.reduce((best, unit) => unit.gb < best.gb ? unit : best)
export const hasTrend = Boolean(trend.days.length || trend.months.length)
export const hasMix = Boolean(dimensions.domain || dimensions.usage || dimensions.format)
export const hasCategory = categories.length > 0

// 打开页面先看最该处理的：告警、高负载，都没有就看调用最多的
export const defaultSkill = first('warn') ?? first('busy')
  ?? skills.reduce((most, skill) => skill.calls > most.calls ? skill : most)

// key 为 gb、todayGb 时从多到少，为 id 时按编号
export const sortUnits = key => [...units].sort((a, b) => (key === 'id' ? 0 : b[key] - a[key]) || a.id - b.id)

export const feedOf = () => activity.slice(0, 6).map(event => {
  const skill = skills[event.skill]
  const tone = event.status === 'warn' ? 'red' : event.status === 'busy' ? 'gold' : ''
  return { msg: `${event.actor} · ${skill.id} ${skill.short}`, time: `${event.seconds.toFixed(2)} 秒`, tone }
})

// 单位没有自己的分布时用全部单位的，whole 为 true 提醒界面标明
export function mixOf(key, unit) {
  if (!key || !dimensions[key]) return { whole: false, rows: [] }
  const own = unit?.mix?.[key]
  const share = own ?? dimensions[key].share
  const sum = share.reduce((total, part) => total + part, 0) || 1
  const gb = own ? unit.gb : totals.gb
  return {
    whole: Boolean(unit) && !own,
    rows: dimensions[key].labels.map((label, i) => ({ label, share: share[i] / sum, gb: gb * share[i] / sum }))
  }
}

// gb 是当期新增容量。items 给的是期末累计，折线画相邻两期之差；第一期没有上一期可比，为 null。
// 全局始终按趋势数据画。选中单位时其余点按容量比例折算，只有最后一天改用该单位真实今日新增。
export function trendOf(range, unit) {
  if (!range || !trend[range]?.length) return []
  const part = unit ? unit.gb / totals.gb : 1
  const points = trend[range].map(({ label, gb, items }, i, all) => ({
    label, gb: gb * part, items: i ? (items - all[i - 1].items) * part : null
  }))
  if (unit && range === 'days' && totals.hasToday) {
    Object.assign(points.at(-1), { gb: unit.todayGb, items: unit.todayItems / 1e4 })
  }
  return points
}

// 引用最多的代表文档：某个单位的全部，或所有单位里的前两份
export function docsOf(unit) {
  const docs = (unit ? [unit] : units).flatMap(({ samples }) => samples).sort((a, b) => b.cites - a.cites)
  return unit ? docs : docs.slice(0, 2)
}

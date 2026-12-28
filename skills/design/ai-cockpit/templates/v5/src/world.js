// 当前画面用到的线路、技能柱和书架。排序或筛选变化时重算书架。
import { groupCounts, largest, skills, sortUnits, units } from './data.js'
import { planPillars, planRoutes, planShelves, routePoint, trunkPoint } from './layout.js'
import { state } from './state.js'

export const routes = planRoutes(groupCounts)
export const pillars = planPillars(skills, routes)
export let shelves = planShelves(sortUnits(state.sort), largest.gb)

export const refreshShelves = () => { shelves = planShelves(sortUnits(state.sort), largest.gb) }
export const shelfOf = id => shelves.find(slot => slot.unit.id === id)
export const routeAt = (group, t) => routePoint(routes[group], t)
export const trunkAt = t => trunkPoint(t, units.length)

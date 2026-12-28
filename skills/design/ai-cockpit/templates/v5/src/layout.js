// 技能线路、技能柱、单位书架、主题字的空间排布。只做计算，不碰画面。
import { groundHeight, LIBRARY_X } from './ground.js'
import { clamp, lerp } from './math.js'

// 六个方位的角度（度）和线路弯曲。正前方留空，不挡主题字
const SEATS = [
  { angle: 158, curve: 0.14 }, { angle: 204, curve: -0.11 }, { angle: 250, curve: 0.10 },
  { angle: 292, curve: -0.10 }, { angle: 338, curve: 0.12 }, { angle: 24, curve: -0.14 }
]
// 不足六组时，取分布最匀的几个方位
const EVEN = { 2: [0, 4], 3: [0, 3, 5], 4: [0, 2, 3, 5], 5: [0, 1, 3, 4, 5], 6: [0, 1, 2, 3, 4, 5] }
const FIRST_PILLAR = 0.14
const RAISE = { ok: 0, busy: 1.45, warn: 2.35 }

const SHELVES_PER_ROW = 5
const SHELF_GAP = 4.25

// counts 是每组的技能数。last 是最后一根技能柱在线路上的位置，技能少则线路短，柱子不会拉得过稀
export function planRoutes(counts) {
  return counts.map((count, group) => {
    const { angle, curve } = SEATS[EVEN[counts.length][group]]
    return { angle: angle * Math.PI / 180, curve, last: 0.98 - (6 - count) * 0.1 }
  })
}

export function routePoint({ angle, curve }, t) {
  const radius = lerp(4.1, 15.6, t)
  const turn = angle + Math.sin(t * Math.PI * 1.15) * curve
  const x = Math.cos(turn) * radius, z = Math.sin(turn) * radius
  return { x, y: groundHeight(x, z), z, turn }
}

// 柱高表示调用量的相对多少，高负载和告警再加高，一眼能看见
export function planPillars(skills, routes) {
  const calls = skills.map(skill => skill.calls)
  const low = Math.min(...calls), span = Math.max(...calls) - low
  return skills.map(skill => {
    const route = routes[skill.group]
    const gaps = skills.filter(other => other.group === skill.group).length - 1
    const t = gaps ? lerp(FIRST_PILLAR, route.last, skill.slot / gaps) : route.last
    const { x: routeX, z: routeZ, turn } = routePoint(route, t)
    const side = skill.slot % 2 ? -0.42 : 0.42
    const x = routeX - Math.sin(turn) * side, z = routeZ + Math.cos(turn) * side
    const ground = groundHeight(x, z)
    const height = 1.6 + (span ? (skill.calls - low) / span : 0.5) * 2.2 + RAISE[skill.status]
    return { skill, index: skill.index, t, x, z, ground, height, top: ground + height + 0.35 }
  })
}

// 每行最多五个，各行尽量一样多，多出来的放后排，不会剩半行
export function shelfRows(count) {
  const rows = Math.ceil(count / SHELVES_PER_ROW)
  return Array.from({ length: rows }, (_, row) => Math.floor(count / rows) + (row < count % rows ? 1 : 0))
}

// largest 是最大容量，用来把容量换算成高矮；最小的也留出一层，看得见
export function planShelves(units, largest) {
  const rows = shelfRows(units.length)
  let next = 0
  return rows.flatMap((columns, row) => Array.from({ length: columns }, (_, column) => {
    const unit = units[next++]
    const x = LIBRARY_X + (column - (columns - 1) / 2) * SHELF_GAP
    const z = (row - (rows.length - 1) / 2) * SHELF_GAP
    const ratio = clamp(unit.gb / largest, 0.038, 1.15)
    return {
      unit, x, z, ratio, ground: groundHeight(x, z),
      height: 0.52 + ratio ** 0.9 * 5.65,
      stories: clamp(Math.round(1 + ratio ** 0.88 * 6.8), 1, 8),
      footprint: 1.14 + ratio ** 0.5 * 0.34
    }
  }))
}

// 从主题字底座通到书架的主干线
export function trunkPoint(t, unitCount) {
  const columns = shelfRows(unitCount)[0]
  const x = lerp(4.2, LIBRARY_X - (columns - 1) / 2 * SHELF_GAP - 2, t)
  const z = Math.sin(t * Math.PI) * 1.8
  return [x, groundHeight(x, z), z]
}

// 主题字按宽度缩放，两到四个字母都落在底座上；字脚离底座的高度不变。
// stagger 是相邻两个字的落位间隔，字多时缩短，最后一个字也能落稳
export function fitTitle(width, letters) {
  const scale = Math.min(2.3, 9.672 / width)
  return { scale, height: groundHeight(0, 0) + 0.968 + 0.76 * scale, stagger: Math.min(0.14, 0.32 / (letters - 1)) }
}

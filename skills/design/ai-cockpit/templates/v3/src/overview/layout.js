// 总览画面的几何，只有计算，测试直接引用
import { TAU, clamp, rotate } from '../math.js'

// 六条轨道的倾角、缩放和转速，正负转速交替
const ORBITS = [
  { tiltX: 0.42, tiltZ: -0.34, yaw: 0.12, scale: 1.00, speed: 0.048 },
  { tiltX: -0.46, tiltZ: 0.30, yaw: 1.15, scale: 0.94, speed: -0.042 },
  { tiltX: 0.24, tiltZ: 0.56, yaw: 2.18, scale: 1.04, speed: 0.052 },
  { tiltX: -0.26, tiltZ: -0.54, yaw: 3.22, scale: 0.96, speed: -0.046 },
  { tiltX: 0.64, tiltZ: 0.14, yaw: 4.28, scale: 1.02, speed: 0.044 },
  { tiltX: -0.62, tiltZ: -0.16, yaw: 5.30, scale: 0.92, speed: -0.040 }
]
// 组数不足六个时，取轨道面夹角最大的几条，画面才不会偏向一边
const SPREAD = { 2: [3, 4], 3: [0, 2, 3], 4: [0, 3, 4, 5], 5: [0, 2, 3, 4, 5], 6: [0, 1, 2, 3, 4, 5] }
export const pickOrbits = count => SPREAD[count].map(i => ORBITS[i])

// 大字宽度。以三个字母为基准：两个字母收窄并长高，四个字母略放宽，始终留在星环里面
const BASE_ASPECT = 110 / 30
export const wordWidth = (base, aspect) => {
  const scaled = base * Math.sqrt(aspect / BASE_ASPECT)
  if (aspect > BASE_ASPECT * 1.2) return Math.min(base * 0.74, scaled)
  return Math.min(base * 1.12, scaled)
}

// 画面各部分的大小。top、bottom 是给顶部筛选和底部图例留出的安全线
export function stageSize(w, h, zoom) {
  const top = 46, bottom = h - 42
  const word = clamp(Math.min(w * 0.34, h * 0.54), 248, 404) * (0.94 + (zoom - 1) * 0.45)
  const rx = clamp(Math.min(w * 0.375, h * 0.56), 232, 448) * zoom
  const ry = clamp((bottom - top) * 0.425, 146, 260) * zoom
  return { top, bottom, word, rx, ry, rz: rx * 0.80, ring: Math.min(word * 0.64, ry * 0.95), fov: clamp(w * 0.96, 760, 1180) * zoom }
}

// 组内技能按实际数量均分一圈，内外交错；各组再错开一个角度
export const slotAngle = (slot, count, group) => slot / count * TAU + group * 0.52
export const slotRadius = slot => 0.94 + (slot % 2 ? -0.05 : 0.08)

export function orbitPoint(orbit, angle, radius, { rx, ry, rz }) {
  const reach = orbit.scale * radius
  const point = rotate(Math.cos(angle) * rx * reach, 0, Math.sin(angle) * rz * reach, orbit.tiltX, orbit.yaw, orbit.tiltZ)
  return { x: point.x, y: point.y * (ry / rx) * 1.48, z: point.z }
}

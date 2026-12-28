// 镜头绕目标点转动：切换视图时沿弧线飞过去，其余时候向目标位置缓动。
import { clamp, lerp, lookAt, multiply, perspective } from './math.js'
import { reduced } from './state.js'

const FIELD_OF_VIEW = 44 * Math.PI / 180
const TURN = Math.PI * 2

let current = { target: [0, 0, 0], yaw: 0, pitch: 0, dist: 1 }
let goal = current
let flight = null

const blend = (a, b, t) => ({
  target: a.target.map((value, axis) => lerp(value, b.target[axis], t)),
  yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), dist: lerp(a.dist, b.dist, t)
})

export function jumpTo(point) {
  current = goal = { ...point }
  flight = null
}

// arc 是飞行途中抬高、拉远的幅度
export function flyTo(point, seconds, arc) {
  if (reduced) return jumpTo(point)
  // 自动巡览会一直累加角度，换成离当前最近的同向角度，免得飞回来时连转几圈
  goal = { ...point, yaw: point.yaw + Math.round((current.yaw - point.yaw) / TURN) * TURN }
  flight = { from: current, t: 0, seconds, arc }
}

export const stopFlight = () => { flight = null }
export function orbit(dx, dy) {
  goal = { ...goal, yaw: goal.yaw - dx * 0.0052, pitch: clamp(goal.pitch + dy * 0.0046, 0.22, 1.26) }
}
export function zoom(amount) {
  flight = null
  goal = { ...goal, dist: clamp(goal.dist + amount * 0.018, 10.5, 42) }
}
// 只挪目标点，保留使用者已经转好的角度和远近
export const shiftTo = (target, seconds, arc) => flyTo({ ...goal, target }, seconds, arc)

export function stepCamera(dt, touring) {
  if (!flight) {
    if (touring) goal = { ...goal, yaw: goal.yaw + dt * 0.075 }
    current = reduced ? goal : blend(current, goal, Math.min(1, dt * 7.5))
    return
  }
  flight.t = Math.min(1, flight.t + dt / flight.seconds)
  const { from, t, arc } = flight
  const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
  const lift = Math.sin(t * Math.PI) * arc
  current = blend(from, goal, eased)
  current.target[1] += lift * 0.35
  current.dist += lift
  if (t === 1) flight = null
}

export function viewFrom(aspect) {
  const { target, yaw, pitch, dist } = current
  const flat = Math.cos(pitch) * dist
  const eye = [target[0] + Math.sin(yaw) * flat, target[1] + Math.sin(pitch) * dist, target[2] + Math.cos(yaw) * flat]
  return { eye, matrix: multiply(perspective(FIELD_OF_VIEW, aspect, 0.3, 180), lookAt(eye, target)) }
}

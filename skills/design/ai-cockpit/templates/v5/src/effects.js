// 随时间变化的画面量：主题过渡、开场、书架升起、扫描波、入库光束。
import { LIBRARY_X } from './ground.js'
import { clamp, lerp } from './math.js'
import { CYAN, GOLD } from './palette.js'
import { reduced, state } from './state.js'

const SCAN_LIMIT = 38.5
const IDLE_SECONDS = 9.5
const CENTER = { overview: [0, 2.2, 0], library: [LIBRARY_X, 1, 0] }

export const effects = {
  light: 0,     // 0 深色，1 浅色
  reveal: 0,    // 主题字落位进度
  rise: 0.25,   // 书架升起进度，看总览时压低，不抢画面
  pulse: 0,     // 主题字闪亮
  scan: null,   // 地面扫描波 { origin, color, speed, radius, strength }
  intake: null  // 入库光束 { shelf, t }
}
let idle = 0

export function scan(origin, color, speed) {
  if (!reduced) effects.scan = { origin, color, speed, radius: 0.2, strength: 1 }
}
export const scanView = (speed, color = state.view === 'overview' ? CYAN : GOLD) => scan(CENTER[state.view], color, speed)
export function flash() {
  if (!reduced) effects.pulse = 1
}
export function beamTo(shelf) {
  if (!reduced) effects.intake = { shelf, t: 0 }
}

function stepScan(dt) {
  idle += dt
  if (!effects.scan && idle > IDLE_SECONDS) {
    idle = 0
    scanView(16.5)
  }
  const wave = effects.scan
  if (!wave) return
  wave.radius += dt * wave.speed
  wave.strength = clamp(1 - wave.radius / 38, 0, 1)
  if (wave.radius > SCAN_LIMIT) effects.scan = null
}

export function stepEffects(dt) {
  const light = state.theme === 'light' ? 1 : 0
  const rise = state.view === 'library' ? 1 : 0.32
  if (reduced) {
    Object.assign(effects, { light, rise, reveal: 1 })
    return
  }
  effects.light = clamp(effects.light + Math.sign(light - effects.light) * dt / 0.55, 0, 1)
  effects.reveal = Math.min(1, effects.reveal + dt * 0.85)
  effects.rise = lerp(effects.rise, rise, Math.min(1, dt * 3.8))
  effects.pulse = Math.max(0, effects.pulse - dt * 1.1)
  stepScan(dt)
  if (effects.intake) {
    effects.intake.t += dt * 0.68
    if (effects.intake.t >= 1) effects.intake = null
  }
}

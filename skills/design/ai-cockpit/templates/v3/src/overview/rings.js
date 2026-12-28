import { circle, glow, line, polyline, radial } from '../canvas.js'
import { TAU, clamp, project, rotate } from '../math.js'
import { still } from '../motion.js'

// 大字外面三道转动的环，t 是时间，turn 返回三个方向的转角
const RINGS = [
  { size: 1.20, turn: t => [0.82 + t * 0.14, t * 0.19, 0.35], parts: 4, color: 'ringSide', width: 1.15 },
  { size: 1.03, turn: t => [-0.55 - t * 0.18, -t * 0.24, -0.42], parts: 6, color: 'ringMain', width: 1.55, ticks: true },
  { size: 0.85, turn: t => [0.26, t * 0.32, 0.78 - t * 0.15], parts: 3, color: 'ringGold', width: 1.35 }
]

function onRing(angle, radius, turn, camera) {
  const point = rotate(Math.cos(angle) * radius, 0, Math.sin(angle) * radius, ...turn)
  return project(point.x, point.y, point.z, camera)
}

function drawRing({ ctx, camera }, radius, turn, parts) {
  const steps = Math.max(8, Math.round(72 / parts))
  for (let part = 0; part < parts; part++) {
    polyline(ctx, Array.from({ length: steps + 1 }, (_, i) => onRing((part + i / steps * 0.68) / parts * TAU, radius, turn, camera)))
    ctx.stroke()
  }
}

function drawTicks({ ctx, camera }, radius, turn) {
  ctx.lineWidth = 0.95
  for (let i = 0; i < 36; i++) {
    const angle = i / 36 * TAU
    const inner = onRing(angle, radius - (i % 3 ? 4 : 8), turn, camera)
    const outer = onRing(angle, radius + 2, turn, camera)
    line(ctx, inner.x, inner.y, outer.x, outer.y)
    ctx.stroke()
  }
}

function drawBeads({ ctx, pal, camera, size }, t) {
  for (let i = 0; i < 6; i++) {
    const even = i % 2 === 0
    const ring = RINGS[even ? 1 : 2]
    const at = onRing(t * (even ? 0.55 : -0.42) + i * TAU / 6, size.ring * ring.size, ring.turn(t), camera)
    const color = even ? pal.status.ok : pal.status.busy
    circle(ctx, at.x, at.y, 2.5 * clamp(at.scale, 0.7, 1.3))
    ctx.fillStyle = color
    if (!pal.light) glow(ctx, color, 9)
    ctx.fill()
    ctx.shadowBlur = 0
  }
}

function drawSweep({ ctx, pal, camera, size, time }) {
  const reach = size.ring * 1.26
  ctx.save()
  ctx.translate(camera.cx, camera.cy)
  ctx.rotate(time * 0.65)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, reach, -0.22, 0.22)
  ctx.closePath()
  ctx.fillStyle = radial(ctx, 0, 0, 12, 0, 0, reach, [[0, pal.light ? 'rgba(2,132,199,0.10)' : 'rgba(0,234,255,0.14)'], [1, 'rgba(0,234,255,0)']])
  ctx.fill()
  ctx.restore()
}

export function drawRings(frame) {
  const { ctx, pal, size, time } = frame
  const t = still ? 0.4 : time
  ctx.save()
  ctx.lineCap = 'round'
  for (const { size: scale, turn, parts, color, width, ticks } of RINGS) {
    ctx.strokeStyle = pal[color]
    ctx.lineWidth = width
    drawRing(frame, size.ring * scale, turn(t), parts)
    if (ticks) drawTicks(frame, size.ring * scale, turn(t))
  }
  drawBeads(frame, t)
  ctx.restore()
  if (!still) drawSweep(frame)
}

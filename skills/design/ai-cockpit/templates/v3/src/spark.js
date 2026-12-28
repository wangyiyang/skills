import { metrics } from '../../shared/cockpit.js'
import { palette } from './palette.js'
import { still } from './motion.js'

const buffer = Array.from({ length: 24 }, (_, i) => 41.2 + Math.sin(i * 0.6) * 2.1 + Math.cos(i * 1.3) * 0.9)

export function drawSpark(time) {
  const canvas = document.getElementById('llm-spark-canvas')
  if (!canvas || !metrics.tokens) return
  const w = 52, h = 20
  const ratio = Math.min(devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(w * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  const ctx = canvas.getContext('2d')
  const pal = palette()
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.beginPath()
  buffer.forEach((value, i) => {
    const x = i / (buffer.length - 1) * (w - 4) + 2
    const jitter = still ? 0 : Math.sin(time * 4.5 + i * 0.7) * 0.45
    const y = h - 3 - Math.min(0.95, Math.max(0.08, (value + jitter - 37) / 11)) * (h - 6)
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
  })
  ctx.strokeStyle = pal.status.ok
  ctx.lineWidth = 1.45
  if (!pal.light) {
    ctx.shadowColor = pal.status.ok
    ctx.shadowBlur = 5
  }
  ctx.stroke()
  ctx.shadowBlur = 0
}

import { glyphRails } from '../../../shared/glyphs.js'
import { brand } from '../../../shared/cockpit.js'
import { palette } from '../palette.js'
import { still } from '../motion.js'

const rails = glyphRails(brand.topic)

export function drawMini(time) {
  const canvas = document.getElementById('canvas-mini-topic')
  if (!canvas) return
  const w = 126, h = 36
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = w * ratio
  canvas.height = h * ratio
  const ctx = canvas.getContext('2d')
  const pal = palette()
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const padX = 4, padY = 4
  const sx = (w - padX * 2) / rails.cols
  const sy = (h - padY * 2) / rails.rows
  ctx.lineCap = 'round'
  rails.rails.forEach((rail, i) => {
    const x0 = padX + rail.c0 * sx
    const x1 = padX + rail.c1 * sx
    const y = padY + rail.row * sy
    const color = pal.fiber[rail.sym]
    ctx.strokeStyle = color
    ctx.lineWidth = 1.25
    ctx.globalAlpha = 0.88
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
    ctx.stroke()
    if (!still && rail.c1 - rail.c0 > 10 && i % 3 === 0) {
      const at = (time * 0.55 + i * 0.17) % 1
      ctx.fillStyle = pal.light ? color : '#FFFFFF'
      ctx.globalAlpha = 0.95
      ctx.beginPath()
      ctx.arc(x0 + (x1 - x0) * at, y, 1.15, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  ctx.globalAlpha = 1
}

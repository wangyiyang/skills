import { MONO, SANS, arc, fitText, glow } from './canvas.js'
import { TAU, clamp } from './math.js'
import { still } from './motion.js'

const HEIGHT = 48

// 圈住目标的准星：外圈四段、内圈三段，反向慢转
function drawAim(ctx, pal, target, color, time, outer) {
  ctx.save()
  ctx.translate(target.x, target.y)
  ctx.save()
  if (!still) ctx.rotate(time * 1.05)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.65
  glow(ctx, color, pal.light ? 4 : 11)
  for (let i = 0; i < 4; i++) {
    arc(ctx, 0, 0, outer, i * TAU / 4 - 0.38, i * TAU / 4 + 0.38)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  if (!still) ctx.rotate(-time * 1.55)
  ctx.strokeStyle = pal.hairline
  ctx.lineWidth = 1.05
  for (let i = 0; i < 3; i++) {
    arc(ctx, 0, 0, 13, i * TAU / 3 - 0.45, i * TAU / 3 + 0.45)
    ctx.stroke()
  }
  ctx.restore()

  ctx.strokeStyle = pal.hairline
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    ctx.moveTo(x * (outer + 7), y * (outer + 7))
    ctx.lineTo(x * (outer - 2), y * (outer - 2))
  }
  ctx.stroke()
  ctx.restore()
}

// 准星旁边的两行说明卡。area 是画布宽高，卡片不超出它
export function drawCallout({ ctx, w, h, pal, time }, target, title, detail, color) {
  const outer = 20 + (still ? 0 : Math.sin(time * 5) * 1.5)
  drawAim(ctx, pal, target, color, time, outer)

  ctx.save()
  const titleFont = `600 12px ${SANS}`, detailFont = `500 12px ${MONO}`
  ctx.font = titleFont
  const titleWidth = ctx.measureText(title).width
  ctx.font = detailFont
  const width = clamp(Math.ceil(Math.max(titleWidth, ctx.measureText(detail).width)) + 26, 224, 344)
  const onRight = target.x < w * 0.52
  const x = clamp(onRight ? target.x + 28 : target.x - width - 28, 16, w - width - 16)
  const y = clamp(target.y - HEIGHT / 2, 48, Math.max(50, h - HEIGHT - 86))

  const side = onRight ? -1 : 1
  const edge = onRight ? x : x + width
  ctx.beginPath()
  ctx.moveTo(target.x - side * (outer + 4), target.y)
  ctx.lineTo(edge + side * 10, y + 14)
  ctx.lineTo(edge, y + 14)
  ctx.strokeStyle = pal.hairline
  ctx.lineWidth = 1.1
  ctx.stroke()

  if (pal.light) {
    glow(ctx, 'rgba(10, 25, 47, 0.14)', 14)
    ctx.shadowOffsetY = 4
  }
  ctx.fillStyle = pal.calloutBg
  ctx.fillRect(x, y, width, HEIGHT)
  ctx.shadowBlur = ctx.shadowOffsetY = 0
  ctx.fillStyle = color
  ctx.fillRect(x, y, width, 2)
  ctx.fillRect(x, y + HEIGHT - 6, 2, 6)
  ctx.fillRect(x + width - 2, y + HEIGHT - 6, 2, 6)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = titleFont
  ctx.fillStyle = pal.calloutTitle
  ctx.fillText(fitText(ctx, title, width - 20), x + 10, y + 20)
  ctx.font = detailFont
  ctx.fillStyle = pal.calloutSub
  ctx.fillText(fitText(ctx, detail, width - 20), x + 10, y + 38)
  ctx.restore()
}

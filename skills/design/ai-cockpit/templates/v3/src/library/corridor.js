import { line, linear, radial } from '../canvas.js'
import { still } from '../motion.js'

const STRUTS = [
  [-1.08, -0.98], [-0.55, -0.98], [0, -0.98], [0.55, -0.98], [1.08, -0.98],
  [-1.08, 0.98], [-0.55, 0.98], [0, 0.98], [0.55, 0.98], [1.08, 0.98],
  [-1.08, -0.42], [-1.08, 0.15], [1.08, -0.42], [1.08, 0.15]
]

export function drawCorridor({ ctx, w, h, pal, time, proj }) {
  const vp = proj(0, -0.04, 2.2)
  ctx.fillStyle = pal.light
    ? radial(ctx, vp.x, vp.y, 4, vp.x, vp.y, Math.max(w, h) * 0.65, [[0, `rgba(${pal.cyanRgb}, 0.15)`], [0.4, `rgba(${pal.cobaltRgb}, 0.05)`], [1, 'rgba(238, 244, 250, 0)']])
    : radial(ctx, vp.x, vp.y, 4, vp.x, vp.y, Math.max(w, h) * 0.65, [[0, `rgba(${pal.cyanRgb}, 0.22)`], [0.28, `rgba(${pal.cobaltRgb}, 0.10)`], [0.6, `rgba(${pal.amberRgb}, 0.035)`], [1, 'rgba(3, 8, 18, 0)']])
  ctx.fillRect(0, 0, w, h)

  STRUTS.forEach(([x, y], i) => {
    const front = proj(x, y, -0.05)
    const deep = proj(x * 0.65, y * 0.65, 2.1)
    line(ctx, deep.x, deep.y, front.x, front.y)
    ctx.strokeStyle = linear(ctx, deep.x, deep.y, front.x, front.y, [[0, `rgba(${pal.cyanRgb}, 0.02)`], [0.65, `rgba(${pal.cyanRgb}, 0.12)`], [1, `rgba(${pal.cyanRgb}, 0.24)`]])
    ctx.lineWidth = i % 2 === 0 ? 1 : 0.65
    ctx.stroke()
  })

  for (let k = -5; k <= 5; k++) {
    const top = proj(k * 0.20, -0.98, 0.55 + Math.abs(k) * 0.11)
    const bot = proj(k * 0.20, 0.98, 0.55 + Math.abs(k) * 0.11)
    const pulse = still ? 0.55 : 0.42 + 0.38 * Math.sin(time * 1.15 + k * 1.2)
    const rgb = Math.abs(k) === 1 || Math.abs(k) === 3 ? pal.amberRgb : pal.cyanRgb
    line(ctx, top.x, top.y, bot.x, bot.y)
    ctx.strokeStyle = linear(ctx, top.x, top.y, bot.x, bot.y, [[0, `rgba(${rgb}, 0)`], [0.45, `rgba(${rgb}, ${(pulse * (pal.light ? 0.14 : 0.22)).toFixed(3)})`], [1, `rgba(${rgb}, 0)`]])
    ctx.lineWidth = Math.abs(k) % 2 === 0 ? 2 : 1
    ctx.stroke()
  }

  ;[0.22, 0.55, 0.98, 1.52].forEach((dz, i) => {
    const c = [proj(-1.02, -0.92, dz), proj(1.02, -0.92, dz), proj(1.02, 0.92, dz), proj(-1.02, 0.92, dz)]
    ctx.strokeStyle = `rgba(${pal.cyanRgb}, ${(0.16 - i * 0.03).toFixed(2)})`
    ctx.lineWidth = 0.85
    ctx.beginPath()
    c.forEach((p, n) => n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))
    ctx.closePath()
    ctx.stroke()
  })

  for (let gz = 0; gz <= 1.2; gz += 0.24) {
    const left = proj(-1.05, 0.94, gz), right = proj(1.05, 0.94, gz)
    line(ctx, left.x, left.y, right.x, right.y)
    ctx.strokeStyle = `rgba(${pal.cyanRgb}, ${(0.18 - gz * 0.11).toFixed(2)})`
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
}

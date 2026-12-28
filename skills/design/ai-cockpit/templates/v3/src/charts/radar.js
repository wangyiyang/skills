import { SANS, arc, circle, createSurface, fitText, radial } from '../canvas.js'
import { TAU, clamp, lerp } from '../math.js'
import { still } from '../motion.js'
import { palette } from '../palette.js'
import { mixRows, units } from '../data.js'
import { state } from '../state.js'

export function createRadar() {
  const canvas = document.getElementById('canvas-radar')
  if (!canvas) return { resize() {}, render() {} }
  const surface = createSurface(canvas)
  let smooth = []

  function resize() { surface.resize() }

  function render(dt, time) {
    if (!state.dimension) return
    if (surface.w < 10 || surface.h < 10) resize()
    if (surface.w < 10 || surface.h < 10) return
    const pal = palette()
    const unit = state.unit >= 0 ? units[state.unit] : null
    const { rows } = mixRows(state.dimension, unit)
    if (smooth.length !== rows.length) smooth = rows.map(row => row.share)
    rows.forEach((row, i) => { smooth[i] = still ? row.share : lerp(smooth[i], row.share, clamp(dt * 8, 0.1, 0.4)) })
    surface.clear()
    const ctx = surface.ctx
    const { w, h } = surface
    const cx = w * 0.5, cy = h * 0.51
    const R = Math.max(22, Math.min(w * 0.255, h * 0.34))
    const n = rows.length
    const maxVal = Math.max(32, Math.max(...rows.map(row => row.share)) * 1.15)

    for (let ring = 1; ring <= 4; ring++) {
      const rr = R * ring / 4
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + i * TAU / n
        const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
      }
      ctx.closePath()
      ctx.strokeStyle = ring === 4 ? `rgba(${pal.cyanRgb}, 0.36)` : pal.grid
      ctx.lineWidth = ring === 4 ? 1.1 : 0.7
      ctx.stroke()
    }

    ctx.font = `600 12px ${SANS}`
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + i * TAU / n
      const ax = cx + Math.cos(ang) * R, ay = cy + Math.sin(ang) * R
      ctx.strokeStyle = i === state.hoverShare ? pal.amber : pal.grid
      ctx.lineWidth = i === state.hoverShare ? 1.3 : 0.7
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ax, ay); ctx.stroke()
      const label = fitText(ctx, rows[i].label, 72)
      const cosA = Math.cos(ang), sinA = Math.sin(ang)
      let lx = ax + (cosA > 0.2 ? 6 : cosA < -0.2 ? -6 : 0)
      const ly = clamp(ay + (sinA > 0.5 ? 12 : sinA < -0.5 ? -11 : sinA * 5), 12, h - 12)
      ctx.fillStyle = i === state.hoverShare ? pal.amber : pal.muted
      ctx.textAlign = cosA > 0.2 ? 'left' : cosA < -0.2 ? 'right' : 'center'
      ctx.textBaseline = 'middle'
      const tw = ctx.measureText(label).width
      if (ctx.textAlign === 'left' && lx + tw > w - 3) lx = w - 3 - tw
      if (ctx.textAlign === 'right' && lx - tw < 3) lx = 3 + tw
      ctx.fillText(label, lx, ly)
    }

    if (!still) {
      const sweep = (time * 0.9) % TAU
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      arc(ctx, cx, cy, R, sweep - 0.55, sweep)
      ctx.closePath()
      ctx.fillStyle = radial(ctx, cx, cy, 2, cx, cy, R, [[0, `rgba(${pal.cyanRgb}, 0.04)`], [1, `rgba(${pal.cyanRgb}, 0.16)`]])
      ctx.fill()
      ctx.restore()
    }

    const pts = smooth.map((value, i) => {
      const ang = -Math.PI / 2 + i * TAU / n
      const r = clamp(value / maxVal, 0.12, 1) * R
      return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r }
    })
    ctx.beginPath()
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))
    ctx.closePath()
    ctx.fillStyle = `rgba(${pal.cyanRgb}, ${pal.light ? '0.18' : '0.24'})`
    ctx.fill()
    ctx.strokeStyle = pal.cyan
    ctx.lineWidth = 1.7
    ctx.stroke()
    pts.forEach((p, i) => {
      const hi = i === state.hoverShare
      circle(ctx, p.x, p.y, hi ? 4.2 : 2.6)
      ctx.fillStyle = hi ? pal.amber : pal.cyan
      ctx.fill()
    })
  }

  return { resize, render }
}

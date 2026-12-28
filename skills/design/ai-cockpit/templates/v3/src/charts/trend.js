import { MONO, circle, createSurface, linear } from '../canvas.js'
import { clamp } from '../math.js'
import { palette } from '../palette.js'
import { trendSeries, units } from '../data.js'
import { state } from '../state.js'

export function createTrend() {
  const canvas = document.getElementById('canvas-trend')
  const readout = document.getElementById('trend-hover-readout')
  if (!canvas) return { resize() {}, render() {} }
  const surface = createSurface(canvas)
  let hover = -1

  canvas.addEventListener('pointermove', event => {
    const data = trendSeries(state.period, state.unit >= 0 ? units[state.unit] : null)
    const rect = canvas.getBoundingClientRect()
    const frac = clamp((event.clientX - rect.left - 28) / Math.max(1, surface.w - 60), 0, 1)
    hover = Math.round(frac * Math.max(0, data.length - 1))
  })
  canvas.addEventListener('pointerleave', () => {
    hover = -1
    if (readout) readout.textContent = '悬停查看明细 · 模拟'
  })

  function resize() { surface.resize() }

  function render() {
    if (!state.period) return
    if (surface.w < 10 || surface.h < 10) resize()
    if (surface.w < 10 || surface.h < 10) return
    const pal = palette()
    const data = trendSeries(state.period, state.unit >= 0 ? units[state.unit] : null)
    const n = data.length
    if (!n) return
    surface.clear()
    const ctx = surface.ctx
    const { w, h } = surface
    const padL = 30, padR = 34, padT = 24, padB = 18
    const gw = Math.max(30, w - padL - padR)
    const gh = Math.max(24, h - padT - padB)
    ctx.strokeStyle = pal.grid
    ctx.lineWidth = 0.7
    for (let r = 0; r <= 3; r++) {
      const y = padT + gh * r / 3
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke()
    }
    const maxGb = Math.max(...data.map(d => d.gb)) * 1.25 || 1
    const minCh = Math.min(...data.map(d => d.items)) * 0.88
    const maxCh = Math.max(...data.map(d => d.items)) * 1.06 || 1
    const stepX = n > 1 ? gw / (n - 1) : gw
    const barW = clamp(stepX * 0.46, 5, 22)
    ctx.font = `600 12px ${MONO}`
    ctx.fillStyle = pal.cyan
    ctx.textAlign = 'right'
    ctx.fillText(maxGb.toFixed(maxGb >= 10 ? 0 : 1) + 'G', padL - 4, padT + 4)
    ctx.fillStyle = pal.plasma
    ctx.textAlign = 'left'
    ctx.fillText(maxCh.toFixed(maxCh >= 10 ? 0 : 1) + '万', w - padR + 4, padT + 4)

    const linePts = []
    for (let i = 0; i < n; i++) {
      const cx = padL + stepX * i
      const bh = data[i].gb / maxGb * gh
      const by = padT + gh - bh
      const hi = i === hover || (hover < 0 && i === n - 1)
      ctx.fillStyle = linear(ctx, cx, padT + gh, cx, by, [[0, `rgba(${pal.cyanRgb}, 0.14)`], [1, `rgba(${pal.cyanRgb}, ${hi ? '0.86' : '0.52'})`]])
      ctx.fillRect(cx - barW / 2, by, barW, bh)
      ctx.fillStyle = hi ? pal.amber : pal.cyan
      ctx.fillRect(cx - barW / 2, by, barW, 2)
      const norm = (data[i].items - minCh) / Math.max(0.01, maxCh - minCh)
      linePts.push({ x: cx, y: padT + gh - norm * gh * 0.88 - gh * 0.06 })
    }
    ctx.beginPath()
    linePts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))
    ctx.strokeStyle = pal.plasma
    ctx.lineWidth = 2
    ctx.stroke()
    linePts.forEach((p, i) => {
      if (i === hover || i === n - 1 || n <= 6) {
        circle(ctx, p.x, p.y, i === hover ? 3.8 : 2.3)
        ctx.fillStyle = i === hover ? pal.amber : pal.plasma
        ctx.fill()
      }
    })
    if (hover >= 0 && hover < n && readout) {
      const p = linePts[hover], d = data[hover]
      ctx.strokeStyle = `rgba(${pal.amberRgb}, 0.55)`
      ctx.setLineDash([2, 2])
      ctx.beginPath(); ctx.moveTo(p.x, padT); ctx.lineTo(p.x, padT + gh); ctx.stroke()
      ctx.setLineDash([])
      readout.textContent = `${d.label} · +${d.gb.toFixed(2)}GB · 累计 ${d.items.toFixed(1)}万条 · 模拟`
    }
    ctx.font = `600 12px ${MONO}`
    ctx.fillStyle = pal.muted
    ctx.textAlign = 'center'
    const step = n > 8 ? 3 : 1
    for (let i = 0; i < n; i += step) ctx.fillText(data[i].label, linePts[i].x, h - 4)
    if ((n - 1) % step) ctx.fillText(data[n - 1].label, linePts[n - 1].x, h - 4)
  }

  return { resize, render }
}

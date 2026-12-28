import { MONO, SANS, fitText, linear, oval, polygon } from '../canvas.js'
import { clamp, lerp } from '../math.js'
import { still } from '../motion.js'
import { fillOf } from '../data.js'
import { totals, units } from '../../../shared/cockpit.js'
import { state } from '../state.js'
import { shelfPlan } from './project.js'

const runtime = units.map(unit => ({ pull: 0, ripple: 0 }))

export function pulseUnit(index) {
  if (runtime[index]) runtime[index].ripple = 1
}

export function listedUnits() {
  const rows = units.filter(unit => state.category === 'all' || unit.category === state.category)
  return [...rows].sort((a, b) => state.sort === 'id' ? a.id - b.id : b[state.sort] - a[state.sort] || a.id - b.id)
}

function drawShelf(ctx, pal, proj, sy, sz) {
  const fl = proj(-0.96, sy, sz), fr = proj(0.96, sy, sz)
  const bl = proj(-0.96, sy - 0.045, sz + 0.18), br = proj(0.96, sy - 0.045, sz + 0.18)
  polygon(ctx, [bl, br, fr, fl])
  ctx.fillStyle = linear(ctx, bl.x, bl.y, fl.x, fl.y, [[0, `rgba(${pal.cobaltRgb}, ${pal.light ? '0.18' : '0.14'})`], [1, pal.shelfTop]])
  ctx.fill()
  ctx.strokeStyle = `rgba(${pal.cyanRgb}, 0.38)`
  ctx.lineWidth = 0.9
  ctx.stroke()
  polygon(ctx, [fl, fr, { x: fr.x, y: fr.y + 5 * fl.s }, { x: fl.x, y: fl.y + 5 * fl.s }])
  ctx.fillStyle = pal.light ? 'rgba(216, 230, 244, 0.95)' : 'rgba(8, 22, 44, 0.95)'
  ctx.fill()
  lineEdge(ctx, pal, fl, fr)
  return 5 * fl.s
}

function lineEdge(ctx, pal, fl, fr) {
  ctx.beginPath()
  ctx.moveTo(fl.x, fl.y)
  ctx.lineTo(fr.x, fr.y)
  ctx.strokeStyle = linear(ctx, fl.x, fl.y, fr.x, fr.y, [[0, `rgba(${pal.cyanRgb}, 0.25)`], [0.5, pal.shelfEdge], [1, `rgba(${pal.cyanRgb}, 0.25)`]])
  ctx.lineWidth = 1.6
  ctx.stroke()
}

function drawSpines(ctx, pal, proj, unit, box) {
  const { clusterX0, clusterW, spineCount, sy, zBay, maxSpineH } = box
  const step = clusterW / spineCount
  const extrude = clamp(-box.yaw * 10 + 3.2, -7, 8)
  for (let s = 0; s < spineCount; s++) {
    const sx = clusterX0 + s * step
    const sw = Math.max(0.0055, step * 0.78)
    const wave = 0.76 + 0.24 * Math.sin(s * 1.47 + unit.index * 2.1) * Math.cos(s * 0.62)
    const sh = maxSpineH * wave
    const bL = proj(sx, sy - 0.004, zBay + 0.02), bR = proj(sx + sw, sy - 0.004, zBay + 0.02)
    const tL = proj(sx, sy - sh, zBay + 0.02), tR = proj(sx + sw, sy - sh, zBay + 0.02)
    const pxW = clamp(Math.abs(bR.x - bL.x), 2.5, 9.5)
    const pxH = Math.max(6, Math.abs(bL.y - tL.y))
    const gold = box.cap > 0.5 && s % 5 === 2
    const rgb = gold ? pal.amberRgb : (s % 3 === 0 ? pal.cobaltRgb : pal.cyanRgb)
    polygon(ctx, extrude >= 0
      ? [{ x: bR.x, y: bR.y }, { x: bR.x + extrude, y: bR.y - 3 }, { x: tR.x + extrude, y: tR.y - 3 }, { x: tR.x, y: tR.y }]
      : [{ x: bL.x, y: bL.y }, { x: bL.x + extrude, y: bL.y - 3 }, { x: tL.x + extrude, y: tL.y - 3 }, { x: tL.x, y: tL.y }])
    ctx.fillStyle = `rgba(${rgb}, ${pal.light ? '0.28' : '0.24'})`
    ctx.fill()
    ctx.fillStyle = linear(ctx, bL.x, bL.y, tL.x, tL.y, [[0, `rgba(${rgb}, ${pal.light ? '0.34' : '0.26'})`], [0.65, `rgba(${rgb}, ${pal.light ? '0.66' : '0.62'})`], [1, `rgba(${rgb}, ${pal.light ? '0.88' : '0.94'})`]])
    ctx.fillRect(bL.x, tL.y, pxW, pxH)
    ctx.fillStyle = pal.light ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.72)'
    ctx.fillRect(bL.x, tL.y, pxW, 1.5)
  }
}

export function drawShelves({ ctx, pal, proj, cam, dt }) {
  const list = listedUnits()
  const plan = shelfPlan(list.length)
  const hits = []
  const maxGb = Math.max(0.01, totals.maxGb)
  for (let ti = 0; ti < plan.tiers; ti++) {
    const sy = plan.ys[ti], sz = plan.zs[ti]
    const items = list.slice(ti * plan.per, (ti + 1) * plan.per)
    const deck = drawShelf(ctx, pal, proj, sy, sz)
    ctx.font = `700 12px ${MONO}`
    ctx.fillStyle = pal.cyan
    ctx.globalAlpha = 0.76
    ctx.textAlign = 'right'
    const fl = proj(-0.96, sy, sz)
    ctx.fillText('L' + String(ti + 1).padStart(2, '0'), fl.x - 6, fl.y + 3)
    ctx.globalAlpha = 1

    const weights = items.map(unit => 0.56 + 0.92 * Math.sqrt(unit.gb / maxGb))
    const total = weights.reduce((sum, w) => sum + w, 0) || 1
    const gap = 0.032
    const span = 1.84 - gap * Math.max(0, items.length - 1)
    let x = -0.92 + (plan.per - items.length) * (span / plan.per + gap) * 0.5
    items.forEach((unit, i) => {
      const bayW = span * (weights[i] / total)
      const x0 = x, x1 = x + bayW, cx = (x0 + x1) / 2
      x = x1 + gap
      const hover = unit.index === state.hoverUnit
      const locked = unit.index === state.unit
      const dim = state.unit >= 0 && !locked && !hover ? 0.36 : 1
      const motion = runtime[unit.index]
      motion.pull = still ? (locked ? 0.13 : hover ? 0.11 : 0) : lerp(motion.pull, locked ? 0.13 : hover ? 0.11 : 0, clamp(dt * 10, 0.08, 0.35))
      if (motion.ripple > 0) motion.ripple = Math.max(0, motion.ripple - dt * 0.85)
      const zBay = sz - motion.pull
      const cap = clamp(unit.gb / maxGb, 0.035, 1.08)
      const spines = Math.max(2, Math.min(20, Math.round(1.2 + cap * 16.8)))
      const cluster = clamp(0.11 + cap ** 0.78 * 0.85, 0.11, 0.96)
      const clusterW = bayW * cluster
      const clusterX0 = x0 + 0.008
      const maxH = (plan.tiers >= 4 ? 0.28 : 0.35) * (0.20 + cap ** 0.74 * 0.80) * plan.scale
      const left = proj(x0, sy, zBay), right = proj(x1, sy, zBay)
      const top = proj(cx, sy - maxH - 0.04, zBay), base = proj(cx, sy, zBay)
      hits.push({ unit, minX: Math.min(left.x, right.x) - 4, maxX: Math.max(left.x, right.x) + 4, minY: Math.min(top.y, base.y - 44), maxY: base.y + 26 })

      ctx.save()
      ctx.globalAlpha = dim
      if (motion.ripple > 0.01) {
        const rr = (1 - motion.ripple) * 90 + 14
        oval(ctx, base.x, base.y, rr, rr * 0.22)
        ctx.strokeStyle = `rgba(${pal.amberRgb}, ${(motion.ripple * 0.9).toFixed(2)})`
        ctx.lineWidth = 2
        ctx.stroke()
      }
      drawSpines(ctx, pal, proj, unit, { clusterX0, clusterW, spineCount: spines, sy, zBay, maxSpineH: maxH, yaw: cam.yaw, cap })
      if (hover || locked) {
        const col = locked ? pal.amber : pal.cyan
        ctx.strokeStyle = col
        ctx.lineWidth = locked ? 1.8 : 1.3
        const bx0 = left.x - 2, bx1 = right.x + 2, by0 = top.y - 4, by1 = base.y + 4, tk = 8
        ctx.beginPath()
        ctx.moveTo(bx0, by0 + tk); ctx.lineTo(bx0, by0); ctx.lineTo(bx0 + tk, by0)
        ctx.moveTo(bx1 - tk, by0); ctx.lineTo(bx1, by0); ctx.lineTo(bx1, by0 + tk)
        ctx.moveTo(bx0, by1 - tk); ctx.lineTo(bx0, by1); ctx.lineTo(bx0 + tk, by1)
        ctx.moveTo(bx1 - tk, by1); ctx.lineTo(bx1, by1); ctx.lineTo(bx1, by1 - tk)
        ctx.stroke()
        ctx.font = `700 12px ${MONO}`
        ctx.fillStyle = col
        ctx.textAlign = 'left'
        ctx.fillText(unit.gb.toFixed(1) + ' GB', bx0 + 3, by0 - 4)
      }
      const labelX = (left.x + right.x) / 2
      const labelY = base.y + deck + 12
      ctx.textAlign = 'center'
      ctx.font = `${locked || hover ? 700 : 600} 12px ${SANS}`
      ctx.fillStyle = locked ? pal.amber : hover ? pal.cyan : pal.white
      const room = Math.max(36, Math.abs(right.x - left.x) - 8)
      ctx.fillText(fitText(ctx, unit.short, room), labelX, labelY)
      ctx.font = `700 12px ${MONO}`
      ctx.fillStyle = cap > 0.6 ? pal.amber : cap < 0.12 ? pal.muted : pal.cyan
      ctx.fillText(fitText(ctx, `${unit.gb.toFixed(1)}G · ${fillOf(unit)}%`, room), labelX, labelY + 14)
      ctx.restore()
    })
  }
  return hits
}

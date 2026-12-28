import { MONO, SANS, circle, fitText, linear, oval, polygon, radial } from '../canvas.js'
import { clamp } from '../math.js'
import { still } from '../motion.js'
import { palette } from '../palette.js'
import { drawCallout } from '../callout.js'
import { STATUS, placeMembers } from './slots.js'

function isoFactory(cx, cy, isoX, isoY, floorH) {
  return (u, v, z) => ({ x: cx + (u - v) * isoX, y: cy + (u + v) * isoY - z * floorH })
}

function fillPoly(ctx, pts, fill, stroke, lw) {
  polygon(ctx, pts)
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke() }
}

function statusColor(pal, status) {
  if (status === 'working') return pal.emerald
  if (status === 'waiting') return pal.amber
  if (status === 'error') return pal.plasma
  if (status === 'done') return pal.cobalt
  return pal.muted
}

function drawTowerBody(ctx, pal, iso, ts, floors) {
  const topZ = ts.animFloor
  const vis = Math.max(1, Math.ceil(topZ))
  fillPoly(ctx, [iso(-1, 1, 0), iso(1, 1, 0), iso(1, 1, topZ), iso(-1, 1, topZ)], pal.light ? '#DCE8F5' : '#091529', `rgba(${pal.cyanRgb}, 0.36)`, 1.1)
  fillPoly(ctx, [iso(1, 1, 0), iso(1, -1, 0), iso(1, -1, topZ), iso(1, 1, topZ)], pal.light ? '#C5D9EE' : '#060F1F', `rgba(${pal.cyanRgb}, 0.30)`, 1.1)
  for (let f = 0; f < vis; f++) {
    const z0 = f, z1 = Math.min(f + 1, topZ)
    if (z1 - z0 < 0.08) continue
    const cL0 = iso(-1, 1, z1), cL1 = iso(1, 1, z1), cR1 = iso(1, -1, z1)
    ctx.beginPath(); ctx.moveTo(cL0.x, cL0.y); ctx.lineTo(cL1.x, cL1.y); ctx.lineTo(cR1.x, cR1.y)
    ctx.strokeStyle = f === vis - 1 ? pal.cyan : (pal.light ? 'rgba(3, 105, 161, 0.36)' : 'rgba(0, 234, 255, 0.34)')
    ctx.lineWidth = f === vis - 1 ? 1.8 : 1
    ctx.stroke()
    if (z1 - z0 > 0.35) {
      for (let b = 0; b < 8; b++) {
        const u0 = -0.92 + b / 8 * 1.84, u1 = u0 + 1.84 / 8 * 0.76
        const lit = ((f * 13 + b * 7 + (ts.agent ? 3 : 11)) % 9)
        fillPoly(ctx, [iso(u0, 1, z0 + 0.16), iso(u1, 1, z0 + 0.16), iso(u1, 1, z1 - 0.16), iso(u0, 1, z1 - 0.16)],
          lit === 0 || lit === 3 ? (pal.light ? 'rgba(2, 132, 199, 0.38)' : lit === 0 ? 'rgba(0, 234, 255, 0.34)' : 'rgba(255, 176, 32, 0.28)') : (pal.light ? 'rgba(15, 36, 62, 0.42)' : 'rgba(2, 8, 18, 0.86)'))
        const v0 = 0.92 - b / 8 * 1.84, v1 = v0 - 1.84 / 8 * 0.76
        fillPoly(ctx, [iso(1, v0, z0 + 0.16), iso(1, v1, z0 + 0.16), iso(1, v1, z1 - 0.16), iso(1, v0, z1 - 0.16)],
          ((f * 17 + b * 5) % 8) === 1 ? (pal.light ? 'rgba(29, 78, 216, 0.34)' : 'rgba(56, 189, 248, 0.28)') : (pal.light ? 'rgba(15, 36, 62, 0.52)' : 'rgba(2, 6, 14, 0.90)'))
      }
    }
  }
  if (topZ < floors - 0.05) {
    ctx.save()
    ctx.setLineDash([3, 5])
    ctx.strokeStyle = `rgba(${pal.cyanRgb}, ${pal.light ? 0.16 : 0.14})`
    ctx.lineWidth = 0.9
    const ghost = Math.min(floors, topZ + 1.35)
    ;[[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([u, v]) => {
      const a = iso(u, v, topZ), b = iso(u, v, ghost)
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    })
    ctx.restore()
  }
}

function drawDeck(ctx, pal, iso, ts, time) {
  const topZ = ts.animFloor
  fillPoly(ctx, [iso(-1, -1, topZ), iso(1, -1, topZ), iso(1, 1, topZ), iso(-1, 1, topZ)], pal.light ? '#F6FAFF' : '#0C1A30', pal.cyan, 1.5)
  ctx.strokeStyle = pal.light ? 'rgba(2, 132, 199, 0.11)' : 'rgba(0, 234, 255, 0.09)'
  ctx.lineWidth = 0.7
  for (let g = -0.75; g <= 0.76; g += 0.25) {
    const a0 = iso(g, -0.96, topZ), a1 = iso(g, 0.96, topZ), b0 = iso(-0.96, g, topZ), b1 = iso(0.96, g, topZ)
    ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.stroke()
  }
  if (ts.pulse > 0.01) {
    const span = 0.2 + (1 - ts.pulse) * 0.85
    ctx.save(); ctx.globalAlpha = ts.pulse * 0.85
    fillPoly(ctx, [iso(-span, -span, topZ + 0.02), iso(span, -span, topZ + 0.02), iso(span, span, topZ + 0.02), iso(-span, span, topZ + 0.02)], null, pal.cyan, 2.2)
    ctx.restore()
  }
  fillPoly(ctx, [iso(-1, -1, topZ), iso(1, -1, topZ), iso(1, -1, topZ + 1.08), iso(-1, -1, topZ + 1.08)], pal.light ? 'rgba(218, 234, 249, 0.88)' : 'rgba(10, 24, 46, 0.86)', `rgba(${pal.cyanRgb}, 0.42)`, 1.1)
  fillPoly(ctx, [iso(-1, -1, topZ), iso(-1, 1, topZ), iso(-1, 1, topZ + 1.08), iso(-1, -1, topZ + 1.08)], pal.light ? 'rgba(232, 244, 255, 0.78)' : 'rgba(12, 32, 58, 0.74)', `rgba(${pal.cyanRgb}, 0.42)`, 1.1)
  fillPoly(ctx, [iso(-0.18, -0.98, topZ + 0.28), iso(0.56, -0.98, topZ + 0.28), iso(0.56, -0.98, topZ + 0.88), iso(-0.18, -0.98, topZ + 0.88)], pal.light ? '#0B1D36' : '#030B18', pal.cyan, 1.4)
  for (let sb = 0; sb < 6; sb++) {
    const su = -0.08 + sb * 0.10
    const bh = 0.16 + 0.24 * (0.5 + 0.5 * Math.sin((still ? 0.4 : time) * 2.4 + sb * 1.1 + ts.floor))
    fillPoly(ctx, [iso(su, -0.97, topZ + 0.36), iso(su + 0.05, -0.97, topZ + 0.36), iso(su + 0.05, -0.97, topZ + 0.36 + bh), iso(su, -0.97, topZ + 0.36 + bh)], sb === 4 ? pal.amber : pal.cyan)
  }
  return iso(0.18, -0.97, topZ + 0.58)
}

function drawDesk(ctx, pal, iso, topZ, u0, u1, v) {
  const dw = 0.13, dh = 0.22
  fillPoly(ctx, [iso(u0, v + dw, topZ), iso(u1, v + dw, topZ), iso(u1, v + dw, topZ + dh), iso(u0, v + dw, topZ + dh)], pal.light ? 'rgba(176, 202, 228, 0.88)' : 'rgba(10, 26, 48, 0.90)', `rgba(${pal.cyanRgb}, 0.25)`, 0.8)
  fillPoly(ctx, [iso(u1, v + dw, topZ), iso(u1, v - dw, topZ), iso(u1, v - dw, topZ + dh), iso(u1, v + dw, topZ + dh)], pal.light ? 'rgba(154, 184, 214, 0.88)' : 'rgba(7, 18, 36, 0.92)', `rgba(${pal.cyanRgb}, 0.22)`, 0.8)
  fillPoly(ctx, [iso(u0, v - dw, topZ + dh), iso(u1, v - dw, topZ + dh), iso(u1, v + dw, topZ + dh), iso(u0, v + dw, topZ + dh)], pal.light ? 'rgba(255, 255, 255, 0.95)' : 'rgba(18, 44, 78, 0.92)', `rgba(${pal.cyanRgb}, 0.56)`, 1)
}

function drawMember(ctx, pal, iso, item, ts, time, screen, hits) {
  const member = item.member
  const match = ts.filter === 'all' || member.status === ts.filter
  const selected = member.id === ts.selectedId
  const hover = member.id === (ts.hoverId || ts.listHoverId)
  const col = statusColor(pal, member.status)
  const topZ = ts.animFloor
  const bob = member.status === 'working' && !still ? Math.sin(time * 3.8 + item.index * 1.3) * 0.035 : 0
  const pt = iso(item.u, item.v, topZ + (item.zone === 'desk' ? 0.16 : 0.04) + bob)
  const ground = iso(item.u, item.v, topZ + 0.02)
  const r = clamp(ts.scale * 0.068, 9, 17)
  hits.push({ id: member.id, x: pt.x, y: pt.y - r * 0.45, r: r * 1.55, member, col })
  ctx.save()
  ctx.globalAlpha = match || selected || hover ? 1 : 0.22
  if (member.status === 'working' && (match || selected)) {
    const midX = (pt.x + screen.x) / 2, midY = Math.min(pt.y, screen.y) - 34
    ctx.beginPath(); ctx.moveTo(pt.x, pt.y - r * 0.9); ctx.quadraticCurveTo(midX, midY, screen.x, screen.y)
    ctx.strokeStyle = col; ctx.globalAlpha = selected || hover ? 0.72 : 0.24; ctx.lineWidth = selected || hover ? 1.5 : 0.85; ctx.stroke()
  }
  if (member.status === 'error') {
    const prog = still ? 0.5 : (time * 0.85 + item.index * 0.3) % 1
    oval(ctx, ground.x, ground.y, r * (0.9 + prog * 1.9), r * (0.9 + prog * 1.9) * 0.52)
    ctx.strokeStyle = col; ctx.globalAlpha = (1 - prog) * 0.85; ctx.lineWidth = 1.6; ctx.stroke()
    ctx.globalAlpha = match || selected || hover ? 1 : 0.22
  }
  oval(ctx, ground.x, ground.y, r * 0.88, r * 0.46)
  ctx.strokeStyle = col; ctx.lineWidth = selected || hover ? 1.8 : 1
  ctx.fillStyle = pal.light ? 'rgba(10, 25, 47, 0.08)' : 'rgba(0, 0, 0, 0.35)'
  ctx.fill(); ctx.stroke()
  if (ts.agent) {
    ctx.fillStyle = col; ctx.globalAlpha *= member.status === 'idle' ? 0.45 : 0.82
    ctx.beginPath(); ctx.moveTo(pt.x - r * 0.56, pt.y); ctx.lineTo(pt.x - r * 0.36, pt.y - r * 0.78); ctx.lineTo(pt.x + r * 0.36, pt.y - r * 0.78); ctx.lineTo(pt.x + r * 0.56, pt.y); ctx.closePath(); ctx.fill()
    const headY = pt.y - r * 1.18
    ctx.globalAlpha = match || selected || hover ? 1 : 0.22
    circle(ctx, pt.x, headY, r * 0.46)
    ctx.fillStyle = radial(ctx, pt.x - 2, headY - 2, 0.5, pt.x, headY, r * 0.55, [[0, '#FFFFFF'], [0.55, col], [1, 'rgba(0,0,0,0)']])
    ctx.fill()
  } else {
    const bw = r * 0.66, bh = r * 0.84, by = pt.y - bh * 0.2
    fillPoly(ctx, [{ x: pt.x - bw, y: by }, { x: pt.x, y: by + bw * 0.46 }, { x: pt.x, y: by - bh + bw * 0.46 }, { x: pt.x - bw, y: by - bh }], pal.light ? '#1E3A5F' : '#102442', col, 1)
    fillPoly(ctx, [{ x: pt.x, y: by + bw * 0.46 }, { x: pt.x + bw, y: by }, { x: pt.x + bw, y: by - bh }, { x: pt.x, y: by - bh + bw * 0.46 }], pal.light ? '#0F2540' : '#09172B', col, 1)
    fillPoly(ctx, [{ x: pt.x, y: by - bh - bw * 0.46 }, { x: pt.x + bw, y: by - bh }, { x: pt.x, y: by - bh + bw * 0.46 }, { x: pt.x - bw, y: by - bh }], pal.light ? '#38BDF8' : '#173660', col, 1.1)
  }
  if (selected && !hover) {
    const label = `${member.tag} · ${member.name}`
    ctx.font = `600 12px ${SANS}`
    const text = fitText(ctx, label, 140)
    const tw = ctx.measureText(text).width + 14
    ctx.fillStyle = pal.calloutBg
    ctx.fillRect(pt.x - tw / 2, pt.y - r * 2.35, tw, 18)
    ctx.fillStyle = col
    ctx.fillRect(pt.x - tw / 2, pt.y - r * 2.35, tw, 1.8)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = pal.calloutTitle
    ctx.fillText(text, pt.x, pt.y - r * 2.35 + 9.5)
  }
  ctx.restore()
  return hover ? { member, x: pt.x, y: pt.y - r * 0.55, col } : null
}

function drawElevator(ctx, pal, iso, ts, floors) {
  const topZ = ts.animFloor
  const shaft = Math.max(topZ + 0.9, 2.2)
  fillPoly(ctx, [iso(1.02, 0.84, 0), iso(1.24, 0.84, 0), iso(1.24, 0.84, shaft), iso(1.02, 0.84, shaft)], pal.light ? 'rgba(224, 242, 254, 0.42)' : 'rgba(0, 234, 255, 0.08)', `rgba(${pal.cyanRgb}, 0.50)`, 1)
  fillPoly(ctx, [iso(1.24, 0.84, 0), iso(1.24, 0.52, 0), iso(1.24, 0.52, shaft), iso(1.24, 0.84, shaft)], pal.light ? 'rgba(186, 230, 253, 0.36)' : 'rgba(56, 189, 248, 0.06)', `rgba(${pal.cyanRgb}, 0.44)`, 1)
  for (let sf = 1; sf <= Math.min(floors, Math.ceil(shaft)); sf++) {
    const a = iso(1.02, 0.84, sf), b = iso(1.24, 0.84, sf)
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = sf === ts.floor ? pal.cyan : `rgba(${pal.cyanRgb}, 0.24)`
    ctx.lineWidth = sf === ts.floor ? 1.8 : 0.8
    ctx.stroke()
  }
  const cab0 = Math.max(0.05, ts.animFloor - 0.12), cab1 = cab0 + 0.72
  fillPoly(ctx, [iso(1.05, 0.82, cab0), iso(1.21, 0.82, cab0), iso(1.21, 0.82, cab1), iso(1.05, 0.82, cab1)], `rgba(${pal.cyanRgb}, ${pal.light ? 0.68 : 0.42})`, pal.cyan, 1.5)
  const tag = iso(1.28, 0.84, cab0 + 0.36)
  ctx.font = `700 12px ${MONO}`
  ctx.fillStyle = pal.cyan
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(`▲ ${ts.floor}F`, tag.x + 8, tag.y)
}

export function drawTower(ctx, surface, ts, floor, floors, time, rotating) {
  const pal = palette()
  const { w, h } = surface
  const left = w <= 1360 ? 242 : 264
  const right = w <= 1360 ? 336 : 364
  const open = Math.max(360, w - left - right)
  const breatheX = rotating && !ts.dragging && !still ? Math.sin(time * 0.55) * 4 : 0
  const breatheY = rotating && !ts.dragging && !still ? Math.cos(time * 0.45) * 3 : 0
  ts.scale = clamp(Math.min(open * 0.33, h * 0.275), 112, 214) * ts.zoom
  const isoX = ts.scale * 0.89, isoY = ts.scale * 0.445, floorH = ts.scale * 0.168
  const cx = left + open * 0.5 + ts.panX + breatheX
  const cy = h * 0.625 + (ts.animFloor - (floors - 1) / 2) * floorH * 0.44 + ts.panY + breatheY
  const iso = isoFactory(cx, cy, isoX, isoY, floorH)

  ctx.fillStyle = radial(ctx, cx, cy - ts.animFloor * floorH * 0.45, 20, cx, cy - ts.animFloor * floorH * 0.45, ts.scale * 2.4,
    [[0, pal.light ? 'rgba(2, 132, 199, 0.08)' : 'rgba(0, 175, 240, 0.16)'], [0.55, pal.light ? 'rgba(29, 78, 216, 0.03)' : 'rgba(8, 42, 88, 0.08)'], [1, 'rgba(0,0,0,0)']])
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = pal.light ? 'rgba(3, 105, 161, 0.12)' : 'rgba(0, 234, 255, 0.11)'
  ctx.lineWidth = 0.85
  for (let g = -1.6; g <= 1.61; g += 0.4) {
    const a0 = iso(g, -1.6, 0), a1 = iso(g, 1.6, 0), b0 = iso(-1.6, g, 0), b1 = iso(1.6, g, 0)
    ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.stroke()
  }
  fillPoly(ctx, [iso(-1.12, -1.12, -0.02), iso(1.18, -1.12, -0.02), iso(1.18, 1.16, -0.02), iso(-1.12, 1.16, -0.02)], pal.light ? 'rgba(10, 25, 47, 0.08)' : 'rgba(0, 2, 10, 0.52)', `rgba(${pal.cyanRgb}, 0.25)`, 1)
  drawTowerBody(ctx, pal, iso, ts, floors)
  const screen = drawDeck(ctx, pal, iso, ts, time)
  drawDesk(ctx, pal, iso, ts.animFloor, -0.74, 0.54, -0.44)
  drawDesk(ctx, pal, iso, ts.animFloor, -0.74, 0.54, -0.06)
  drawDesk(ctx, pal, iso, ts.animFloor, -0.74, 0.22, 0.32)
  fillPoly(ctx, [iso(0.24, 0.24, ts.animFloor + 0.01), iso(0.86, 0.24, ts.animFloor + 0.01), iso(0.86, 0.84, ts.animFloor + 0.01), iso(0.24, 0.84, ts.animFloor + 0.01)], pal.light ? 'rgba(2, 132, 199, 0.07)' : 'rgba(0, 234, 255, 0.055)', `rgba(${pal.cyanRgb}, 0.24)`, 0.9)
  ;[[0.84, -0.82], [-0.84, 0.82], [0.84, 0.78]].forEach(([u, v]) => {
    const base = iso(u, v, ts.animFloor), tip = iso(u, v, ts.animFloor + 0.36)
    const pot = ts.scale * 0.036
    oval(ctx, base.x, base.y, pot, pot * 0.55)
    ctx.fillStyle = pal.light ? '#94A3B8' : '#1E3A5F'
    ctx.fill()
    ctx.strokeStyle = pal.emerald
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tip.x, tip.y); ctx.stroke()
    ctx.fillStyle = pal.light ? 'rgba(4, 120, 87, 0.58)' : 'rgba(52, 211, 153, 0.48)'
    ctx.beginPath()
    ctx.moveTo(tip.x, tip.y - pot * 1.4)
    ctx.lineTo(tip.x + pot * 0.95, tip.y - pot * 0.2)
    ctx.lineTo(tip.x, tip.y + pot * 0.45)
    ctx.lineTo(tip.x - pot * 0.95, tip.y - pot * 0.2)
    ctx.closePath(); ctx.fill()
  })

  const hits = []
  let hovered = null
  placeMembers(floor.members).sort((a, b) => (a.u + a.v) - (b.u + b.v)).forEach(item => {
    const hit = drawMember(ctx, pal, iso, item, ts, time, screen, hits)
    if (hit) hovered = hit
  })
  if (ts.scope === 'company') {
    ;[[-1, 1], [1, 1], [1, -1]].forEach(([u, v]) => {
      const a = iso(u, v, 0), b = iso(u, v, ts.animFloor)
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
      ctx.strokeStyle = pal.cyan; ctx.globalAlpha = pal.light ? 0.48 : 0.62; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalAlpha = 1
    })
  }
  drawElevator(ctx, pal, iso, ts, floors)
  if (hovered) {
    drawCallout({ ctx, w, h, pal, time }, { x: hovered.x, y: hovered.y }, `${ts.floor}F · ${hovered.member.name}`, `${STATUS[hovered.member.status].label} · ${hovered.member.task}`, hovered.col)
  }
  return hits
}

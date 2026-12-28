// 技能调用曲线、维度雷达和容量趋势。示意曲线会标出「模拟」。
import { clamp } from './math.js'
import { mixOf, skills, totals, trendOf, units } from './data.js'
import { state } from './state.js'

const TAU = Math.PI * 2
const safeArc = (ctx, x, y, r, from, to) => { if (r > 0.05) ctx.arc(x, y, r, from, to) }

function surface(canvas) {
  const box = canvas.getBoundingClientRect()
  if (box.width < 10 || box.height < 10) return null
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = Math.floor(box.width * ratio)
  canvas.height = Math.floor(box.height * ratio)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, box.width, box.height)
  return { ctx, w: box.width, h: box.height, light: state.theme === 'light' }
}

export function drawWave() {
  const canvas = document.getElementById('skill-wave-canvas')
  const view = canvas && surface(canvas)
  if (!view) return
  const { ctx, w, h, light } = view
  const skill = skills[state.skill]
  const cyan = light ? '#185A82' : '#6EC5E2', gold = light ? '#9A6B1E' : '#D8B56C', red = light ? '#C82333' : '#E54858'
  const seed = state.skill * 2.3 + 0.7
  const calls = [], delay = []
  for (let i = 0; i < 24; i++) {
    const t = i / 23
    const day = 0.35 + 0.65 * Math.sin(t * Math.PI * 0.92 + 0.15)
    const wave = 0.12 * Math.sin(i * 1.15 + seed) + 0.08 * Math.cos(i * 2.1 - seed)
    calls.push(clamp(day * (0.65 + skill.qps / 14 * 0.35) + wave, 0.12, 0.96))
    delay.push(clamp(0.28 + skill.ms / 3600 * 0.45 + 0.1 * Math.cos(i * 0.9 + seed) + (skill.status === 'warn' && i >= 18 ? 0.32 : 0), 0.14, 0.95))
  }
  const padX = 8, padY = 12, gw = w - padX * 2, gh = h - padY * 2
  ctx.strokeStyle = light ? 'rgba(17,24,39,0.08)' : 'rgba(255,255,255,0.08)'
  for (let r = 0; r < 3; r++) {
    const y = padY + gh / 2 * r
    ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(w - padX, y); ctx.stroke()
  }
  const line = (values, close) => {
    ctx.beginPath()
    values.forEach((value, i) => {
      const x = padX + i / 23 * gw, y = padY + (1 - value) * gh
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    })
    if (close) { ctx.lineTo(w - padX, h - padY); ctx.lineTo(padX, h - padY); ctx.closePath() }
  }
  const fill = ctx.createLinearGradient(0, padY, 0, h - padY)
  fill.addColorStop(0, light ? 'rgba(24,90,130,0.22)' : 'rgba(110,197,226,0.24)')
  fill.addColorStop(1, 'rgba(110,197,226,0)')
  line(calls, true); ctx.fillStyle = fill; ctx.fill()
  line(calls, false); ctx.strokeStyle = cyan; ctx.lineWidth = 1.8; ctx.stroke()
  line(delay, false); ctx.strokeStyle = skill.status === 'warn' ? red : gold; ctx.lineWidth = 1.4; ctx.setLineDash([4, 2]); ctx.stroke(); ctx.setLineDash([])
  ctx.fillStyle = cyan
  ctx.beginPath(); safeArc(ctx, w - padX, padY + (1 - calls[23]) * gh, 3.2, 0, TAU); ctx.fill()
  ctx.fillStyle = light ? '#556275' : '#7C90A6'
  ctx.font = '600 12px "PingFang SC", sans-serif'
  ctx.fillText('模拟', 8, 12)
}

export function mixRows() {
  const unit = state.unit != null ? units.find(item => item.id === state.unit) : null
  return mixOf(state.dimension, unit)
}

export function drawRadar(rows = mixRows().rows) {
  const canvas = document.getElementById('radar')
  const view = canvas && surface(canvas)
  if (!view || !rows.length) return
  const { ctx, w, light } = view
  const size = w, cx = size / 2, cy = size / 2, R = size * 0.39, n = rows.length
  const maxR = Math.max(...rows.map(row => row.share), 0.35)
  const gold = light ? '#9A6B1E' : '#D8B56C', cyan = light ? '#185A82' : '#6EC5E2'
  ctx.strokeStyle = light ? 'rgba(17,24,39,0.12)' : 'rgba(255,255,255,0.12)'
  for (let ring = 1; ring <= 3; ring++) {
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i / n * TAU, r = R * ring / 3
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    }
    ctx.closePath(); ctx.stroke()
  }
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i / n * TAU
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke()
  }
  ctx.beginPath()
  rows.forEach((row, i) => {
    const a = -Math.PI / 2 + i / n * TAU, r = R * clamp(row.share / maxR, 0.2, 1)
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
  })
  ctx.closePath()
  ctx.fillStyle = light ? 'rgba(154,107,30,0.16)' : 'rgba(216,181,108,0.18)'
  ctx.fill()
  ctx.strokeStyle = gold; ctx.lineWidth = 1.6; ctx.stroke()
  rows.forEach((row, i) => {
    const a = -Math.PI / 2 + i / n * TAU, r = R * clamp(row.share / maxR, 0.2, 1)
    ctx.fillStyle = i === 0 ? gold : cyan
    ctx.beginPath(); safeArc(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.4, 0, TAU); ctx.fill()
  })
}

export let trendPoints = []

export function drawTrend() {
  const canvas = document.getElementById('trend')
  const view = canvas && surface(canvas)
  if (!view) return
  const unit = state.unit != null ? units.find(item => item.id === state.unit) : null
  const pts = trendOf(state.range, unit)
  trendPoints = pts
  if (pts.length < 2) return
  const { ctx, w, h, light } = view
  const gold = light ? '#9A6B1E' : '#D8B56C', cyan = light ? '#185A82' : '#6EC5E2', mute = light ? '#556275' : '#7C90A6'
  const padL = 10, padR = 10, padT = 16, padB = 18
  const gw = w - padL - padR, gh = h - padT - padB
  const maxGb = Math.max(...pts.map(point => point.gb), 0.1) * 1.15
  const items = pts.map(point => point.items ?? 0)
  const maxItems = Math.max(...items, 0.05) * 1.18
  ctx.strokeStyle = light ? 'rgba(17,24,39,0.08)' : 'rgba(255,255,255,0.08)'
  for (let r = 0; r <= 2; r++) {
    const y = padT + gh * r / 2
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke()
  }
  const barW = Math.max(5, Math.min(18, gw / pts.length * 0.46))
  pts.forEach((point, i) => {
    const cx = padL + i / (pts.length - 1) * gw
    const bh = point.gb / maxGb * gh
    ctx.fillStyle = i === state.trendHover ? gold : (light ? 'rgba(24,90,130,0.28)' : 'rgba(110,197,226,0.28)')
    ctx.fillRect(cx - barW / 2, padT + gh - bh, barW, bh)
    if (i === 0 || i === pts.length - 1 || i === Math.floor(pts.length / 2)) {
      ctx.fillStyle = mute
      ctx.font = '600 12px "SF Mono", Menlo, monospace'
      ctx.textAlign = i === 0 ? 'left' : i === pts.length - 1 ? 'right' : 'center'
      ctx.fillText(point.label, cx, h - 4)
    }
  })
  ctx.beginPath()
  pts.forEach((point, i) => {
    if (point.items == null) return
    const cx = padL + i / (pts.length - 1) * gw
    const cy = padT + gh - point.items / maxItems * gh
    ctx.lineTo(cx, cy)
    if (i === 0 || pts[i - 1]?.items == null) ctx.moveTo(cx, cy)
  })
  ctx.strokeStyle = gold; ctx.lineWidth = 1.9; ctx.stroke()
  pts.forEach((point, i) => {
    if (point.items == null) return
    const cx = padL + i / (pts.length - 1) * gw
    const cy = padT + gh - point.items / maxItems * gh
    ctx.fillStyle = i === state.trendHover ? cyan : gold
    ctx.beginPath(); safeArc(ctx, cx, cy, i === state.trendHover ? 3.8 : 2.3, 0, TAU); ctx.fill()
  })
  if (unit) {
    ctx.fillStyle = mute
    ctx.font = '600 12px "PingFang SC", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('模拟', padL, 12)
  }
  if (state.trendHover >= 0 && pts[state.trendHover]) {
    const point = pts[state.trendHover]
    const cx = padL + state.trendHover / (pts.length - 1) * gw
    ctx.strokeStyle = cyan
    ctx.setLineDash([3, 2])
    ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, padT + gh); ctx.stroke()
    ctx.setLineDash([])
    const tip = document.getElementById('trend-tip')
    tip.style.display = 'block'
    const itemsText = point.items == null ? '' : ` · +${point.items.toFixed(2)} 万条`
    tip.textContent = `${point.label} · +${point.gb.toFixed(2)} GB${itemsText}`
  }
}

export const redrawCharts = () => { drawWave(); drawRadar(); drawTrend() }

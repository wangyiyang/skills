// 画布标注：选中、告警、技能组和单位名称。按实际文字宽度避让，放不下就隐藏次要标签。
import { alerts, brand, comma, groups, largest, size, smallest, skills, units } from './data.js'
import { project } from './math.js'
import { effects } from './effects.js'
import { fitTitle } from './layout.js'
import { state } from './state.js'
import { pillars, routes, routeAt, shelves } from './world.js'
import { glyphShapes } from '../../shared/glyphs.js'

const TAU = Math.PI * 2
const safeArc = (ctx, x, y, r, from, to) => ctx.arc(x, y, Math.max(0.5, r), from, to)
const titleGlyphs = glyphShapes(brand.topic)
const titlePose = fitTitle(titleGlyphs.width, brand.topic.length)
const skillShortClash = new Set(skills.filter(skill => skills.some(other => other !== skill && other.short === skill.short)).map(skill => skill.short))
const unitShortClash = new Set(units.filter(unit => units.some(other => other !== unit && other.short === unit.short)).map(unit => unit.short))
const groupShortClash = new Set(groups.filter(group => groups.some(other => other !== group && other.short === group.short)).map(group => group.short))

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  ctx.lineTo(x + rr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr)
  ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}

function palette() {
  const light = effects.light > 0.5
  return {
    light,
    cyan: light ? '#185A82' : '#6EC5E2',
    gold: light ? '#9A6B1E' : '#D8B56C',
    red: light ? '#C82333' : '#E54858',
    text: light ? '#111827' : '#F1F5F9',
    sub: light ? '#4B5563' : '#A9BACD',
    bg: light ? 'rgba(255, 255, 255, 0.88)' : 'rgba(11, 16, 26, 0.80)',
    border: light ? 'rgba(17, 24, 39, 0.14)' : 'rgba(255, 255, 255, 0.14)'
  }
}

const accentOf = (status, colors) => status === 'warn' ? colors.red : status === 'busy' ? colors.gold : colors.cyan
const skillText = skill => skillShortClash.has(skill.short) ? `${skill.id} ${skill.short}` : `${skill.id} ${skill.short}`
const unitText = unit => unitShortClash.has(unit.short) ? `${unit.id} ${unit.short}` : unit.short
const groupText = group => groupShortClash.has(group.short) ? `${group.index + 1} ${group.short}` : group.short

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let low = 0, high = text.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) low = mid
    else high = mid - 1
  }
  return (low ? text.slice(0, low) : '') + '…'
}

function overlap(a, b, pad = 4) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y
}

function visiblePanel(id) {
  const node = document.getElementById(id)
  return node && getComputedStyle(node).display !== 'none' ? node.getBoundingClientRect() : null
}

export function createLabels(canvas) {
  const ctx = canvas.getContext('2d')

  function titleBox(matrix) {
    const scale = titlePose.scale
    const halfW = titleGlyphs.width / 2 + 0.76 * 0.23
    const halfH = 0.76, halfD = 0.22, yaw = 0.09, lift = 0.12
    const corners = []
    for (const turn of [-yaw, yaw]) {
      const c = Math.cos(turn), s = Math.sin(turn)
      for (const x of [-halfW, halfW]) for (const y of [-halfH, halfH]) for (const z of [-halfD, halfD]) {
        const px = x * scale, py = y * scale, pz = z * scale
        corners.push([px * c + pz * s, titlePose.height + py + lift, -px * s + pz * c])
      }
    }
    const points = corners.map(point => project(matrix, point, innerWidth, innerHeight)).filter(point => point.visible)
    if (!points.length) return null
    const xs = points.map(point => point.x), ys = points.map(point => point.y)
    return { x: Math.min(...xs) - 10, y: Math.min(...ys) - 10, w: Math.max(...xs) - Math.min(...xs) + 20, h: Math.max(...ys) - Math.min(...ys) + 20 }
  }

  function blocked(box, occupied, panels, title) {
    if (box.x < 10 || box.y < 8 || box.x + box.w > innerWidth - 10 || box.y + box.h > innerHeight - 10) return true
    if (title && overlap(box, title, 8)) return true
    if (panels.some(panel => panel && overlap(box, { x: panel.left, y: panel.top, w: panel.width, h: panel.height }, 8))) return true
    return occupied.some(other => overlap(box, other, 6))
  }

  function spots(anchor, size) {
    const list = [
      [anchor.x - size.w / 2, anchor.y - size.h - 12],
      [anchor.x - size.w / 2, anchor.y + 14],
      [anchor.x + 14, anchor.y - size.h / 2],
      [anchor.x - size.w - 14, anchor.y - size.h / 2]
    ]
    for (let ring = 1; ring <= 7; ring++) {
      const up = 12 + ring * 20, side = 14 + ring * 16
      list.push(
        [anchor.x - size.w / 2, anchor.y - size.h - up],
        [anchor.x - size.w / 2, anchor.y + up],
        [anchor.x + side, anchor.y - size.h / 2],
        [anchor.x - size.w - side, anchor.y - size.h / 2],
        [anchor.x + side * 0.55, anchor.y - size.h - up * 0.7],
        [anchor.x - size.w - side * 0.55, anchor.y - size.h - up * 0.7]
      )
    }
    return list
  }

  function place(anchor, size, occupied, panels, title, safeTop) {
    for (const [x, y] of spots(anchor, size)) {
      if (x < 12 || y < safeTop || x + size.w > innerWidth - 12 || y + size.h > innerHeight - 12) continue
      const box = { x, y, w: size.w, h: size.h }
      if (!blocked(box, occupied, panels, title)) return box
    }
    return null
  }

  function reticle(x, y, rad, color, rot, safeTop) {
    if (y < safeTop - 10) return
    ctx.save()
    ctx.translate(x, y)
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.85
    ctx.lineWidth = 1.25
    ctx.beginPath(); safeArc(ctx, 0, 0, rad, rot, rot + Math.PI * 0.36); ctx.stroke()
    ctx.beginPath(); safeArc(ctx, 0, 0, rad, rot + Math.PI, rot + Math.PI * 1.36); ctx.stroke()
    for (let i = 0; i < 4; i++) {
      const a = -rot * 0.5 + i * Math.PI * 0.5
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * (rad + 2.5), Math.sin(a) * (rad + 2.5))
      ctx.lineTo(Math.cos(a) * (rad + 6), Math.sin(a) * (rad + 6))
      ctx.stroke()
    }
    ctx.restore()
  }

  function measureTag(title, sub) {
    ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif'
    const head = ellipsize(ctx, title, 168)
    ctx.font = '600 12px "SF Mono", Menlo, monospace'
    const foot = sub ? ellipsize(ctx, sub, 168) : ''
    ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif'
    const tw1 = ctx.measureText(head).width
    ctx.font = '600 12px "SF Mono", Menlo, monospace'
    const tw2 = foot ? ctx.measureText(foot).width : 0
    return { head, foot, w: Math.max(tw1 + 14, tw2) + 20, h: foot ? 38 : 24 }
  }

  function drawTag(box, tag, accent, colors, anchor) {
    ctx.save()
    ctx.strokeStyle = accent
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.moveTo(anchor.x, anchor.y)
    ctx.lineTo(box.x + box.w * 0.5, box.y < anchor.y ? box.y + box.h : box.y)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.shadowColor = colors.light ? 'rgba(17, 24, 39, 0.12)' : 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 4
    roundRect(ctx, box.x, box.y, box.w, box.h, 7)
    ctx.fillStyle = colors.bg
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = accent
    ctx.globalAlpha = 0.46
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.fillStyle = accent
    ctx.beginPath(); safeArc(ctx, box.x + 10, box.y + 12, 3, 0, TAU); ctx.fill()
    ctx.fillStyle = colors.text
    ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(tag.head, box.x + 18, box.y + 16)
    if (tag.foot) {
      ctx.fillStyle = accent
      ctx.font = '600 12px "SF Mono", Menlo, monospace'
      ctx.fillText(tag.foot, box.x + 10, box.y + 31)
    }
    ctx.restore()
  }

  function drawChip(box, text, accent, colors, round) {
    ctx.save()
    roundRect(ctx, box.x, box.y, box.w, box.h, round)
    ctx.fillStyle = colors.bg
    ctx.fill()
    ctx.strokeStyle = colors.border
    ctx.stroke()
    ctx.fillStyle = accent
    ctx.beginPath(); safeArc(ctx, box.x + 9, box.y + box.h * 0.5, 2.8, 0, TAU); ctx.fill()
    ctx.fillStyle = colors.text
    ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(text, box.x + 16, box.y + 15)
    ctx.restore()
  }

  function overview(time, matrix, colors, safeTop, panels, title) {
    const occupied = []
    const show = (anchor, titleText, sub, accent) => {
      const tag = measureTag(titleText, sub)
      const box = place(anchor, tag, occupied, panels, title, safeTop)
      if (!box) return false
      occupied.push(box)
      drawTag(box, tag, accent, colors, anchor)
      return true
    }
    const selected = pillars[state.skill]
    if (selected) {
      const point = project(matrix, [selected.x, selected.top + 0.3, selected.z], innerWidth, innerHeight)
      if (point.visible) {
        const skill = skills[state.skill]
        reticle(point.x, point.y, 19, accentOf(skill.status, colors), -time * 0.9, safeTop)
        show(point, skillText(skill), `${comma(skill.calls)} 次 · ${skill.qps.toFixed(1)} QPS`, accentOf(skill.status, colors))
      }
    }
    for (const skill of alerts) {
      const pillar = pillars[skill.index]
      const point = project(matrix, [pillar.x, pillar.top + 0.3, pillar.z], innerWidth, innerHeight)
      if (!point.visible || point.x < 24 || point.x > innerWidth - 24 || point.y < safeTop - 14 || point.y > innerHeight - 30) continue
      reticle(point.x, point.y, 16 + Math.sin(time * 3.8) * 2, colors.red, time * 1.1, safeTop)
      if (skill.index !== state.skill) show(point, `告警 · ${skillText(skill)}`, `${skill.rate}% · ${skill.ms}ms`, colors.red)
    }
    if (state.hoverSkill >= 0 && state.hoverSkill !== state.skill) {
      const pillar = pillars[state.hoverSkill]
      const point = project(matrix, [pillar.x, pillar.top + 0.35, pillar.z], innerWidth, innerHeight)
      if (point.visible) {
        const accent = accentOf(pillar.skill.status, colors)
        reticle(point.x, point.y, 14, accent, time * 1.6, safeTop)
        show(point, skillText(pillar.skill), `${pillar.skill.qps.toFixed(1)} QPS`, accent)
      }
    }
    groups.forEach((group, index) => {
      const end = routeAt(index, routes[index].last)
      const point = project(matrix, [end.x, end.y + 0.55, end.z], innerWidth, innerHeight)
      if (!point.visible || point.y < safeTop + 12 || point.y > innerHeight - 42) return
      ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif'
      const text = ellipsize(ctx, groupText(group), 120)
      const box = place(point, { w: ctx.measureText(text).width + 22, h: 22 }, occupied, panels, title, safeTop)
      if (!box) return
      occupied.push(box)
      ctx.save()
      ctx.globalAlpha = state.scope === 'all' || state.scope === index ? 0.92 : 0.32
      drawChip(box, text, index % 2 ? colors.cyan : colors.gold, colors, 999)
      ctx.restore()
    })
    if (typeof state.scope === 'number') {
      for (const pillar of pillars) {
        if (pillar.skill.group !== state.scope || pillar.index === state.skill) continue
        const point = project(matrix, [pillar.x, pillar.top + 0.35, pillar.z], innerWidth, innerHeight)
        if (!point.visible || point.y < safeTop + 8 || point.y > innerHeight - 50) continue
        show(point, skillText(pillar.skill), null, accentOf(pillar.skill.status, colors))
      }
    }
  }

  function library(time, matrix, colors, safeTop, panels) {
    const occupied = []
    const ordered = [...shelves].sort((a, b) => rank(b) - rank(a))
    for (const slot of ordered) {
      const unit = slot.unit
      const selected = state.unit === unit.id, hover = state.hoverUnit === unit.id
      if (!inShown(unit) && !selected && !hover) continue
      const top = slot.ground + 0.25 + slot.height * (0.12 + 0.88 * effects.rise)
      const point = project(matrix, [slot.x, top + 0.25, slot.z], innerWidth, innerHeight)
      if (!point.visible || point.y < safeTop - 4 || point.y > innerHeight - 96) continue
      if (selected || hover) {
        reticle(point.x, point.y, selected ? 19 : 14, colors.gold, time * (selected ? 1 : 1.6), safeTop)
        const tag = measureTag(unitText(unit), `${size(unit.gb)} GB · ${size(unit.items)}万条`)
        const box = place(point, tag, occupied, panels, null, safeTop)
        if (box) { occupied.push(box); drawTag(box, tag, colors.gold, colors, point) }
        continue
      }
      ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif'
      const extreme = unit.id === largest.id || unit.id === smallest.id
      const prefix = unit.id === largest.id ? '▲ ' : unit.id === smallest.id ? '▼ ' : ''
      const label = ellipsize(ctx, prefix + unitText(unit), 108)
      const bw = ctx.measureText(label).width + 28
      const box = place(point, { w: bw, h: 30 }, occupied, panels, null, safeTop)
      if (!box) continue
      occupied.push(box)
      const accent = unit.gb >= largest.gb * 0.55 ? colors.gold : unit.id === smallest.id ? colors.red : colors.cyan
      ctx.save()
      roundRect(ctx, box.x, box.y, bw, 30, 6)
      ctx.fillStyle = colors.bg
      ctx.fill()
      ctx.strokeStyle = extreme ? accent : colors.border
      ctx.stroke()
      ctx.fillStyle = accent
      ctx.beginPath(); safeArc(ctx, box.x + 8, box.y + 10.5, 2.5, 0, TAU); ctx.fill()
      ctx.fillStyle = colors.text
      ctx.fillText(label, box.x + 14, box.y + 13.5)
      ctx.fillStyle = extreme ? accent : colors.sub
      ctx.font = '600 12px "SF Mono", Menlo, monospace'
      ctx.fillText(`${size(unit.gb)} GB`, box.x + 14, box.y + 25.5)
      ctx.restore()
    }
  }

  return (time, view) => {
    const ratio = Math.min(devicePixelRatio || 1, 2)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    const colors = palette()
    const ribbon = document.querySelector('.kpi')
    const safeTop = ribbon ? Math.max(146, Math.ceil(ribbon.getBoundingClientRect().bottom) + 12) : 156
    if (state.view === 'overview') {
      overview(time, view.matrix, colors, safeTop, [visiblePanel('skills-panel'), visiblePanel('detail-panel')], titleBox(view.matrix))
    } else {
      library(time, view.matrix, colors, safeTop, [visiblePanel('library-panel'), visiblePanel('library-filter')])
    }
  }
}

const inShown = unit => !state.category || unit.category === state.category
const rank = slot => (slot.unit.id === state.unit ? 100 : 0) + (slot.unit.id === state.hoverUnit ? 80 : 0)
  + (slot.unit.id === largest.id || slot.unit.id === smallest.id ? 60 : 0) + slot.unit.gb * 0.2

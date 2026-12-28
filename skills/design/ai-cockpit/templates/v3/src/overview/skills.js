import { groups, skills } from '../../../shared/cockpit.js'
import { arc, circle, glow, radial } from '../canvas.js'
import { TAU, clamp, project } from '../math.js'
import { still } from '../motion.js'
import { state } from '../state.js'
import { orbitPoint, slotAngle, slotRadius } from './layout.js'

const mostCalls = Math.max(1, ...skills.map(skill => skill.calls))
const groupSize = groups.map(({ index }) => skills.filter(skill => skill.group === index).length)

export const isListed = skill => state.filter === 'all' || (state.filter === 'warn' ? skill.status !== 'ok' : skill.group === state.filter)

// 每项技能本帧的位置和状态。bend 是它与中心之间连线的控制点
export function placeSkills({ camera, time, size, orbits }) {
  return skills.map(skill => {
    const orbit = orbits[skill.group]
    const angle = slotAngle(skill.slot, groupSize[skill.group], skill.group) + (still ? 0 : time * orbit.speed)
    const point = orbitPoint(orbit, angle, slotRadius(skill.slot), size)
    const at = project(point.x, point.y, point.z, camera)
    return {
      skill, at,
      bend: project(point.x * 0.52, point.y * 0.52 - 20, point.z * 0.52, camera),
      listed: isListed(skill),
      selected: skill.index === state.skill,
      hovered: skill.index === state.hoverSkill,
      r: (4.5 + skill.calls / mostCalls * 4) * clamp(at.scale, 0.58, 1.38)
    }
  })
}

function drawTether({ ctx, pal, core }, { skill, at, bend, listed, selected, hovered }, front, alpha) {
  const ok = skill.status === 'ok'
  ctx.beginPath()
  ctx.moveTo(core.x, core.y)
  ctx.quadraticCurveTo(bend.x, bend.y, at.x, at.y)
  if (selected || hovered) {
    ctx.strokeStyle = pal.status[skill.status]
    ctx.lineWidth = 1.7
    ctx.globalAlpha = 0.90
  } else if (listed) {
    ctx.strokeStyle = pal.tether[skill.status]
    ctx.lineWidth = ok ? (front ? 0.9 : 0.65) : 1.25
    ctx.globalAlpha = alpha * (ok ? 0.56 : 0.88)
  } else {
    ctx.strokeStyle = pal.faint
    ctx.lineWidth = 0.6
    ctx.globalAlpha = 0.14
  }
  ctx.stroke()
}

// 告警：两圈扩散的涟漪
function drawRipples({ ctx, time }, { at, r }, depth) {
  ctx.lineWidth = 1.6
  for (const delay of [0, 0.5]) {
    const progress = still ? 0.5 : (time * 0.78 + delay) % 1
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.scale(1, 0.56)
    circle(ctx, 0, 0, r + 5 + progress * 26 * clamp(at.scale, 0.7, 1.28))
    ctx.globalAlpha = (1 - progress) * 0.82 * depth
    ctx.stroke()
    ctx.restore()
  }
}

// 高负载：两段反向转动的弧
function drawSpinners({ ctx, time }, { skill, at, r }, depth) {
  const angle = still ? 0 : time * 1.4 + skill.index
  ctx.save()
  ctx.lineWidth = 1.25
  ctx.globalAlpha = 0.78 * depth
  arc(ctx, at.x, at.y, r + 5.2, angle, angle + Math.PI * 1.25)
  ctx.stroke()
  arc(ctx, at.x, at.y, r + 8.6, -angle * 0.8, -angle * 0.8 + Math.PI * 0.9)
  ctx.stroke()
  ctx.restore()
}

function drawOrb({ ctx, pal, time }, { skill, at, r, selected, hovered }, front) {
  const color = pal.status[skill.status]
  const active = selected || hovered
  // 外圈弧长表示成功率
  const start = -Math.PI / 2 + (still ? 0 : time * (skill.status === 'ok' ? 0.35 : 0.75) + skill.index * 0.5)
  arc(ctx, at.x, at.y, r + 3.1, start, start + TAU * clamp(skill.rate / 100, 0.45, 1))
  ctx.lineWidth = active ? 1.9 : 1.1
  ctx.stroke()

  circle(ctx, at.x, at.y, r * (active ? 1.32 : 1.05))
  ctx.fillStyle = radial(ctx, at.x - r * 0.25, at.y - r * 0.25, 0.4, at.x, at.y, r * 1.65, [[0, '#FFFFFF'], [0.42, color], [1, 'rgba(3, 8, 18, 0)']])
  if (!pal.light && (front || selected || skill.status !== 'ok')) glow(ctx, color, active ? 18 : 10)
  ctx.fill()
  ctx.shadowBlur = 0

  if (!selected) return
  circle(ctx, at.x, at.y, r + 8.5)
  ctx.lineWidth = 1.3
  ctx.setLineDash([4, 3])
  ctx.stroke()
  ctx.setLineDash([])
}

export function drawSkills(frame, nodes, front) {
  const { ctx, pal } = frame
  for (const node of nodes) {
    const { skill, at, listed, selected, hovered } = node
    const depth = front ? 1 : clamp(0.42 + (1 - (at.z - 15) / 460) * 0.42, 0.34, 0.84)
    const alpha = (listed || selected || hovered ? 1 : 0.14) * depth
    ctx.save()
    drawTether(frame, node, front, alpha)
    ctx.strokeStyle = pal.status[skill.status]
    if (listed || selected) {
      if (skill.status === 'warn') drawRipples(frame, node, depth)
      if (skill.status === 'busy') drawSpinners(frame, node, depth)
    }
    ctx.globalAlpha = alpha
    drawOrb(frame, node, front)
    ctx.restore()
  }
}

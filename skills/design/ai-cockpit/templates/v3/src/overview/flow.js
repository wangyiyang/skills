import { skills } from '../../../shared/cockpit.js'
import { circle, glow, polyline } from '../canvas.js'
import { clamp, lerp, seededRandom } from '../math.js'
import { still } from '../motion.js'

// 每项技能与中心之间来回的光点，每秒调用越多跑得越快，最忙的几项有两颗
const motes = (() => {
  const random = seededRandom(7741)
  const most = Math.max(0.1, ...skills.map(skill => skill.qps))
  return skills.flatMap(({ index, qps }) => Array.from({ length: qps >= most * 0.6 ? 2 : 1 }, () => ({
    skill: index, at: random(), speed: 0.24 + qps / most * 0.38 + random() * 0.08
  })))
})()

const pulses = []
// 有新动态时，从中心向该技能射出一束光
export function sendPulse(skill, status) {
  if (!still) pulses.push({ skill, status, progress: 0 })
}

function onTether(core, { at, bend }, t) {
  const back = 1 - t
  return {
    x: back * back * core.x + 2 * back * t * bend.x + t * t * at.x,
    y: back * back * core.y + 2 * back * t * bend.y + t * t * at.y
  }
}

function drawPulse({ ctx, pal, core }, node, { progress, status }) {
  const color = pal.status[status]
  const head = clamp(progress * 1.4, 0, 1)
  const tail = clamp(head - 0.35, 0, 1)
  ctx.save()
  polyline(ctx, Array.from({ length: 15 }, (_, i) => onTether(core, node, lerp(tail, head, i / 14))))
  ctx.strokeStyle = color
  ctx.lineWidth = 2.8
  ctx.lineCap = 'round'
  if (!pal.light) glow(ctx, color, 14)
  ctx.stroke()
  if (progress > 0.55) {
    const landed = (progress - 0.55) / 0.45
    circle(ctx, node.at.x, node.at.y, node.r + 4 + landed * 24)
    ctx.globalAlpha = (1 - landed) * 0.9
    ctx.lineWidth = 1.8
    ctx.stroke()
  }
  ctx.restore()
}

export function drawFlow(frame) {
  const { ctx, pal, core, nodes, dt } = frame
  ctx.save()
  for (const mote of motes) {
    const node = nodes[mote.skill]
    if (!node.listed) continue
    if (!still) mote.at = (mote.at + dt * mote.speed) % 1
    const at = onTether(core, node, mote.at)
    const color = pal.status[node.skill.status]
    circle(ctx, at.x, at.y, node.selected ? 2.5 : 1.7)
    ctx.fillStyle = color
    if (!pal.light) glow(ctx, color, 8)
    ctx.fill()
  }
  ctx.restore()

  for (let i = pulses.length - 1; i >= 0; i--) {
    pulses[i].progress += dt * 1.15
    if (pulses[i].progress >= 1) pulses.splice(i, 1)
    else drawPulse(frame, nodes[pulses[i].skill], pulses[i])
  }
}

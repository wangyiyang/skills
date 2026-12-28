import { brand, comma, skills, statusName } from '../../../shared/cockpit.js'
import { drawCallout } from '../callout.js'
import { MONO, SANS } from '../canvas.js'
import { clamp } from '../math.js'
import { state } from '../state.js'

const HEIGHT = 18
// 技能不多时位置宽裕，后半圈的也写全名
const roomy = skills.length <= 12
const caption = `${brand.company} · ${skills.length} 项 AI 技能协同全景`

const captionY = ({ camera, wordHeight, wordBox }) => (wordBox ? wordBox.y + wordBox.h : camera.cy + wordHeight / 2) + 16

export function drawCaption(frame) {
  const { ctx, pal, camera } = frame
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 12px ${MONO}`
  ctx.fillStyle = pal.labelMuted
  ctx.fillText(caption, camera.cx, captionY(frame))
  ctx.restore()
}

const important = node => node.selected || node.skill.status !== 'ok' || state.filter !== 'all'

// 放不下时先保留选中的、有问题的、离得近的
const priority = ({ skill, selected, listed, at }) =>
  (selected ? 1000 : 0) + { warn: 600, busy: 400, ok: 0 }[skill.status] + (state.filter !== 'all' && listed ? 320 : 0) - at.z * 0.6

const overlaps = (a, b) => a.x < b.x + b.w + 4 && a.x + a.w + 4 > b.x && a.y < b.y + b.h + 3 && a.y + a.h + 3 > b.y

// 大字下方的说明，以及告警和选中技能的光圈，标签都要避开
function reserved(frame) {
  const rings = frame.nodes.filter(node => node.selected || node.skill.status === 'warn').map(({ skill, at, r }) => (
    { x: at.x - r - 10, y: at.y - r - 10, w: (r + 10) * 2, h: (r + 10) * 2, owner: skill.index }))
  return [
    { x: frame.camera.cx - 210, y: captionY(frame) - 11, w: 420, h: 22 },
    frame.wordBox,
    ...rings
  ]
}

function fits(box, node, { w, h, size, wordBox }) {
  const { x, y, w: width } = box
  if (x < 14 || x + width > w - 14 || y < size.top || y + HEIGHT > h - 22) return false
  if (wordBox && overlaps(box, wordBox)) return false
  if (node.selected) return true
  // 左下角是图例
  return !(x < 230 && y + HEIGHT > h - 38)
}

export function drawLabels(frame) {
  const { ctx, pal, camera, nodes } = frame
  const taken = reserved(frame)
  ctx.save()
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  for (const node of [...nodes].sort((a, b) => priority(b) - priority(a))) {
    const { skill, at, r, selected, hovered, listed } = node
    if (hovered || !(listed || selected)) continue
    const text = at.z < 90 || roomy || important(node) ? `${skill.id} ${skill.short}` : skill.id
    ctx.font = `${important(node) ? 600 : 500} 12px ${SANS}`
    const onRight = at.x >= camera.cx
    const width = ctx.measureText(text).width + 10
    const box = { x: onRight ? at.x + r + 9 : at.x - r - 9 - width, y: at.y - HEIGHT / 2, w: width, h: HEIGHT }
    if (!fits(box, node, frame) || taken.some(other => other.owner !== skill.index && overlaps(box, other))) continue
    taken.push(box)

    ctx.globalAlpha = at.z <= 15 ? 1 : clamp(0.48 + (1 - at.z / 420) * 0.4, 0.42, 0.85)
    ctx.fillStyle = pal.labelHalo
    ctx.fillRect(box.x, box.y, width, HEIGHT)
    ctx.fillStyle = pal.status[skill.status]
    ctx.fillRect(onRight ? box.x : box.x + width - 2, box.y + 2, 2, HEIGHT - 4)
    ctx.fillStyle = selected || skill.status !== 'ok' ? pal.statusText[skill.status] : pal.labelText
    ctx.fillText(text, box.x + 5, at.y + 0.5)
  }
  ctx.restore()
}

export function drawHover(frame) {
  const node = frame.nodes[state.hoverSkill]
  if (!node) return
  const { id, name, calls, qps, rate, status } = node.skill
  drawCallout(frame, node.at, `${id} · ${name}`, `${comma(calls)} 次 · 每秒 ${qps.toFixed(1)} · ${rate}% · ${statusName[status]}`, frame.pal.status[status])
}

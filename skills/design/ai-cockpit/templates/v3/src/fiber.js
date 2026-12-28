// 主视觉大字：把字形扫描成一根根横向光纤，在三维空间里排成字
import { glyphRails } from '../../shared/glyphs.js'
import { MONO, circle, glow, line, linear, radial } from './canvas.js'
import { TAU, clamp, easeOutCubic, easeOutExpo, lerp, project, seededRandom } from './math.js'
import { still } from './motion.js'

const HEX = '0123456789ABCDEF'

export function createWord(text) {
  const { cols, rows, aspect, rails } = glyphRails(text)
  const random = seededRandom(20261228)
  const hex = () => HEX[Math.floor(random() * 16)]
  const fibers = [], arrivals = []
  rails.forEach(({ row, c0, c1, sym, letter }, index) => {
    const length = c1 - c0
    const angle = random() * TAU
    const distance = 110 + random() * 210
    const count = Math.max(1, Math.floor(length * 0.22))
    const y = (row + 0.5) / rows - 0.5
    fibers.push({
      row, length, sym, y, left: c0 / cols - 0.5, right: c1 / cols - 0.5,
      chars: Array.from({ length: count }, (_, i) => ({ char: hex(), at: (i + 0.5) / count, rate: 0.28 + random() * 1.4, phase: random() * 10 })),
      sparks: Array.from({ length: length >= 20 ? 2 : 1 }, () => ({ at: random(), speed: 0.30 + random() * 0.56, width: clamp(3.4 / Math.max(4, length), 0.10, 0.34) })),
      // 几个字母前后错开，转动时能看出层次
      depth: 5 + 16 * letter / (text.length - 1) + (random() - 0.5) * 3.5,
      from: { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.78, z: (random() - 0.5) * 260 },
      delay: row / rows * 0.34 + random() * 0.14,
      phase: random() * TAU
    })
    if (length < 8 || index % 2) return
    arrivals.push({
      sym, y, x: (c0 + c1) / 2 / cols - 0.5,
      from: { x: Math.cos(angle + 0.35) * distance * 1.12, y: Math.sin(angle + 0.35) * distance * 0.85, z: (random() - 0.5) * 280 },
      text: hex() + hex(),
      delay: row / rows * 0.28
    })
  })
  // 星点接着用同一串随机数，打开页面时分布与原型一致
  const stars = Array.from({ length: 140 }, () => {
    const u = random() * 2 - 1
    const angle = random() * TAU
    const reach = 220 + random() * 480
    const flat = Math.sqrt(Math.max(0, 1 - u * u))
    return {
      x: reach * flat * Math.cos(angle), y: reach * u * 0.68, z: reach * flat * Math.sin(angle),
      size: 0.65 + random() * 1.5, alpha: 0.14 + random() * 0.44, phase: random() * TAU, gold: random() > 0.84
    }
  })
  return { rows, aspect, fibers, arrivals, stars }
}

const arrival = (fiber, opening) => easeOutExpo(clamp((opening - fiber.delay) / (1 - fiber.delay * 0.9), 0, 1))

// 鼠标靠近时光纤上下让开
function dodge(pointer, p0, p1, scale) {
  if (!pointer || still) return 0
  const y = (p0.y + p1.y) / 2
  const distance = Math.hypot(pointer.x - (p0.x + p1.x) / 2, pointer.y - y)
  const reach = 84 * scale
  return distance < reach ? (y - pointer.y) / Math.max(12, distance) * (1 - distance / reach) * 5.2 * scale : 0
}

function place(fiber, view) {
  const { word, camera, width, height, scale, time } = view
  const arrived = arrival(fiber, view.opening)
  const away = (1 - arrived) * scale
  const lag = Math.abs(view.sinceRefresh - fiber.row / word.rows * 0.55)
  const flash = view.sinceRefresh < 1.15 && lag < 0.24 ? Math.cos(lag / 0.24 * Math.PI / 2) : 0
  const shift = fiber.from.x * away + Math.sin(time * 38 + fiber.row) * 11 * flash * scale
  const y = fiber.y * height + fiber.from.y * away
  const sway = still ? 0 : Math.sin(time * 1.45 + fiber.phase) * 2.2
  const z = (fiber.depth + sway) * scale + fiber.from.z * away
  const p0 = project(fiber.left * width + shift, y, z, camera)
  const p1 = project(fiber.right * width + shift, y, z, camera)
  const offset = arrived > 0.9 ? dodge(view.pointer, p0, p1, scale) : 0
  return {
    arrived, flash, x0: p0.x, x1: p1.x, y0: p0.y + offset, y1: p1.y + offset,
    thick: Math.max(1.2, view.thick * (p0.scale + p1.scale) / 2), alpha: 0.24 + 0.76 * arrived
  }
}

function drawEcho({ ctx, pal, word, camera, width, height, scale, thick, opening }) {
  for (const fiber of word.fibers) {
    const arrived = arrival(fiber, opening)
    if (arrived < 0.18) continue
    const z = (fiber.depth - 24) * scale
    const p0 = project(fiber.left * width, fiber.y * height, z, camera)
    const p1 = project(fiber.right * width, fiber.y * height, z, camera)
    line(ctx, p0.x, p0.y, p1.x, p1.y)
    ctx.strokeStyle = pal.fibers[fiber.sym].echo
    ctx.lineWidth = Math.max(1.1, thick * (p0.scale + p1.scale) * 0.45)
    ctx.globalAlpha = arrived * (pal.light ? 0.52 : 0.76)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

// 一根光纤由外鞘、发光的芯和顶部高光三笔组成
function drawFiber({ ctx, pal, hover, scale }, tint, { x0, x1, y0, y1, thick, flash, alpha }) {
  const drop = pal.light ? 1.3 * scale : 0
  line(ctx, x0, y0 + drop, x1, y1 + drop)
  ctx.strokeStyle = tint.sheath
  ctx.lineWidth = thick * (pal.light ? 1.1 : 1.36)
  ctx.stroke()

  line(ctx, x0, y0, x1, y1)
  ctx.strokeStyle = flash > 0.42 ? pal.flash : tint.core
  ctx.lineWidth = thick
  glow(ctx, tint.glow, (pal.light ? 2 + hover * 3 + flash * 6 : 7 + hover * 9 + flash * 15) * scale)
  ctx.stroke()
  ctx.shadowBlur = 0

  line(ctx, x0, y0 - thick * 0.28, x1, y1 - thick * 0.28)
  ctx.strokeStyle = pal.light ? `rgba(255,255,255,${0.48 * alpha})` : `rgba(235,252,255,${0.32 * alpha})`
  ctx.lineWidth = Math.max(0.55, thick * 0.17)
  ctx.stroke()
}

function drawSparks({ ctx, pal, hover, dt }, tint, sparks, { x0, x1, y0, y1, thick, flash }) {
  ctx.lineWidth = thick * (pal.light ? 0.65 : 0.84)
  for (const spark of sparks) {
    if (!still) spark.at = (spark.at + dt * spark.speed * (1 + (hover + flash) * 2.2)) % 1
    const tail = Math.max(0, spark.at - spark.width)
    const ends = [lerp(x0, x1, tail), lerp(y0, y1, tail), lerp(x0, x1, spark.at), lerp(y0, y1, spark.at)]
    line(ctx, ...ends)
    ctx.strokeStyle = linear(ctx, ...ends, [[0, 'rgba(255,255,255,0)'], [0.60, tint.bright], [1, tint.tip]])
    ctx.stroke()
  }
}

// 光纤里缓慢流过的字符只是纹理，不是给人读的文字
function drawTexture({ ctx, pal, hover, time }, tint, fiber, { x0, x1, y0, y1, thick, flash, alpha }) {
  ctx.font = `700 ${Math.max(5.5, thick * 0.84).toFixed(1)}px ${MONO}`
  ctx.fillStyle = flash > 0.38 ? '#FFFFFF' : tint.text
  ctx.globalAlpha = (pal.light ? 0.70 : 0.60) * alpha
  for (const [i, item] of fiber.chars.entries()) {
    if (!still && (flash > 0.25 || Math.sin(time * item.rate * 5 + item.phase) > 0.975)) {
      item.char = HEX[Math.floor((time * 29 + i * 7 + fiber.row * 11) % 16)]
    }
    const at = still ? item.at : (item.at + time * 0.07 * (1 + hover)) % 1
    ctx.fillText(item.char, lerp(x0, x1, at), lerp(y0, y1, at) + 0.4)
  }
  ctx.globalAlpha = 1
}

// 开场时字符从四周飞入
function drawArrivals({ ctx, pal, word, camera, width, height, scale, opening }) {
  ctx.font = `600 ${Math.max(12, Math.round(12 * scale))}px ${MONO}`
  for (const { x, y, sym, from, text, delay } of word.arrivals) {
    const progress = clamp((opening - delay) / 0.68, 0, 1)
    if (progress >= 1) continue
    const away = (1 - easeOutCubic(progress)) * scale
    const at = project(x * width + from.x * away, y * height + from.y * away, from.z * away, camera)
    ctx.fillStyle = pal.light ? pal.fibers[sym].core : pal.fibers[sym].bright
    ctx.globalAlpha = (1 - progress) * 0.85
    ctx.fillText(text, at.x, at.y)
  }
  ctx.globalAlpha = 1
}

// view：ctx、pal、word、camera、dt、time、pointer、width 字宽、scale 纵深与光晕的比例、
// opening 开场进度 0 到 1、sinceRefresh 距上次刷新的秒数
export function drawWord(view) {
  const { ctx, pal, word, camera, width, scale, pointer } = view
  view.height = width / word.aspect
  view.thick = Math.max(2, view.height / word.rows * (pal.light ? 0.69 : 0.66))
  const distance = pointer ? Math.hypot(pointer.x - camera.cx, pointer.y - camera.cy) : Infinity
  view.hover = Math.max(0, 1 - distance / (220 * scale))

  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineCap = 'round'
  const reach = 360 * scale * 0.62
  circle(ctx, camera.cx, camera.cy, reach)
  ctx.fillStyle = radial(ctx, camera.cx, camera.cy, 8, camera.cx, camera.cy, reach, [[0, pal.coreGlow[0]], [0.55, pal.coreGlow[1]], [1, 'rgba(0,0,0,0)']])
  ctx.fill()

  drawEcho(view)
  for (const fiber of word.fibers) {
    const tint = pal.fibers[fiber.sym]
    const spot = place(fiber, view)
    drawFiber(view, tint, spot)
    drawSparks(view, tint, fiber.sparks, spot)
    if (spot.arrived > 0.35 && fiber.length >= 12) drawTexture(view, tint, fiber, spot)
  }
  if (view.opening < 0.98) drawArrivals(view)
  ctx.restore()
}

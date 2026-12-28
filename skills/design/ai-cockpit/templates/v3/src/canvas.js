import { TAU } from './math.js'

export const SANS = '"PingFang SC", "Microsoft YaHei", -apple-system, sans-serif'
export const MONO = '"SF Mono", Menlo, Consolas, "PingFang SC", "Microsoft YaHei", monospace'

// 高分屏最多按 2 倍绘制，再高看不出差别却更慢
const pixelRatio = () => Math.min(devicePixelRatio || 1, 2)

export function createSurface(canvas) {
  const ctx = canvas.getContext('2d')
  const surface = {
    canvas, ctx, w: 0, h: 0, ratio: 1,
    // 所在视图隐藏时量不到尺寸，保留上一次的结果
    resize({ width, height } = canvas.parentElement.getBoundingClientRect()) {
      if (width < 10 || height < 10) return
      surface.ratio = pixelRatio()
      surface.w = width
      surface.h = height
      canvas.width = Math.round(width * surface.ratio)
      canvas.height = Math.round(height * surface.ratio)
    },
    clear() {
      ctx.setTransform(surface.ratio, 0, 0, surface.ratio, 0, 0)
      ctx.clearRect(0, 0, surface.w, surface.h)
    }
  }
  return surface
}

// 以下几个只画出路径，描边或填充由调用处决定
export function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
}
export function arc(ctx, x, y, r, from, to) {
  ctx.beginPath()
  if (r > 0.05) ctx.arc(x, y, r, from, to)
}
export const circle = (ctx, x, y, r) => arc(ctx, x, y, r, 0, TAU)
export function oval(ctx, x, y, rx, ry) {
  ctx.beginPath()
  if (rx > 0.05 && ry > 0.05) ctx.ellipse(x, y, rx, ry, 0, 0, TAU)
}
export function polygon(ctx, points) {
  ctx.beginPath()
  points.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
}
export function polyline(ctx, points) {
  ctx.beginPath()
  points.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
}

const withStops = (gradient, stops) => {
  for (const [offset, color] of stops) gradient.addColorStop(offset, color)
  return gradient
}
export const radial = (ctx, x0, y0, r0, x1, y1, r1, stops) => withStops(ctx.createRadialGradient(x0, y0, r0, x1, y1, r1), stops)
export const linear = (ctx, x0, y0, x1, y1, stops) => withStops(ctx.createLinearGradient(x0, y0, x1, y1), stops)

export function glow(ctx, color, blur) {
  ctx.shadowColor = color
  ctx.shadowBlur = blur
}

// 放不下就从末尾裁掉并加省略号
export function fitText(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text
  const chars = [...text]
  while (chars.length > 1 && ctx.measureText(chars.join('') + '…').width > width) chars.pop()
  return chars.join('') + '…'
}

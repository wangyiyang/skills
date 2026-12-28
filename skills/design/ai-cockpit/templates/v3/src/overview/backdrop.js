import { groups } from '../../../shared/cockpit.js'
import { circle, polyline, radial } from '../canvas.js'
import { TAU, clamp, easeOutCubic, project } from '../math.js'
import { still } from '../motion.js'
import { state } from '../state.js'
import { orbitPoint } from './layout.js'

export function drawHalo({ ctx, w, h, pal, camera }) {
  const [near, middle, far] = pal.halo
  ctx.fillStyle = radial(ctx, camera.cx, camera.cy, 12, camera.cx, camera.cy, Math.max(w, h) * 0.58, [[0, near], [0.48, middle], [1, far]])
  ctx.fillRect(0, 0, w, h)
}

export function drawStars({ ctx, w, h, pal, camera, time, stars }) {
  for (const star of stars) {
    const at = project(star.x, star.y, star.z, camera)
    if (at.z > 760 || at.x < -10 || at.x > w + 10 || at.y < 0 || at.y > h) continue
    const fade = clamp(1 - (at.z + 400) / 1100, 0.15, 1)
    const twinkle = still ? 1 : 0.72 + 0.28 * Math.sin(time * 1.9 + star.phase)
    const [rgb, strength] = star.gold ? [pal.statusRgb.busy, pal.light ? 0.55 : 0.85] : [pal.starRgb, pal.light ? 0.45 : 0.82]
    circle(ctx, at.x, at.y, star.size * at.scale)
    ctx.fillStyle = `rgba(${rgb}, ${(star.alpha * fade * twinkle * strength).toFixed(3)})`
    ctx.fill()
  }
}

const waves = []
// 点「刷新」时从中心扩散的一圈波纹
export function sendWave(status) {
  if (!still) waves.push({ progress: 0, status })
}

export function drawWaves({ ctx, w, h, pal, camera, dt }) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const wave = waves[i]
    wave.progress += dt * 0.85
    if (wave.progress >= 1) {
      waves.splice(i, 1)
      continue
    }
    const left = 1 - wave.progress
    circle(ctx, camera.cx, camera.cy, 40 + easeOutCubic(wave.progress) * Math.max(w, h) * 0.56)
    ctx.strokeStyle = `rgba(${pal.statusRgb[wave.status]}, ${(left * (pal.light ? 0.38 : 0.56)).toFixed(3)})`
    ctx.lineWidth = Math.max(0.8, left * 2.8)
    ctx.stroke()
  }
}

export function drawOrbits({ ctx, pal, camera, size, orbits }) {
  for (const { index } of groups) {
    const focused = state.filter === index
    ctx.strokeStyle = focused ? pal.orbitActive : state.filter === 'all' ? pal.orbit : pal.faint
    ctx.lineWidth = focused ? 1.5 : 0.85
    polyline(ctx, Array.from({ length: 65 }, (_, i) => {
      const point = orbitPoint(orbits[index], i / 64 * TAU, 1, size)
      return project(point.x, point.y, point.z, camera)
    }))
    ctx.stroke()
  }
}

import { brand, groups } from '../../../shared/cockpit.js'
import { createSurface } from '../canvas.js'
import { createWord, drawWord } from '../fiber.js'
import { clamp, project } from '../math.js'
import { glide, still } from '../motion.js'
import { palette } from '../palette.js'
import { state } from '../state.js'
import { drawHalo, drawOrbits, drawStars, drawWaves } from './backdrop.js'
import { drawFlow } from './flow.js'
import { drawCaption, drawHover, drawLabels } from './labels.js'
import { pickOrbits, stageSize, wordWidth } from './layout.js'
import { drawRings } from './rings.js'
import { drawSkills, placeSkills } from './skills.js'

const word = createWord(brand.topic)
const orbits = pickOrbits(groups.length)

// 大字用更小的倾角，标签按它投影后的外框避让
function wordView(camera, width, aspect) {
  const wordCam = {
    rx: clamp(camera.rx * 0.42, -0.28, 0.28),
    ry: clamp(Math.sin(camera.ry) * 0.34, -0.36, 0.36),
    cx: camera.cx, cy: camera.cy, fov: camera.fov
  }
  const height = width / aspect
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => project(sx * width / 2, sy * height / 2, 0, wordCam))
  const xs = corners.map(point => point.x), ys = corners.map(point => point.y)
  const pad = 16
  return {
    wordCam, wordHeight: height,
    wordBox: {
      x: Math.min(...xs) - pad, y: Math.min(...ys) - pad,
      w: Math.max(...xs) - Math.min(...xs) + pad * 2,
      h: Math.max(...ys) - Math.min(...ys) + pad * 2
    }
  }
}

export function createOverview(canvas) {
  const surface = createSurface(canvas)
  const cam = {
    rx: 0.22, ry: 0.18, targetRx: 0.22, targetRy: 0.18,
    zoom: 1, targetZoom: 1, velRx: 0, velRy: 0,
    dragging: false, moved: false, lastX: 0, lastY: 0,
    pointer: { x: -999, y: -999, active: false },
    nodes: []
  }

  function cameraOf(size) {
    return {
      rx: still ? 0.20 : cam.rx,
      ry: still ? 0.16 : cam.ry,
      cx: surface.w * 0.50,
      cy: (size.top + size.bottom) * 0.5 + 2,
      fov: size.fov
    }
  }

  function resize() {
    surface.resize()
  }

  function render(dt, time) {
    if (surface.w < 20 || surface.h < 20) resize()
    if (surface.w < 20 || surface.h < 20) return
    surface.clear()
    const pal = palette()
    if (!cam.dragging) {
      if (state.rotating && !still) {
        cam.targetRy += dt * 0.082
        cam.targetRx = glide(cam.targetRx, 0.22 + Math.sin(time * 0.26) * 0.085, dt * 0.7)
      } else {
        cam.targetRy += cam.velRy * dt
        cam.targetRx = clamp(cam.targetRx + cam.velRx * dt, -0.66, 0.66)
        cam.velRy *= 0.06 ** dt
        cam.velRx *= 0.06 ** dt
      }
    }
    cam.zoom = glide(cam.zoom, cam.targetZoom, Math.min(1, dt * 7))
    cam.rx = glide(cam.rx, cam.targetRx, Math.min(1, dt * 8))
    cam.ry = glide(cam.ry, cam.targetRy, Math.min(1, dt * 8))

    const size = stageSize(surface.w, surface.h, cam.zoom)
    const camera = cameraOf(size)
    const width = wordWidth(size.word, word.aspect)
    const nodes = placeSkills({ camera, time, size, orbits })
    cam.nodes = [...nodes].sort((a, b) => a.at.z - b.at.z)
    const view = wordView(camera, width, word.aspect)
    const frame = {
      ctx: surface.ctx, w: surface.w, h: surface.h, pal, camera, time, dt, size,
      nodes, core: project(0, 0, 0, camera),
      wordWidth: width, wordHeight: view.wordHeight, wordBox: view.wordBox
    }

    drawHalo(frame)
    drawStars({ ...frame, stars: word.stars })
    drawWaves(frame)
    drawOrbits({ ...frame, orbits })
    drawSkills(frame, nodes.filter(node => node.at.z > 15).sort((a, b) => b.at.z - a.at.z), false)
    drawRings(frame)
    drawWord({
      ctx: surface.ctx, pal, word, dt, time,
      camera: view.wordCam,
      width, scale: width / 360,
      pointer: cam.pointer.active ? cam.pointer : null,
      opening: still ? 1 : clamp((performance.now() - state.started) / 720, 0, 1),
      sinceRefresh: (performance.now() - state.refreshed) / 1000
    })
    drawCaption(frame)
    drawFlow(frame)
    drawSkills(frame, nodes.filter(node => node.at.z <= 15).sort((a, b) => b.at.z - a.at.z), true)
    drawLabels(frame)
    drawHover(frame)
  }

  function hit(x, y) {
    let best = -1, dist = 26
    for (const node of cam.nodes) {
      const d = Math.hypot(x - node.at.x, y - node.at.y)
      if (d < dist) { dist = d; best = node.skill.index }
    }
    return best
  }

  return { canvas, cam, resize, render, hit }
}

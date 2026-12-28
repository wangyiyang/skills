import { comma, size, units } from '../../../shared/cockpit.js'
import { createSurface } from '../canvas.js'
import { clamp, lerp } from '../math.js'
import { still } from '../motion.js'
import { palette } from '../palette.js'
import { fillOf, focusOf } from '../data.js'
import { state } from '../state.js'
import { drawCorridor } from './corridor.js'
import { createProjector } from './project.js'
import { drawShelves, pulseUnit } from './shelves.js'

export function createLibrary() {
  const canvas = document.getElementById('canvas-bookwall')
  const stage = document.getElementById('bookwall-stage')
  const tooltip = document.getElementById('kb-tooltip')
  const surface = createSurface(canvas)
  const cam = { yaw: 0.08, pitch: 0.06, targetYaw: 0.08, targetPitch: 0.06 }
  let dragging = false, moved = false, dragX = 0, dragY = 0, hits = []

  function resize() { surface.resize() }

  function showTip(unit, mx, my) {
    const focus = focusOf(unit)
    tooltip.className = 'canvas-tooltip visible' + (fillOf(unit) >= 80 ? ' is-busy' : '')
    tooltip.innerHTML = `<div class="tt-head"><span class="tt-code">单位 ${unit.id}${unit.category ? ' · ' + unit.category : ''}</span><span class="tt-badge">占比 ${fillOf(unit)}%</span></div>
      <div class="tt-title" title="${unit.name}">${unit.name}</div>
      ${focus ? `<div class="tt-sub">主要内容：${focus}</div>` : ''}
      <div class="tt-grid">
        <div class="tt-kv"><span>知识容量</span><strong>${unit.gb.toFixed(1)} GB</strong></div>
        <div class="tt-kv"><span>知识条数</span><strong>${size(unit.items)} 万条</strong></div>
        <div class="tt-kv"><span>文档份数</span><strong>${comma(unit.docs)} 份</strong></div>
        ${unit.todayGb ? `<div class="tt-kv"><span>今日新增</span><strong>+${unit.todayGb.toFixed(2)} GB</strong></div>` : ''}
      </div>`
    const tw = 252, th = 132, pad = 14
    let tx = mx + 18, ty = my - 26
    if (tx + tw > surface.w - pad) tx = mx - tw - 18
    if (ty + th > surface.h - pad) ty = surface.h - th - pad
    if (ty < 46) ty = 46
    tooltip.style.left = Math.round(tx) + 'px'
    tooltip.style.top = Math.round(ty) + 'px'
  }

  function hoverAt(mx, my) {
    const found = [...hits].reverse().find(hit => mx >= hit.minX && mx <= hit.maxX && my >= hit.minY && my <= hit.maxY)
    state.hoverUnit = found ? found.unit.index : -1
    if (found) {
      stage.style.cursor = 'pointer'
      showTip(found.unit, mx, my)
    } else {
      stage.style.cursor = dragging ? 'grabbing' : 'grab'
      tooltip.classList.remove('visible')
    }
    return found
  }

  stage.addEventListener('pointerdown', event => {
    if (event.target !== canvas) return
    dragging = true
    moved = false
    dragX = event.clientX
    dragY = event.clientY
    stage.style.cursor = 'grabbing'
  })
  window.addEventListener('pointermove', event => {
    if (state.view !== 'library') return
    const rect = stage.getBoundingClientRect()
    const mx = event.clientX - rect.left, my = event.clientY - rect.top
    if (dragging) {
      const dx = event.clientX - dragX, dy = event.clientY - dragY
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true
      dragX = event.clientX
      dragY = event.clientY
      cam.targetYaw = clamp(cam.targetYaw + dx * 0.0038, -0.34, 0.34)
      cam.targetPitch = clamp(cam.targetPitch + dy * 0.0032, -0.22, 0.22)
      tooltip.classList.remove('visible')
    } else if (mx >= 0 && mx <= surface.w && my >= 0 && my <= surface.h) hoverAt(mx, my)
  })
  window.addEventListener('pointerup', () => {
    if (!dragging) return
    dragging = false
    stage.style.cursor = state.hoverUnit >= 0 ? 'pointer' : 'grab'
  })
  canvas.addEventListener('click', event => {
    if (moved) return
    const rect = stage.getBoundingClientRect()
    const found = hoverAt(event.clientX - rect.left, event.clientY - rect.top)
    if (found) window.dispatchEvent(new CustomEvent('cockpit-lock-unit', { detail: found.unit.index }))
  })
  canvas.addEventListener('dblclick', () => { cam.targetYaw = 0.08; cam.targetPitch = 0.06 })
  stage.addEventListener('pointerleave', () => {
    if (!dragging) {
      state.hoverUnit = -1
      tooltip.classList.remove('visible')
    }
  })

  function render(dt, time) {
    if (surface.w < 10 || surface.h < 10) resize()
    if (surface.w < 10 || surface.h < 10) return
    let yaw = cam.targetYaw, pitch = cam.targetPitch
    if (state.rotating && !dragging && state.hoverUnit < 0 && !still) {
      yaw += Math.sin(time * 0.32) * 0.065
      pitch += Math.cos(time * 0.25) * 0.025
    }
    cam.yaw = still ? yaw : lerp(cam.yaw, yaw, clamp(dt * 6, 0.05, 0.3))
    cam.pitch = still ? pitch : lerp(cam.pitch, pitch, clamp(dt * 6, 0.05, 0.3))
    surface.clear()
    const pal = palette()
    const proj = createProjector(cam, surface)
    drawCorridor({ ctx: surface.ctx, w: surface.w, h: surface.h, pal, time, proj })
    hits = drawShelves({ ctx: surface.ctx, pal, proj, cam, dt })
  }

  return { resize, render, pulse: pulseUnit, units }
}

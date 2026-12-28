import { clamp } from '../math.js'
import { state } from '../state.js'
import { selectSkill } from '../panel.js'

export function bindOverview(overview) {
  const { canvas, cam } = overview
  canvas.addEventListener('pointerdown', event => {
    cam.dragging = true
    cam.moved = false
    cam.lastX = event.clientX
    cam.lastY = event.clientY
    cam.velRy = 0
    cam.velRx = 0
    canvas.classList.add('is-dragging')
    canvas.setPointerCapture?.(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect()
    cam.pointer.x = event.clientX - rect.left
    cam.pointer.y = event.clientY - rect.top
    cam.pointer.active = true
    if (cam.dragging) {
      const dx = event.clientX - cam.lastX, dy = event.clientY - cam.lastY
      if (Math.abs(dx) + Math.abs(dy) > 2) cam.moved = true
      cam.targetRy += dx * 0.0068
      cam.targetRx = clamp(cam.targetRx + dy * 0.0052, -0.66, 0.66)
      cam.velRy = dx * 0.14
      cam.velRx = dy * 0.10
      cam.lastX = event.clientX
      cam.lastY = event.clientY
      state.hoverSkill = -1
      return
    }
    state.hoverSkill = overview.hit(cam.pointer.x, cam.pointer.y)
    canvas.classList.toggle('is-hovering', state.hoverSkill >= 0)
  })
  canvas.addEventListener('pointerup', event => {
    const dragged = cam.moved
    cam.dragging = false
    canvas.classList.remove('is-dragging')
    try { canvas.releasePointerCapture?.(event.pointerId) } catch { /* 指针已释放 */ }
    if (!dragged && state.hoverSkill >= 0) selectSkill(state.hoverSkill, { scroll: true, pulse: true })
  })
  canvas.addEventListener('dblclick', () => {
    cam.targetRx = 0.22
    cam.targetRy = 0.18
    cam.targetZoom = 1
  })
  canvas.addEventListener('pointerleave', () => {
    cam.pointer.active = false
    if (!cam.dragging) {
      state.hoverSkill = -1
      canvas.classList.remove('is-hovering')
    }
  })
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    cam.targetZoom = clamp(cam.targetZoom - event.deltaY * 0.0007, 0.78, 1.30)
  }, { passive: false })
}

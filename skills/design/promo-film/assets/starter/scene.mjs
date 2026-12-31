import * as T from 'three'
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'
const frame = window.finalCanvas = document.querySelector('canvas')
const ctx = frame.getContext('2d', { alpha: false })
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(31, 16 / 9, 1, 45)
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
renderer.setSize(frame.width, frame.height)
camera.setViewOffset(1920, 1080, -400, 0, 1920, 1080)
const ink = '#163f43', accent = '#c54c23'
const ease = (t, start, end) => T.MathUtils.smootherstep(t, start, end)
const font = (size, weight = 600) => weight + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif'

function box(parent, w, h, d, z, color) {
  const geometry = new RoundedBoxGeometry(w, h, d, 4, Math.min(0.13, d / 2))
  const body = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 0.46 }))
  body.position.z = z
  parent.add(body)
  return body
}

// 字面和接触阴影都固定在物体的局部平面上，每单位 200 像素。
function decal(parent, w, h, z, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w * 200
  canvas.height = h * 200
  const g = canvas.getContext('2d')
  g.textBaseline = 'middle'
  paint(g, canvas.width, canvas.height)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const plane = new T.Mesh(new T.PlaneGeometry(w, h), material)
  plane.position.z = z
  parent.add(plane)
  return plane
}

function shadow(w, h, z, blur) {
  return decal(scene, w + 2 * blur, h + 2 * blur, z, g => {
    g.fillStyle = '#122824'
    g.filter = 'blur(' + blur * 65 + 'px)'
    g.beginPath()
    g.roundRect(blur * 200, blur * 200, w * 200, h * 200, 36)
    g.fill()
  })
}

function calendar() {
  scene.add(new T.HemisphereLight(0xfffcf3, 0x97acbc, 1.78))
  const sun = new T.DirectionalLight(0xfff4e2, 2.08)
  sun.position.set(-5, 6, 7)
  scene.add(sun)
  const base = shadow(7.86, 6.56, -0.56, 1.6)
  base.position.set(0.23, -0.26, -0.56)
  base.material.opacity = 0.42
  box(scene, 7.9, 6.6, 0.24, -0.41, ink)
  box(scene, 7.7, 6.4, 0.28, -0.14, '#fffdf7')
  decal(scene, 7.7, 6.4, 0.003, g => {
    for (const [i, time] of ['09:00', '09:30', '10:00', '10:30'].entries()) {
      g.fillStyle = '#56706d'
      g.font = font(62)
      g.fillText(time, 72, 240 + i * 308)
      g.fillStyle = '#c2cdc8'
      g.fillRect(304, 238 + i * 308, 1146, 4)
    }
  })
  for (const x of [-2.72, -2.25, 2.25, 2.72]) {
    const ring = new T.Mesh(new T.TorusGeometry(0.39, 0.084, 20, 72),
      new T.MeshStandardMaterial({ color: '#dfaf68', metalness: 0.57, roughness: 0.28 }))
    ring.rotation.y = Math.PI / 2
    ring.position.set(x, 3.04, -0.09)
    scene.add(ring)
  }
}

function tile(color, label, times) {
  const group = new T.Group()
  scene.add(group)
  box(group, 5.68, 1.36, 0.26, 0.13, color)
  decal(group, 5.68, 1.36, 0.262, g => {
    g.fillStyle = '#fffdf7'
    g.font = font(85)
    g.fillText(label, 78, 138)
  })
  const faces = times.map(time => decal(group, 5.68, 1.36, 0.262, g => {
    g.fillStyle = '#fffdf7'
    g.font = font(72, 500)
    g.fillText(time, 602, 138)
  }))
  return { group, faces, shade: shadow(5.6, 1.29, 0.006, 0.6) }
}

await document.fonts.ready
calendar()
const review = tile(ink, '评审会', ['10:00–10:30'])
review.group.position.set(0.54, -1.85, 0.01)
review.shade.position.set(0.6, -1.94, 0.006)
review.shade.material.opacity = 0.4
const talk = tile('#e86737', '讨论会', ['09:40–10:10', '09:00–09:30'])
const gap = decal(scene, 5.68, 1.36, 0.008, (g, w, h) => {
  g.strokeStyle = '#4d827b'
  g.lineWidth = 5
  g.setLineDash([14, 16])
  g.beginPath()
  g.roundRect(6, 6, w - 12, h - 12, 24)
  g.stroke()
})
gap.position.set(0.54, -0.31, 0.008)

function moveTalk(t) {
  const move = ease(t, 2.48, 4.84)
  const lift = ease(t, 2, 3.2) - ease(t, 4, 5.32)
  const x = 0.54 - 0.27 * lift
  const y = 1.23 - (1 - move) * 1.54 * 40 / 30  // 每行 30 分钟，提前 40 分钟
  talk.group.position.set(x, y, 0.01 + 0.27 * (1 - move) + 0.75 * lift)
  talk.group.rotation.set(-0.15 * lift, 0.06 * lift, 0.03 * lift)
  talk.shade.position.set(x + 0.06 + lift * 0.18, y - 0.09 - lift * 0.23, 0.007)
  talk.shade.material.opacity = 0.4 - lift * 0.25
  talk.faces[0].material.opacity = 1 - ease(t, 3.15, 3.55)
  talk.faces[1].material.opacity = ease(t, 3.55, 3.95)
}

function caption(t, start, end, title, message) {
  const enter = ease(t, start, start + 0.45)
  const leave = ease(t, end - 0.4, end)
  ctx.globalAlpha = enter - leave
  const y = 504 + 40 * (1 - enter - leave)
  ctx.fillStyle = ink
  ctx.font = font(104)
  ctx.fillText(title, 146, y)
  ctx.fillStyle = accent
  ctx.fillText(message, 146, y + 138)
  ctx.globalAlpha = 1
}

function drawFrame(t) {
  const drift = ease(t, -1, 8.5)
  gap.material.opacity = 0.78 * ease(t, 5.15, 5.93)
  camera.position.set(-4.5 + 3.2 * drift, -6 + 3.6 * drift, 14 + 1.65 * drift)
  camera.lookAt(0, 0, 0)
  moveTalk(t)
  renderer.render(scene, camera)
  const light = ctx.createLinearGradient(500, 0, 1650, 1080)
  light.addColorStop(0, '#f9f6ed')
  light.addColorStop(1, '#c0d3cf')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 1920, 1080)
  ctx.drawImage(renderer.domElement, 0, 0)
  ctx.fillStyle = accent
  ctx.fillRect(152, 318, 77, 10)
  caption(t, -0.45, 2.38, '两场会', '重叠 10 分钟')
  caption(t, 2.38, 5.24, '把讨论会', '提前到 09:00')
  caption(t, 5.24, 9, '评审会前', '留出 30 分钟')
}

window.drawFrame = drawFrame
drawFrame(0)
window.filmReady = true
if (!window.__seekRender) {
  const start = performance.now()
  requestAnimationFrame(function preview(now) {
    drawFrame((now - start) / 1000 % 8)
    requestAnimationFrame(preview)
  })
}

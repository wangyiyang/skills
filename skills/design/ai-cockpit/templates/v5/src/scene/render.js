// 把天空、地形、主题字、实体、光效和粒子画进离屏缓冲，再合成到屏幕。
import { alerts, brand } from '../data.js'
import { lerp } from '../math.js'
import { effects, stepEffects } from '../effects.js'
import { fitTitle } from '../layout.js'
import { reduced, state } from '../state.js'
import { pillars, shelfOf } from '../world.js'
import { flyTo, jumpTo, stepCamera, viewFrom } from '../camera.js'
import { bindTarget, createTargets } from './targets.js'
import { createShader, drawMesh, uploadMesh, useShader } from './gl.js'
import { sky } from './shaders/sky.js'
import { terrain } from './shaders/terrain.js'
import { letterEdges, letters } from './shaders/letters.js'
import { glow, particles as particleShader, solid } from './shaders/objects.js'
import { blur, composite, highlight } from './shaders/post.js'
import { buildLetters } from './mesh/letters.js'
import { buildOverview } from './overview.js'
import { buildIntake, buildShelves } from './shelves.js'
import { buildTerrain } from './terrain.js'
import { createParticles } from './particles.js'
import { MAX_ALERTS } from './shaders/terrain.js'

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])

export function createScene(canvas, overlay) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance' })
  if (!gl) return null

  const ground = buildTerrain()
  const programs = {
    sky: createShader(gl, sky), terrain: createShader(gl, terrain),
    letters: createShader(gl, letters), edges: createShader(gl, letterEdges),
    solid: createShader(gl, solid), glow: createShader(gl, glow), particles: createShader(gl, particleShader),
    highlight: createShader(gl, highlight), blur: createShader(gl, blur), composite: createShader(gl, composite)
  }
  const title = buildLetters(brand.topic)
  const pose = fitTitle(title.width, title.letters)
  const meshes = {
    quad: uploadMesh(gl, [[QUAD, 2]]),
    terrain: uploadMesh(gl, ground.attributes, { indices: ground.indices }),
    letters: uploadMesh(gl, title.body),
    edges: uploadMesh(gl, title.edges),
    overviewSolid: null, overviewGlow: null, shelfSolid: null, shelfGlow: null, intake: null
  }
  const targets = createTargets(gl)
  const dust = createParticles(gl)
  let overviewSpin = 0, lastSpin = 0, width = 1, height = 1, ratio = 1
  let view = { eye: [0, 14, 24], matrix: new Float32Array(16) }

  const alertPoints = new Float32Array(MAX_ALERTS * 3)
  alerts.forEach((skill, i) => {
    const pillar = pillars[skill.index]
    alertPoints.set([pillar.x, pillar.ground, pillar.z], i * 3)
  })

  function rebuildOverview(spin) {
    const built = buildOverview(spin)
    meshes.overviewSolid = uploadMesh(gl, built.solid, { mesh: meshes.overviewSolid, usage: gl.DYNAMIC_DRAW })
    meshes.overviewGlow = uploadMesh(gl, built.glow, { mesh: meshes.overviewGlow, usage: gl.DYNAMIC_DRAW })
  }
  function rebuildShelves() {
    const built = buildShelves()
    meshes.shelfSolid = uploadMesh(gl, built.solid, { mesh: meshes.shelfSolid, usage: gl.DYNAMIC_DRAW })
    meshes.shelfGlow = uploadMesh(gl, built.glow, { mesh: meshes.shelfGlow, usage: gl.DYNAMIC_DRAW })
  }
  rebuildOverview(0)
  rebuildShelves()

  function resize() {
    width = innerWidth
    height = innerHeight
    ratio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = overlay.width = Math.floor(width * ratio)
    canvas.height = overlay.height = Math.floor(height * ratio)
    targets.resize(canvas.width, canvas.height)
  }

  function focusPoint() {
    if (state.view === 'overview') {
      const pillar = pillars[state.skill]
      return pillar ? { pos: [pillar.x, pillar.ground, pillar.z], on: 1 } : { pos: [0, 0, 0], on: 0 }
    }
    const slot = state.unit != null ? shelfOf(state.unit) : null
    return slot ? { pos: [slot.x, slot.ground, slot.z], on: 1 } : { pos: [0, 0, 0], on: 0 }
  }

  function drawWorld(time) {
    const scan = effects.scan
    const focus = focusPoint()
    const common = { uVP: view.matrix, uEye: view.eye, uTime: time, uLight: effects.light }
    bindTarget(gl, targets.scene)
    gl.clearColor(0.015, 0.03, 0.06, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    useShader(gl, programs.sky, { uLight: effects.light })
    drawMesh(gl, meshes.quad)

    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.enable(gl.CULL_FACE)
    gl.cullFace(gl.BACK)
    useShader(gl, programs.terrain, common, {
      uScanOrigin: scan?.origin ?? [0, 0, 0],
      uScanColor: scan?.color ?? [0.43, 0.77, 0.89],
      uScanRadius: scan?.radius ?? 0,
      uScanStrength: scan?.strength ?? 0,
      uAlerts: alertPoints, uAlertCount: alerts.length,
      uFocus: focus.pos, uFocused: focus.on
    })
    drawMesh(gl, meshes.terrain)

    const yaw = reduced ? 0 : Math.sin(time * 0.35) * 0.08
    const titlePose = {
      uVP: view.matrix, uTime: time, uTitleHeight: pose.height, uTitleScale: pose.scale,
      uTitleYaw: yaw, uReveal: effects.reveal, uStagger: pose.stagger
    }
    gl.disable(gl.CULL_FACE)
    useShader(gl, programs.letters, titlePose, { uEye: view.eye, uLight: effects.light, uPulse: effects.pulse })
    drawMesh(gl, meshes.letters)

    const intake = effects.intake
    useShader(gl, programs.solid, common, {
      uRise: effects.rise, uFocusUnit: state.unit ?? 0,
      uIntakeUnit: intake?.shelf.unit.id ?? 0,
      uIntakeGlow: intake ? Math.sin(intake.t * Math.PI) : 0
    })
    drawMesh(gl, meshes.overviewSolid)
    drawMesh(gl, meshes.shelfSolid)

    gl.enable(gl.BLEND)
    gl.depthMask(false)
    const additive = effects.light < 0.55
    gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
    useShader(gl, programs.edges, titlePose, { uLight: effects.light })
    drawMesh(gl, meshes.edges, gl.LINES)
    useShader(gl, programs.glow, common, { uRise: effects.rise })
    drawMesh(gl, meshes.overviewGlow)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    drawMesh(gl, meshes.shelfGlow)
    if (intake) {
      meshes.intake = uploadMesh(gl, buildIntake(intake.shelf, intake.t), { mesh: meshes.intake, usage: gl.DYNAMIC_DRAW })
      gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
      drawMesh(gl, meshes.intake)
    }
    gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
    useShader(gl, programs.particles, { uVP: view.matrix, uPixelRatio: ratio, uLight: effects.light })
    drawMesh(gl, dust.mesh, gl.POINTS)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
  }

  function drawPost() {
    gl.bindVertexArray(meshes.quad.vao)
    bindTarget(gl, targets.glow)
    useShader(gl, programs.highlight, { uImage: targets.scene.texture, uThreshold: lerp(0.76, 0.93, effects.light) })
    drawMesh(gl, meshes.quad)
    for (let i = 0; i < 2; i++) {
      bindTarget(gl, targets.spare)
      useShader(gl, programs.blur, { uImage: targets.glow.texture, uStep: [1.15 / targets.glow.width, 0] })
      drawMesh(gl, meshes.quad)
      bindTarget(gl, targets.glow)
      useShader(gl, programs.blur, { uImage: targets.spare.texture, uStep: [0, 1.15 / targets.glow.height] })
      drawMesh(gl, meshes.quad)
    }
    bindTarget(gl, null)
    useShader(gl, programs.composite, {
      uScene: targets.scene.texture, uGlow: targets.glow.texture,
      uGlowStrength: lerp(0.32, 0.08, effects.light), uLight: effects.light
    })
    drawMesh(gl, meshes.quad)
  }

  let last = 0
  function frame(nowMs) {
    const time = nowMs * 0.001
    const dt = Math.min(0.05, Math.max(0.001, time - (last || time - 0.016)))
    last = time
    stepEffects(dt)
    stepCamera(dt, state.tour && state.view === 'overview')
    view = viewFrom(canvas.width / Math.max(1, canvas.height))
    if (!reduced && time - lastSpin > 0.05 && state.view === 'overview') {
      lastSpin = time
      overviewSpin = time * 1.1
      rebuildOverview(overviewSpin)
    }
    dust.step(dt, time)
    drawWorld(time)
    drawPost()
    overlayDraw?.(time, view)
    requestAnimationFrame(frame)
  }

  let overlayDraw = null
  resize()
  jumpTo({ target: [0, 1.55, -1.1], yaw: 0, pitch: 0.57, dist: 27.2 })
  addEventListener('resize', resize)
  return {
    gl, title, pose, width: () => width, height: () => height, view: () => view,
    rebuildOverview: () => rebuildOverview(overviewSpin),
    rebuildShelves,
    start(draw) { overlayDraw = draw; requestAnimationFrame(frame) },
    jumpTo, flyTo
  }
}

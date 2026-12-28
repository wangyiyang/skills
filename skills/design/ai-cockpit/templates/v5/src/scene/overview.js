// 总览网格：主题字底座、技能线路、技能柱，以及通往书架的主干线。
import { groundHeight } from '../ground.js'
import { inScope, state } from '../state.js'
import { pillars, routeAt, routes, trunkAt } from '../world.js'
import { CYAN, GOLD, PILLAR, PILLAR_BASE, PILLAR_CAP, PLINTH, PLINTH_TOP } from '../palette.js'
import { createGlow } from './mesh/glow.js'
import { createSolid } from './mesh/solid.js'

const dim = (color, amount) => [color[0] * amount, color[1] * amount, color[2] * amount, color[3] * amount]
const fade = (color, amount) => [color[0], color[1], color[2], color[3] * amount]

function addPlinth(solid, glow) {
  const y = groundHeight(0, 0)
  solid.frustum(0, 0, y - 0.85, y + 0.16, 4.48, 4.24, 40, PLINTH)
  solid.frustum(0, 0, y + 0.16, y + 0.30, 3.38, 3.18, 40, PLINTH_TOP)
  glow.ring(0, y + 0.315, 0, 3.36, 3.45, 56, [0.85, 0.71, 0.42, 0.72])
  glow.ring(0, y + 0.18, 0, 4.20, 4.28, 56, [0.43, 0.77, 0.89, 0.52])
  glow.ring(0, y + 0.31, 0, 2.22, 2.28, 44, [0.43, 0.77, 0.89, 0.42])
  glow.beam(0, 0, y + 0.28, y + 2.9, 2.0, 0.42, 32, [0.43, 0.77, 0.89, 0.09])
}

function addRoutes(glow) {
  routes.forEach((route, group) => {
    const active = state.scope === 'all' || state.scope === group
    const points = Array.from({ length: 29 }, (_, step) => {
      const t = route.last * step / 28
      const { x, y, z } = routeAt(group, t)
      return [x, y + 0.13, z]
    })
    const color = active ? (group % 2 ? [...CYAN, 0.52] : [...GOLD, 0.56]) : [0.22, 0.30, 0.40, 0.16]
    glow.flow(points, active ? 0.13 : 0.07, color)
    glow.flow(points.map(([x, y, z]) => [x, y + 0.03, z]), active ? 0.04 : 0.025, [0.96, 0.94, 0.88, active ? 0.48 : 0.10])
  })
  const trunk = Array.from({ length: 37 }, (_, step) => {
    const [x, y, z] = trunkAt(step / 36)
    return [x, y + 0.20, z]
  })
  glow.flow(trunk, 0.22, [0.85, 0.71, 0.42, 0.52])
  glow.flow(trunk.map(([x, y, z]) => [x, y + 0.04, z]), 0.065, [0.43, 0.77, 0.89, 0.58])
}

function addPillar(solid, glow, pillar, spin) {
  const skill = pillar.skill
  const match = inScope(skill, state.scope) && (state.status === 'all' || inScope(skill, state.status))
  const selected = state.skill === pillar.index
  const amount = match ? 1 : 0.22
  const look = PILLAR[skill.status]
  const beam = fade(look.beam, amount)
  const collar = fade(look.collar, amount)
  solid.frustum(pillar.x, pillar.z, pillar.ground - 0.14, pillar.ground + 0.22, 0.40, 0.30, 16, PILLAR_BASE)
  solid.frustum(pillar.x, pillar.z, pillar.ground + 0.22, pillar.ground + 0.30, 0.26, 0.22, 16,
    [collar[0] * 0.75, collar[1] * 0.75, collar[2] * 0.75, 0.32 * amount])
  const height = pillar.height * (selected ? 1.15 : 1)
  glow.beam(pillar.x, pillar.z, pillar.ground + 0.28, pillar.ground + height, look.bottom, look.top, 16, beam)
  const capY = pillar.ground + height
  const cap = look.cap * (selected ? 1.22 : 1)
  solid.frustum(pillar.x, pillar.z, capY - 0.04, capY + 0.06, cap * 1.15, cap * 0.88, 16, PILLAR_CAP)
  solid.octahedron([pillar.x, capY + 0.24, pillar.z], cap * 0.82, cap * 1.08, dim(look.crown, amount),
    spin * (0.55 + skill.qps * 0.08) + pillar.index)
  if (skill.status !== 'ok' || selected) {
    const ring = fade(skill.status === 'warn' ? [0.90, 0.28, 0.34, 0.74] : [0.85, 0.71, 0.42, 0.66], amount)
    glow.ring(pillar.x, pillar.ground + 0.28, pillar.z, 0.45, 0.56, 28, ring)
    glow.ring(pillar.x, pillar.ground + height * 0.55, pillar.z, 0.26, 0.34, 24, ring)
    if (skill.status === 'warn') glow.beam(pillar.x, pillar.z, capY + 0.32, capY + 4.8, 0.055, 0.015, 12, [0.90, 0.28, 0.34, 0.54])
  }
}

export function buildOverview(spin) {
  const solid = createSolid(), glow = createGlow()
  addPlinth(solid, glow)
  addRoutes(glow)
  for (const pillar of pillars) addPillar(solid, glow, pillar, spin)
  return { solid: solid.build(), glow: glow.build() }
}

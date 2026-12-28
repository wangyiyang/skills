// 单位书架：金属骨架、层板、书脊和玻璃罩。容量越大书架越高、书越多。
import { largest, totals } from '../data.js'
import { inCategory, state } from '../state.js'
import { shelves } from '../world.js'
import { BOOK, SHELF } from '../palette.js'
import { clamp } from '../math.js'
import { createGlow } from './mesh/glow.js'
import { createSolid } from './mesh/solid.js'

const tint = (color, dim) => [color[0] * dim, color[1] * dim, color[2] * dim, color[3] * dim]
const fade = (color, dim) => [color[0], color[1], color[2], color[3] * dim]

function booksOn(solid, slot, story, floorY, dim, topTier) {
  const { unit, x, z, ground, height, stories, footprint } = slot
  const width = footprint * 1.48, depth = footprint * 1.06
  const fill = clamp(unit.gb / Math.max(largest.gb, 0.01), 0.08, 0.98)
  const maxBooks = Math.max(4, Math.floor((width - 0.24) / 0.14))
  const rowFill = story === stories - 1 ? fill * 0.85 : Math.min(1, fill * 1.12)
  const count = Math.max(unit.gb < totals.maxGb * 0.06 ? 2 : 3, Math.round(maxBooks * rowFill))
  const usable = width - 0.26, step = usable / maxBooks
  const storyH = height / stories
  for (let i = 0; i < count; i++) {
    const seed = Math.sin(unit.id * 31.7 + story * 17.3 + i * 11.1) * 43758.5453
    const rnd = seed - Math.floor(seed)
    const thick = step * (0.64 + rnd * 0.24)
    const tall = Math.max(0.18, storyH * (0.58 + rnd * 0.28))
    const color = rnd > 0.68 || (topTier && i % 4 === 0) ? BOOK.gold : rnd > 0.28 ? BOOK.blue : BOOK.dark
    solid.box([x - usable * 0.5 + (i + 0.5) * step, floorY + 0.05 + tall * 0.5, z + (rnd - 0.5) * 0.07],
      [thick, tall, depth * (0.54 + rnd * 0.22)], tint(color, dim), { id: unit.id, ground })
  }
}

function addShelf(solid, glow, slot) {
  const { unit, x, z, ground, height, stories, footprint } = slot
  const match = inCategory(unit)
  const selected = state.unit === unit.id
  const dim = match ? 1 : 0.22
  const width = footprint * 1.48, depth = footprint * 1.06
  const owner = { id: unit.id, ground }
  const topTier = unit.gb >= largest.gb * 0.525 || selected
  solid.box([x, ground + 0.06, z], [width + 0.34, 0.24, depth + 0.34], SHELF.base, owner)
  const ring = selected ? [0.92, 0.78, 0.46, 0.85] : fade(topTier ? [0.85, 0.71, 0.42, 0.56] : [0.43, 0.77, 0.89, 0.40], dim)
  glow.ring(x, ground + 0.20, z, Math.max(width, depth) * 0.62, Math.max(width, depth) * 0.68, 32, ring)
  const frame = selected ? SHELF.frameSelected : tint(SHELF.frame, dim)
  for (const [px, pz] of [[x - width / 2, z - depth / 2], [x + width / 2, z - depth / 2], [x - width / 2, z + depth / 2], [x + width / 2, z + depth / 2]]) {
    solid.box([px, ground + 0.18 + height / 2, pz], [0.085, height, 0.085], frame, owner)
  }
  const roof = ground + 0.18 + height + 0.04
  const rim = tint(topTier ? SHELF.rimTop : SHELF.rim, dim)
  solid.box([x, roof, z - depth / 2], [width + 0.10, 0.07, 0.075], rim, owner)
  solid.box([x, roof, z + depth / 2], [width + 0.10, 0.07, 0.075], rim, owner)
  solid.box([x - width / 2, roof, z], [0.075, 0.07, depth + 0.04], rim, owner)
  solid.box([x + width / 2, roof, z], [0.075, 0.07, depth + 0.04], rim, owner)
  const storyH = height / stories
  for (let story = 0; story < stories; story++) {
    const floorY = ground + 0.18 + story * storyH
    solid.box([x, floorY + 0.025, z], [width - 0.04, 0.045, depth - 0.04], tint(SHELF.board, dim), owner)
    booksOn(solid, slot, story, floorY, dim, topTier)
  }
  if (unit.gb >= largest.gb * 0.622) solid.octahedron([x, ground + 0.18 + height + 0.48, z], 0.21, 0.34, tint(SHELF.crown, dim), unit.id)
  const glass = selected ? SHELF.glassSelected : fade(topTier ? SHELF.glassTop : SHELF.glass, dim)
  glow.glass(x, z, ground + 0.18, height, width + 0.02, depth + 0.02, glass, ground)
}

export function buildShelves() {
  const solid = createSolid(), glow = createGlow()
  for (const slot of shelves) addShelf(solid, glow, slot)
  return { solid: solid.build(), glow: glow.build() }
}

export function buildIntake(slot, progress) {
  const glow = createGlow()
  const fadeOut = Math.sin(clamp(progress, 0, 1) * Math.PI)
  const outer = 0.75 + (0.20 - 0.75) * progress
  const core = 0.22 + (0.07 - 0.22) * progress
  glow.beam(slot.x, slot.z, slot.ground, slot.ground + 24, outer, outer * 0.65, 20, [0.88, 0.74, 0.44, 0.44 * fadeOut])
  glow.beam(slot.x, slot.z, slot.ground, slot.ground + 24, core, core * 0.5, 16, [0.98, 0.94, 0.82, 0.82 * fadeOut])
  const ring = 0.8 + progress * 5.2
  glow.ring(slot.x, slot.ground + 0.32, slot.z, ring, ring + 0.36, 36, [0.88, 0.74, 0.44, 0.78 * fadeOut])
  return glow.build()
}

// 空气中的微尘、沿线路流动的光点和入库时的螺旋光点。随机数的次数和顺序与原型一致。
import { LIBRARY_X, groundHeight } from '../ground.js'
import { effects } from '../effects.js'
import { reduced } from '../state.js'
import { routes, routeAt, trunkAt } from '../world.js'
import { uploadMesh } from './gl.js'

const DUST = 2200, FLOW = 380, BURST = 160
export const PARTICLE_COUNT = DUST + FLOW + BURST

export function createParticles(gl) {
  const position = new Float32Array(PARTICLE_COUNT * 3)
  const color = new Float32Array(PARTICLE_COUNT * 4)
  const size = new Float32Array(PARTICLE_COUNT)
  const dust = new Float32Array(DUST * 4)
  const flow = new Float32Array(FLOW * 4)
  const burst = new Float32Array(BURST * 4)
  const groups = Math.max(1, routes.length)

  for (let i = 0; i < DUST; i++) {
    const east = i >= DUST * 0.70
    const angle = Math.random() * Math.PI * 2
    const radius = east ? 2 + Math.random() * 14.5 : 1.2 + Math.random() ** 0.72 * 18
    dust[i * 4] = (east ? LIBRARY_X : 0) + Math.cos(angle) * radius
    dust[i * 4 + 1] = Math.sin(angle) * radius * (east ? 0.85 : 1)
    dust[i * 4 + 2] = Math.random() * 9.5
    dust[i * 4 + 3] = 0.18 + Math.random() * 0.40
    const gold = Math.random() < 0.62
    color.set(gold ? [0.88, 0.75, 0.48] : [0.48, 0.78, 0.90], i * 4)
    color[i * 4 + 3] = 0.22 + Math.random() * 0.30
    size[i] = gold ? 0.34 + Math.random() * 0.42 : 0.24 + Math.random() * 0.32
  }
  for (let i = 0; i < FLOW; i++) {
    const index = DUST + i
    const lane = i < 324 ? i % groups : groups
    const staff = i < 48 || (lane === groups && i % 4 === 0) ? 1 : 0
    flow.set([lane, Math.random(), (staff ? 0.14 : 0.22) + Math.random() * 0.14, staff], i * 4)
    color.set(staff ? [0.92, 0.78, 0.48, 0.82] : [0.48, 0.80, 0.92, 0.62], index * 4)
    size[index] = staff ? 0.92 : 0.52
  }
  for (let i = 0; i < BURST; i++) {
    const index = DUST + FLOW + i
    burst.set([Math.random() * Math.PI * 2, 0.5 + Math.random() * 2.1, Math.random(), 0.7 + Math.random() * 0.9], i * 4)
    color.set([0.92, 0.78, 0.46, 0], index * 4)
    size[index] = 0.82
  }

  const mesh = uploadMesh(gl, [[position, 3], [color, 4], [size, 1]], { usage: gl.DYNAMIC_DRAW })
  return {
    mesh,
    step(dt, time) {
      const motion = reduced ? 0 : 1
      for (let i = 0; i < DUST; i++) {
        const phase = (dust[i * 4 + 2] + dt * dust[i * 4 + 3] * motion) % 9.5
        dust[i * 4 + 2] = phase
        position[i * 3] = dust[i * 4] + Math.sin(time * 0.45 + i * 0.37) * 0.28
        position[i * 3 + 1] = 0.6 + phase * 1.15
        position[i * 3 + 2] = dust[i * 4 + 1] + Math.cos(time * 0.38 + i * 0.29) * 0.28
      }
      const boost = 1 + effects.pulse * 1.6
      for (let i = 0; i < FLOW; i++) {
        const index = DUST + i
        const t = (flow[i * 4 + 1] + dt * flow[i * 4 + 2] * boost * motion) % 1
        flow[i * 4 + 1] = t
        const lane = flow[i * 4]
        if (lane < groups) {
          const point = routeAt(lane, t * routes[lane].last)
          position.set([point.x, point.y + 0.32, point.z], index * 3)
        } else {
          const [x, y, z] = trunkAt(t)
          position.set([x, y + 0.38, z], index * 3)
        }
      }
      const intake = effects.intake
      for (let i = 0; i < BURST; i++) {
        const index = DUST + FLOW + i
        if (!intake) {
          position[index * 3 + 1] = -99
          color[index * 4 + 3] = 0
          continue
        }
        const angle = burst[i * 4] + time * 2.8 * burst[i * 4 + 3]
        const radius = burst[i * 4 + 1] * (0.4 + 0.6 * (1 - intake.t))
        const rise = (burst[i * 4 + 2] + intake.t * 1.8) % 1
        position[index * 3] = intake.shelf.x + Math.cos(angle) * radius
        position[index * 3 + 1] = intake.shelf.ground + 0.3 + rise * (intake.shelf.height + 5.5)
        position[index * 3 + 2] = intake.shelf.z + Math.sin(angle) * radius
        color[index * 4 + 3] = Math.sin(intake.t * Math.PI) * 0.92
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[0])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, position)
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[1])
      gl.bufferSubData(gl.ARRAY_BUFFER, (DUST + FLOW) * 16, color.subarray((DUST + FLOW) * 4))
    }
  }
}

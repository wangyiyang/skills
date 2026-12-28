// 不透明实体的几何：盒子、圆台、八面体。产出可直接交给 uploadMesh 的顶点数组。
import { cross, normalize, subtract } from '../../math.js'

const TURN = Math.PI * 2
const NO_UNIT = { id: 0, ground: 0 }

export function createSolid() {
  const positions = [], normals = [], colors = [], parts = []

  // owner 是所属书架 { id, ground }，着色器据此让书架升起、高亮
  function face(points, normal, color, owner) {
    for (const point of points) {
      positions.push(...point)
      normals.push(...normal)
      colors.push(...color)
      parts.push(owner.id, owner.id ? Math.max(0, point[1] - owner.ground) : 0)
    }
  }
  const quad = ([a, b, c, d], ...rest) => face([a, b, c, a, c, d], ...rest)

  return {
    box([x, y, z], [width, height, depth], color, owner = NO_UNIT) {
      const x0 = x - width / 2, x1 = x + width / 2, y0 = y - height / 2, y1 = y + height / 2, z0 = z - depth / 2, z1 = z + depth / 2
      quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], color, owner)
      quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], color, owner)
      quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], color, owner)
      quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], color, owner)
      quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], color, owner)
      quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], color, owner)
    },
    // 圆台：从 bottom 高度、半径 r0 收到 top 高度、半径 r1，带顶面
    frustum(x, z, bottom, top, r0, r1, sides, color) {
      const rim = (i, y, radius) => {
        const angle = i / sides * TURN
        return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius]
      }
      for (let i = 0; i < sides; i++) {
        const a = i / sides * TURN, b = (i + 1) / sides * TURN
        const outward = normalize([Math.cos(a) + Math.cos(b), 0.2, Math.sin(a) + Math.sin(b)])
        quad([rim(i, bottom, r0), rim(i + 1, bottom, r0), rim(i + 1, top, r1), rim(i, top, r1)], outward, color, NO_UNIT)
        face([[x, top, z], rim(i + 1, top, r1), rim(i, top, r1)], [0, 1, 0], color, NO_UNIT)
      }
    },
    octahedron([x, y, z], radius, height, color, angle, owner = NO_UNIT) {
      const top = [x, y + height, z], bottom = [x, y - height, z]
      const corner = i => [x + Math.cos(angle + i * TURN / 4) * radius, y, z + Math.sin(angle + i * TURN / 4) * radius]
      for (let i = 0; i < 4; i++) {
        const a = corner(i), b = corner(i + 1)
        face([top, b, a], normalize(cross(subtract(b, top), subtract(a, top))), color, owner)
        face([bottom, a, b], normalize(cross(subtract(a, bottom), subtract(b, bottom))), color, owner)
      }
    },
    build: () => [[new Float32Array(positions), 3], [new Float32Array(normals), 3], [new Float32Array(colors), 4], [new Float32Array(parts), 2]]
  }
}

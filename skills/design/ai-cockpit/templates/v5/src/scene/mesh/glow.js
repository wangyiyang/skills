// 半透明光效的几何：光柱、线路、书架玻璃、地面光环。
const BEAM = 0, FLOW = 1, GLASS = 2, RING = 3 // 与 shaders/objects.js 里 glow 的种类一致
const TURN = Math.PI * 2
const UP = [0, 1, 0]

export function createGlow() {
  const positions = [], normals = [], colors = [], kinds = []

  // 四个角依次给出位置、朝向和沿长度的位置
  function quad(points, facing, along, color, kind) {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...points[i])
      normals.push(...facing[i])
      colors.push(...color)
      kinds.push(along[i], kind)
    }
  }

  return {
    beam(x, z, bottom, top, r0, r1, sides, color) {
      for (let i = 0; i < sides; i++) {
        const a = i / sides * TURN, b = (i + 1) / sides * TURN
        const na = [Math.cos(a), 0, Math.sin(a)], nb = [Math.cos(b), 0, Math.sin(b)]
        const at = ([nx, , nz], y, radius) => [x + nx * radius, y, z + nz * radius]
        quad([at(na, bottom, r0), at(nb, bottom, r0), at(nb, top, r1), at(na, top, r1)], [na, nb, nb, na], [0, 0, 1, 1], color, BEAM)
      }
    },
    ring(x, y, z, inner, outer, sides, color) {
      const at = (i, radius) => [x + Math.cos(i / sides * TURN) * radius, y, z + Math.sin(i / sides * TURN) * radius]
      for (let i = 0; i < sides; i++) {
        const from = i / sides, to = (i + 1) / sides
        quad([at(i, inner), at(i, outer), at(i + 1, outer), at(i + 1, inner)], [UP, UP, UP, UP], [from, from, to, to], color, RING)
      }
    },
    // 贴着地面走的线路
    flow(points, halfWidth, color) {
      const last = points.length - 1
      for (let i = 0; i < last; i++) {
        const [ax, ay, az] = points[i], [bx, by, bz] = points[i + 1]
        const length = Math.hypot(bx - ax, bz - az) || 1
        const dx = (az - bz) / length * halfWidth, dz = (bx - ax) / length * halfWidth
        quad([[ax - dx, ay, az - dz], [ax + dx, ay, az + dz], [bx + dx, by, bz + dz], [bx - dx, by, bz - dz]],
          [UP, UP, UP, UP], [i / last, i / last, (i + 1) / last, (i + 1) / last], color, FLOW)
      }
    },
    glass(x, z, bottom, height, width, depth, color, ground) {
      const x0 = x - width / 2, x1 = x + width / 2, z0 = z - depth / 2, z1 = z + depth / 2, top = bottom + height
      const low = Math.max(0, bottom - ground), high = Math.max(0, top - ground)
      const wall = (ax, az, bx, bz, normal) => quad([[ax, bottom, az], [bx, bottom, bz], [bx, top, bz], [ax, top, az]],
        [normal, normal, normal, normal], [low, low, high, high], color, GLASS)
      wall(x0, z1, x1, z1, [0, 0, 1])
      wall(x1, z0, x0, z0, [0, 0, -1])
      wall(x1, z1, x1, z0, [1, 0, 0])
      wall(x0, z0, x0, z1, [-1, 0, 0])
      quad([[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], [UP, UP, UP, UP], [high, high, high, high], color, GLASS)
    },
    build: () => [[new Float32Array(positions), 3], [new Float32Array(normals), 3], [new Float32Array(colors), 4], [new Float32Array(kinds), 2]]
  }
}

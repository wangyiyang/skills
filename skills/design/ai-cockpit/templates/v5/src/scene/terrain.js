// 地形网格：136×76 顶点铺满西侧主题字台地和东侧书架梯田。
import { groundHeight, groundNormal } from '../ground.js'
import { lerp } from '../math.js'

export function buildTerrain() {
  const nx = 136, nz = 76
  const positions = new Float32Array(nx * nz * 3)
  const normals = new Float32Array(nx * nz * 3)
  let ptr = 0
  for (let iz = 0; iz < nz; iz++) {
    const z = lerp(-24, 24, iz / (nz - 1))
    for (let ix = 0; ix < nx; ix++) {
      const x = lerp(-24, 62, ix / (nx - 1))
      const normal = groundNormal(x, z)
      positions[ptr] = x
      positions[ptr + 1] = groundHeight(x, z)
      positions[ptr + 2] = z
      normals[ptr] = normal[0]
      normals[ptr + 1] = normal[1]
      normals[ptr + 2] = normal[2]
      ptr += 3
    }
  }
  const indices = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let ip = 0
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix, b = a + 1, c = a + nx, d = c + 1
      indices[ip++] = a; indices[ip++] = c; indices[ip++] = b
      indices[ip++] = b; indices[ip++] = c; indices[ip++] = d
    }
  }
  return { attributes: [[positions, 3], [normals, 3]], indices }
}

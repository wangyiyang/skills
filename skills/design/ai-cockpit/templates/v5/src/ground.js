// 地面高度场。西侧是主题字所在的圆台，东侧是书架所在的梯田，中间一道浅谷相连。
import { lerp, normalize, smoothstep } from './math.js'

export const LIBRARY_X = 38

export function groundHeight(x, z) {
  const r = Math.hypot(x, z)
  const summit = 2.35 * Math.exp(-(r * r) / 38)
  const plateau = smoothstep(6.2, 4.3, r)

  const dx = (x - LIBRARY_X) / 13, dz = z / 11
  const libraryMask = Math.exp(-Math.pow(dx * dx + dz * dz, 1.8))
  // 后排高、前排低，前排书架不会挡住后排
  const terrace = 1.12 - z * 0.072 + Math.sin(z * 1.38) * 0.04

  const hills = Math.sin(x * 0.16 + 0.5) * Math.cos(z * 0.19 - 0.3) * 1.15
    + Math.sin(x * 0.31 - z * 0.27) * 0.58
    + Math.cos(x * 0.09 + z * 0.13) * 0.85
    + Math.sin(x * 0.55 + z * 0.48) * 0.18
  const northWall = smoothstep(-5, -21, z) * (4.1 + 1.6 * Math.sin(x * 0.21 + 0.7))
  const westRim = smoothstep(-13, -24, x) * 3.1
  const eastRim = smoothstep(49, 62, x) * 3.5
  // 南侧压低，镜头从这边看过去不被山挡住
  const southOpen = 1 - 0.65 * smoothstep(7, 21, z)
  const valley = -1.15 * Math.exp(-((x - 19) * (x - 19)) / 24 - (z * z) / 48)

  let height = 0.55 + (hills * 0.88 + 0.45) * southOpen + northWall + westRim + eastRim + valley
  height = lerp(height, 2.28, plateau * 0.92) + summit * (1 - plateau) * 0.42
  return lerp(height, Math.max(0.35, terrace), libraryMask * 0.88)
}

export function groundNormal(x, z) {
  const e = 0.22
  return normalize([groundHeight(x - e, z) - groundHeight(x + e, z), 2 * e, groundHeight(x, z - e) - groundHeight(x, z + e)])
}

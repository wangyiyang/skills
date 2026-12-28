// 不依赖页面的数学工具，测试可以直接引用

export const TAU = Math.PI * 2

export const clamp = (value, low, high) => value < low ? low : value > high ? high : value
export const lerp = (from, to, amount) => from + (to - from) * amount
export const easeOutCubic = t => 1 - (1 - t) ** 3
export const easeOutExpo = t => t >= 1 ? 1 : 1 - 2 ** (-10 * t)

// 固定种子的随机数：每次打开，星点和光纤的分布都一样
export function seededRandom(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

// 依次绕 x、z、y 轴转动
export function rotate(x, y, z, aroundX, aroundY, aroundZ) {
  const cosX = Math.cos(aroundX), sinX = Math.sin(aroundX)
  const y1 = y * cosX - z * sinX
  const z1 = y * sinX + z * cosX
  const cosZ = Math.cos(aroundZ), sinZ = Math.sin(aroundZ)
  const x2 = x * cosZ - y1 * sinZ
  const y2 = x * sinZ + y1 * cosZ
  const cosY = Math.cos(aroundY), sinY = Math.sin(aroundY)
  return { x: x2 * cosY - z1 * sinY, y: y2, z: x2 * sinY + z1 * cosY }
}

// 透视投影。z 越大越远，scale 是该点的近大远小倍数
export function project(x, y, z, camera) {
  const cosY = Math.cos(camera.ry), sinY = Math.sin(camera.ry)
  const x1 = x * cosY - z * sinY
  const z1 = x * sinY + z * cosY
  const cosX = Math.cos(camera.rx), sinX = Math.sin(camera.rx)
  const y2 = y * cosX - z1 * sinX
  const z2 = y * sinX + z1 * cosX
  const scale = camera.fov / Math.max(140, camera.fov + z2)
  return { x: camera.cx + x1 * scale, y: camera.cy + y2 * scale, z: z2, scale }
}

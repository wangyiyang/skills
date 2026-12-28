// 数值插值与 4×4 矩阵。矩阵按列存放，可直接交给 WebGL。

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export const lerp = (from, to, t) => from + (to - from) * t
export const smoothstep = (from, to, value) => {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

export const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function normalize([x, y, z]) {
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}

export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), depth = 1 / (near - far)
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * depth, -1,
    0, 0, 2 * far * near * depth, 0
  ])
}

export function lookAt(eye, target) {
  const z = normalize(subtract(eye, target))
  const x = normalize(cross([0, 1, 0], z))
  const y = cross(z, x)
  const shift = axis => -(axis[0] * eye[0] + axis[1] * eye[1] + axis[2] * eye[2])
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    shift(x), shift(y), shift(z), 1
  ])
}

export function multiply(a, b) {
  const out = new Float32Array(16)
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) out[column * 4 + row] += a[k * 4 + row] * b[column * 4 + k]
    }
  }
  return out
}

// 世界坐标换算成屏幕像素；在镜头背后或视野外时 visible 为 false
export function project(matrix, [x, y, z], width, height) {
  const at = row => matrix[row] * x + matrix[row + 4] * y + matrix[row + 8] * z + matrix[row + 12]
  const w = at(3)
  if (w <= 0.1) return { x: -9999, y: -9999, visible: false }
  return { x: (at(0) / w * 0.5 + 0.5) * width, y: (0.5 - at(1) / w * 0.5) * height, visible: Math.abs(at(2) / w) <= 1 }
}

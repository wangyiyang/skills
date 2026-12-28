import { clamp } from '../math.js'

export function createProjector(cam, size) {
  return (wx, wy, wz) => {
    const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw)
    const x1 = wx * cosY - (wz - 0.15) * sinY * 0.45
    const z1 = wz + wx * sinY * 0.22
    const y1 = wy + (wz - 0.15) * Math.sin(cam.pitch) * 0.35
    const persp = 1 / (1 + Math.max(-0.35, z1) * 1.15)
    return {
      x: size.w * 0.5 + cam.yaw * size.w * 0.12 + x1 * (size.w * 0.455) * persp,
      y: size.h * 0.49 + cam.pitch * size.h * 0.09 + y1 * (size.h * 0.435) * persp,
      s: persp
    }
  }
}

export function shelfPlan(count) {
  const tiers = count <= 4 ? 1 : count <= 10 ? 2 : count <= 15 ? 3 : 4
  const per = Math.ceil(count / tiers)
  const ys = tiers === 1 ? [0.10] : tiers === 2 ? [-0.12, 0.48] : tiers === 3 ? [-0.36, 0.12, 0.60] : [-0.46, -0.06, 0.34, 0.74]
  const zs = tiers === 1 ? [0.02] : tiers === 2 ? [0.08, 0.02] : tiers === 3 ? [0.12, 0.06, 0.02] : [0.14, 0.08, 0.03, 0.0]
  return { tiers, per, ys, zs, scale: count <= 4 ? 1.38 : count <= 8 ? 1.12 : count <= 12 ? 1.04 : 1 }
}

export const clampCam = cam => {
  cam.targetYaw = clamp(cam.targetYaw, -0.34, 0.34)
  cam.targetPitch = clamp(cam.targetPitch, -0.22, 0.22)
}

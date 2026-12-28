import { lerp } from './math.js'

// 系统开启「减少动态效果」时为 true：镜头和数字直接到位，装饰动画停住
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches

export const glide = (from, to, amount) => still ? to : lerp(from, to, Math.min(1, amount))

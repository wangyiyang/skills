// 三维画面的配色，数值为 0–1 的红绿蓝。实体的第四位是自发光强度，光效的第四位是不透明度。
export const GOLD = [0.85, 0.71, 0.42]
export const CYAN = [0.43, 0.77, 0.89]
export const RED = [0.90, 0.28, 0.34]
export const AMBER = [0.98, 0.74, 0.26]
export const AQUA = [0.13, 0.88, 1.0]

export const STATUS_COLOR = { ok: CYAN, busy: GOLD, warn: RED }

// 技能柱：beam 光柱、collar 腰环、crown 柱冠；bottom、top 是光柱上下半径，cap 是柱冠大小
export const PILLAR = {
  ok: { beam: [...CYAN, 0.44], collar: [...CYAN, 0.46], crown: [0.52, 0.80, 0.90, 0.62], bottom: 0.095, top: 0.048, cap: 0.14 },
  busy: { beam: [...GOLD, 0.62], collar: [...GOLD, 0.66], crown: [0.88, 0.74, 0.45, 0.76], bottom: 0.135, top: 0.048, cap: 0.19 },
  warn: { beam: [...RED, 0.72], collar: [...RED, 0.78], crown: [0.92, 0.30, 0.36, 0.82], bottom: 0.17, top: 0.09, cap: 0.23 }
}
export const PILLAR_BASE = [0.16, 0.20, 0.27, 0.12]
export const PILLAR_CAP = [0.18, 0.22, 0.29, 0.16]

// 主题字底座
export const PLINTH = [0.11, 0.14, 0.19, 0.08]
export const PLINTH_TOP = [0.16, 0.20, 0.27, 0.10]

// 书架与书
export const SHELF = {
  base: [0.12, 0.15, 0.20, 0.08],
  frame: [0.16, 0.20, 0.27, 0.14],
  frameSelected: [0.34, 0.38, 0.46, 0.26],
  rim: [0.43, 0.74, 0.86, 0.42],
  rimTop: [0.85, 0.71, 0.42, 0.58],
  board: [0.20, 0.25, 0.32, 0.20],
  crown: [0.88, 0.74, 0.44, 0.76],
  glass: [0.58, 0.76, 0.86, 0.14],
  glassTop: [0.76, 0.82, 0.88, 0.18],
  glassSelected: [0.90, 0.76, 0.46, 0.28]
}
export const BOOK = { gold: [0.86, 0.72, 0.44, 0.56], blue: [0.44, 0.74, 0.86, 0.46], dark: [0.24, 0.29, 0.37, 0.16] }

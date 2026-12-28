// 主视觉大字的字形。每个字由凸多边形拼成，v5 用来做倒角挤出，v3 用来扫描成横向光纤。
// 单位：字高 1.52（-0.76 到 0.76），横笔粗 0.28，竖笔粗 0.42，圆角笔画竖向粗 0.36。
// 两道横缝在 y=0.25 和 y=-0.27，所有字共用。

const TOP = 0.76
const BASE = -0.76
const GAP = 0.34
const UPPER = [0.22, 0.28]
const LOWER = [-0.30, -0.24]

const poly = (points, bevel = 1) => ({ points, bevel })
const bar = (x0, y0, x1, y1, bevel = 1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], bevel)
const mirror = (shapes, width) => shapes.map(({ points, bevel }) => poly(points.map(([x, y]) => [width - x, y]), bevel))

// 笔画遇到横缝要断开
function cutAtSlits(lo, hi) {
  return [[UPPER[1], TOP], [LOWER[1], UPPER[0]], [BASE, LOWER[0]]]
    .map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)])
    .filter(([a, b]) => b - a > 0.05)
}
const stem = (x, lo = BASE, hi = TOP, width = 0.42) =>
  cutAtSlits(lo, hi).map(([a, b]) => bar(x, a, x + width, b, 0.7))

// 斜笔：下端左边缘 x0，上端左边缘 x1，水平粗细 width
function slope(x0, lo, x1, hi, width = 0.44) {
  const at = y => x0 + (x1 - x0) * (y - lo) / (hi - lo)
  return cutAtSlits(lo, hi).map(([a, b]) =>
    poly([[at(a), a], [at(a) + width, a], [at(b) + width, b], [at(b), b]], 0.7))
}

function arc(cx, cy, inner, outer, from, to, segments) {
  const point = ([rx, ry], degree) => {
    const angle = degree * Math.PI / 180
    return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]
  }
  return Array.from({ length: segments }, (_, i) => {
    const a = from + (to - from) * i / segments
    const b = from + (to - from) * (i + 1) / segments
    return poly([point(inner, a), point(outer, a), point(outer, b), point(inner, b)], 0.72)
  })
}

// 横笔。open 表示该端收成斜角
const topBar = (x0, x1, open) => open === 'right'
  ? poly([[x0, 0.48], [x1 - 0.08, 0.48], [x1, 0.68], [x1 - 0.10, TOP], [x0, TOP]])
  : open === 'left'
    ? poly([[x0 + 0.08, 0.48], [x1, 0.48], [x1, TOP], [x0 + 0.10, TOP], [x0, 0.68]])
    : bar(x0, 0.48, x1, TOP)
const baseBar = (x0, x1, open) => open === 'right'
  ? poly([[x0, BASE], [x1 - 0.08, BASE], [x1, -0.67], [x1 - 0.06, -0.48], [x0, -0.48]])
  : open === 'left'
    ? poly([[x0 + 0.08, BASE], [x1, BASE], [x1, -0.48], [x0 + 0.06, -0.48], [x0, -0.67]])
    : bar(x0, BASE, x1, -0.48)
const midBar = (x0, x1) => bar(x0, -0.11, x1, 0.16)

// 圆角字的零件，外宽 1.44，左右圆心在 0.44 和 1.00
const side = x => bar(x, LOWER[1], x + 0.36, UPPER[0], 0.7)
const crownLeft = arc(0.44, 0.30, [0.08, 0.18], [0.44, 0.46], 180, 90, 5)
const crownRight = arc(1.00, 0.30, [0.08, 0.18], [0.44, 0.46], 0, 90, 5)
const footLeft = arc(0.44, -0.32, [0.08, 0.16], [0.44, 0.44], 180, 270, 5)
const footRight = arc(1.00, -0.32, [0.08, 0.16], [0.44, 0.44], 0, -90, 5)
const upperBowl = [
  ...arc(1.00, 0.33, [0.08, 0.15], [0.44, 0.43], -4, 90, 5),
  ...arc(1.00, 0.33, [0.08, 0.15], [0.44, 0.43], -90, -18, 4)
]
const lowerBowl = [
  ...arc(1.00, -0.29, [0.08, 0.19], [0.44, 0.47], 9, 90, 4),
  ...arc(1.00, -0.29, [0.08, 0.19], [0.44, 0.47], -90, -2, 5)
]
const round = [topBar(0.45, 0.99), baseBar(0.45, 0.99), ...crownLeft, ...crownRight, ...footLeft, ...footRight, side(0), side(1.08)]
const five = [topBar(0, 1.40, 'right'), bar(0, 0.28, 0.42, 0.47, 0.7), bar(0, -0.11, 0.42, 0.22, 0.7),
  midBar(0.43, 1.00), ...lowerBowl, baseBar(0.04, 1.00, 'left')]
const curl = [topBar(0.45, 1.40, 'right'), ...mirror(upperBowl, 1.44), midBar(0.45, 0.99), ...lowerBowl, baseBar(0.04, 0.99, 'left')]

// [字宽, 多边形, 下横缝光条的右端（默认到字宽）]
const GLYPHS = {
  A: [1.44, [topBar(0.45, 0.99), ...crownLeft, ...crownRight, ...stem(0, BASE, UPPER[0], 0.36), ...stem(1.08, BASE, UPPER[0], 0.36), midBar(0.37, 1.07)]],
  B: [1.44, [topBar(0, 1.00), ...stem(0, -0.47, 0.47), ...upperBowl, midBar(0.43, 1.00), ...lowerBowl, baseBar(0, 1.00)]],
  C: [1.40, [topBar(0.45, 1.40, 'right'), ...crownLeft, side(0), ...footLeft, baseBar(0.45, 1.40, 'right')]],
  D: [1.44, [topBar(0, 0.99), ...stem(0, -0.47, 0.47), ...crownRight, side(1.08), ...footRight, baseBar(0, 0.99)]],
  E: [1.46, [
    topBar(0, 1.46, 'right'), bar(0, 0.28, 0.42, 0.47, 0.7), bar(0, -0.24, 0.42, 0.22, 0.7),
    poly([[0.43, -0.11], [1.26, -0.11], [1.32, 0.08], [1.24, 0.16], [0.43, 0.16]]),
    bar(0, -0.47, 0.42, -0.30, 0.7), baseBar(0, 1.46, 'right')
  ]],
  F: [1.42, [topBar(0, 1.42, 'right'), ...stem(0, BASE, 0.47), poly([[0.43, -0.11], [1.20, -0.11], [1.26, 0.08], [1.18, 0.16], [0.43, 0.16]])], 0.46],
  G: [1.44, [topBar(0.45, 1.40, 'right'), ...crownLeft, side(0), ...footLeft, baseBar(0.45, 1.44), midBar(0.80, 1.01), bar(1.02, -0.24, 1.44, 0.16, 0.7), bar(1.02, -0.47, 1.44, -0.30, 0.7)]],
  H: [1.46, [...stem(0), ...stem(1.04), midBar(0.43, 1.03)]],
  I: [0.42, stem(0)],
  J: [1.32, [...stem(0.96, LOWER[1], TOP, 0.36), ...mirror(footLeft, 1.32), baseBar(0.04, 0.87, 'left')]],
  K: [1.50, [...stem(0), ...slope(0.44, -0.02, 1.02, TOP, 0.46), ...slope(1.04, BASE, 0.44, 0.10, 0.46)]],
  L: [1.40, [...stem(0, -0.47), baseBar(0, 1.40, 'right')]],
  M: [1.84, [...stem(0, BASE, TOP, 0.40), ...stem(1.44, BASE, TOP, 0.40), ...slope(0.74, -0.14, 0.41, TOP, 0.36), ...slope(0.74, -0.14, 1.07, TOP, 0.36)]],
  N: [1.62, [...stem(0, BASE, TOP, 0.38), ...stem(1.24, BASE, TOP, 0.38), ...slope(0.88, BASE, 0.39, TOP, 0.35)]],
  O: [1.44, round],
  P: [1.38, [
    bar(0, 0.48, 0.98, TOP), bar(0, 0.28, 0.42, 0.47, 0.7),
    ...arc(0.96, 0.31, [0.08, 0.17], [0.44, 0.45], -4, 90, 5), ...arc(0.96, 0.31, [0.08, 0.17], [0.44, 0.45], -90, -16, 4),
    bar(0, -0.24, 0.42, 0.22, 0.7), bar(0.43, -0.15, 0.98, 0.14), bar(0, BASE, 0.42, -0.30, 0.7)
  ], 0.46],
  Q: [1.50, [...round, poly([[0.82, -0.40], [1.12, -0.40], [1.50, BASE], [1.16, BASE]], 0.7)]],
  R: [1.44, [
    bar(0, 0.48, 1.02, TOP), bar(0, 0.28, 0.42, 0.47, 0.7), ...upperBowl,
    bar(0, -0.24, 0.42, 0.22, 0.7), bar(0.43, -0.11, 1.02, 0.16), bar(0, BASE, 0.42, -0.30, 0.7),
    poly([[0.60, -0.11], [1.01, -0.11], [1.08, -0.24], [0.67, -0.24]], 0.7),
    poly([[0.72, -0.30], [1.13, -0.30], [1.44, BASE], [1.00, BASE]])
  ], 1.14],
  S: [1.44, curl],
  T: [1.44, [topBar(0, 1.44), ...stem(0.51, BASE, 0.47)], 0.93],
  U: [1.44, [...stem(0, LOWER[1], TOP, 0.36), ...stem(1.08, LOWER[1], TOP, 0.36), ...footLeft, ...footRight, baseBar(0.45, 0.99)]],
  V: [1.52, [...slope(0.54, BASE, 0, TOP), ...slope(0.54, BASE, 1.08, TOP)]],
  W: [2.04, [...slope(0.36, BASE, 0, TOP, 0.40), ...slope(0.36, BASE, 0.82, 0.62, 0.40), ...slope(1.28, BASE, 0.82, 0.62, 0.40), ...slope(1.28, BASE, 1.64, TOP, 0.40)]],
  X: [1.50, [...slope(0, BASE, 1.04, TOP, 0.46), ...slope(1.04, BASE, 0, TOP, 0.46)]],
  Y: [1.46, [...slope(0.52, -0.14, 0, TOP, 0.42), ...slope(0.52, -0.14, 1.04, TOP, 0.42), ...stem(0.52, BASE, -0.15)], 0.94],
  Z: [1.42, [topBar(0, 1.42), ...slope(0, -0.47, 0.94, 0.47, 0.48), baseBar(0, 1.42)]],
  0: [1.44, [...round, ...slope(0.42, -0.16, 0.76, 0.20, 0.26)]],
  1: [1.12, [...stem(0.35, -0.47), poly([[0, 0.36], [0.34, 0.46], [0.34, TOP], [0.22, TOP], [0, 0.60]], 0.7), baseBar(0, 1.12)]],
  2: [1.44, mirror(curl, 1.44)],
  3: [1.44, [topBar(0.04, 1.00, 'left'), ...upperBowl, midBar(0.42, 1.00), ...lowerBowl, baseBar(0.04, 1.00, 'left')]],
  4: [1.46, [bar(0, 0.28, 0.42, TOP, 0.7), bar(0, -0.11, 0.42, 0.22, 0.7), midBar(0.43, 1.03), ...stem(1.04)]],
  5: [1.44, five],
  6: [1.44, [topBar(0.45, 1.36, 'right'), ...crownLeft, side(0), ...footLeft, midBar(0.37, 1.00), ...lowerBowl, baseBar(0.45, 0.99)]],
  7: [1.40, [topBar(0, 1.40), ...slope(0.34, BASE, 0.94, 0.47, 0.46)], 1.10],
  8: [1.44, [topBar(0.45, 0.99), ...mirror(upperBowl, 1.44), ...upperBowl, midBar(0.45, 0.99), ...mirror(lowerBowl, 1.44), ...lowerBowl, baseBar(0.45, 0.99)]],
  9: [1.44, [topBar(0.45, 0.99), ...mirror(upperBowl, 1.44), ...crownRight, side(1.08), midBar(0.45, 1.07), ...footRight, baseBar(0.04, 0.99, 'left')]]
}

// 每个字的左边缘，整串水平居中
function layout(text) {
  const cells = [...text].map((char, letter) => {
    const glyph = GLYPHS[char]
    if (!glyph) throw Error('主视觉大字不支持字符 ' + char)
    return { char, letter, width: glyph[0], shapes: glyph[1], lowerSlit: glyph[2] ?? glyph[0] - 0.04 }
  })
  const width = cells.reduce((sum, cell) => sum + cell.width, 0) + GAP * (cells.length - 1)
  let x = -width / 2
  for (const cell of cells) {
    cell.x = x
    x += cell.width + GAP
  }
  return { cells, width }
}

// v5：返回未倾斜的多边形，挤出时再加斜度。slits 为 [左端, y, 右端, 字序号]
export function glyphShapes(text) {
  const { cells, width } = layout(text)
  return {
    width,
    shapes: cells.flatMap(({ x, letter, shapes }) =>
      shapes.map(({ points, bevel }) => ({ letter, bevel, points: points.map(([px, py]) => [px + x, py]) }))),
    slits: cells.flatMap(({ x, letter, width: w, lowerSlit }) =>
      [[x, 0.25, x + w - 0.04, letter], [x, -0.27, x + lowerSlit, letter]])
  }
}

// 以下为 v3 的光纤栅格：30 行，整体左斜 7 列，第 8、21 行留作横缝。
const ROWS = 30
const COLS_PER_UNIT = 20.9
const lean = row => row < 3 ? 7 : row < 6 ? 6 : 5 - Math.floor((row - 6) / 4)
const PALETTE_ORDER = { 2: '#*', 3: '#+*', 4: '#++*' }

function crossing(points, y) {
  const hits = []
  points.forEach(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length]
    if ((y0 <= y) !== (y1 <= y)) hits.push(x0 + (x1 - x0) * (y - y0) / (y1 - y0))
  })
  return hits.length > 1 ? [Math.min(...hits), Math.max(...hits)] : null
}

function scannedRows([width, shapes]) {
  const rows = Array.from({ length: ROWS }, (_, row) => {
    let y = TOP - (row + 0.5) * (TOP - BASE) / ROWS
    // v3 的横缝固定在第 8、21 行，扫描时跨过多边形自身的横缝
    if (y > 0.19 && y < 0.31) y = y > 0.25 ? 0.32 : 0.18
    if (y > -0.33 && y < -0.22) y = y > -0.27 ? -0.20 : -0.34
    const spans = shapes.map(({ points }) => crossing(points, y)).filter(Boolean)
      .map(([a, b]) => [Math.round(a * COLS_PER_UNIT), Math.round(b * COLS_PER_UNIT)]).sort((a, b) => a[0] - b[0])
    const merged = spans.reduce((list, [a, b]) => {
      const last = list.at(-1)
      if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b)
      else list.push([a, b])
      return list
    }, [])
    // 圆弧顶端会扫出不足 3 列的碎线
    return merged.filter(([a, b]) => b - a >= 3)
  })
  return { width: Math.round(width * COLS_PER_UNIT), rows }
}

export function glyphRails(text) {
  const order = PALETTE_ORDER[text.length]
  const rails = []
  let start = 0
  for (const [letter, char] of [...text].entries()) {
    const { width, rows } = scannedRows(GLYPHS[char])
    rows.forEach((spans, row) => {
      if (row === 8 || row === 21) return
      for (const [a, b] of spans) {
        rails.push({ row, c0: a + start + lean(row), c1: b + start + lean(row), sym: order[letter], letter })
      }
    })
    start += width + 6
  }
  rails.sort((a, b) => a.row - b.row || a.c0 - b.c0)
  return { cols: start, rows: ROWS, aspect: start / ROWS, rails }
}

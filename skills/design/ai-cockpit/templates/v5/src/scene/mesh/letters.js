// 主题字网格：把共用字形挤出成倒角金属字，并带上棱线和横缝光槽。
import { glyphShapes } from '../../../../shared/glyphs.js'

const SLANT = 0.23
const DEPTH = 0.36
const BEVEL = 0.038

function createBuilder() {
  const positions = [], normals = [], attrs = [], edgePos = [], edgeLid = []
  const slant = (x, y) => [x + y * SLANT, y]

  function pushTri(p0, p1, p2, letter, face) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2]
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const length = Math.hypot(nx, ny, nz) || 1
    nx /= length; ny /= length; nz /= length
    positions.push(...p0, ...p1, ...p2)
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
    attrs.push(letter, face, letter, face, letter, face)
  }
  const pushQuad = (p0, p1, p2, p3, letter, face) => {
    pushTri(p0, p1, p2, letter, face)
    pushTri(p0, p2, p3, letter, face)
  }
  const pushEdge = (p0, p1, letter) => {
    edgePos.push(...p0, ...p1)
    edgeLid.push(letter, letter)
  }

  function inset(outer) {
    const n = outer.length
    let cx = 0, cy = 0
    for (const point of outer) { cx += point[0]; cy += point[1] }
    cx /= n; cy /= n
    return outer.map((curr, i) => {
      const prev = outer[(i - 1 + n) % n], next = outer[(i + 1) % n]
      const e1x = curr[0] - prev[0], e1y = curr[1] - prev[1], l1 = Math.hypot(e1x, e1y) || 1
      const e2x = next[0] - curr[0], e2y = next[1] - curr[1], l2 = Math.hypot(e2x, e2y) || 1
      let bx = -e1y / l1 + -e2y / l2, by = e1x / l1 + e2x / l2
      const bl = Math.hypot(bx, by) || 1
      bx /= bl; by /= bl
      const dist = Math.min(BEVEL / Math.max(0.45, bx * (-e1y / l1) + by * (e1x / l1)), BEVEL * 1.6)
      let ix = curr[0] + bx * dist, iy = curr[1] + by * dist
      const dx = cx - curr[0], dy = cy - curr[1]
      if (Math.hypot(ix - curr[0], iy - curr[1]) > Math.hypot(dx, dy) * 0.72) {
        ix = curr[0] + dx * 0.42
        iy = curr[1] + dy * 0.42
      }
      return [ix, iy]
    })
  }

  function extrude(points, letter, bevel) {
    const pts = points.slice()
    let area = 0
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]
      area += a[0] * b[1] - b[0] * a[1]
    }
    if (area < 0) pts.reverse()
    const outer = pts.map(point => slant(point[0], point[1]))
    const inner = inset(outer)
    const n = outer.length
    let cx = 0, cy = 0
    for (const point of outer) { cx += point[0]; cy += point[1] }
    cx /= n; cy /= n
    const zf = DEPTH / 2, zbf = zf - bevel, zbb = -zf + bevel, zb = -zf
    const front = [cx, cy, zf], back = [cx, cy, zb]
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const if0 = [inner[i][0], inner[i][1], zf], if1 = [inner[j][0], inner[j][1], zf]
      const of0 = [outer[i][0], outer[i][1], zbf], of1 = [outer[j][0], outer[j][1], zbf]
      const ob0 = [outer[i][0], outer[i][1], zbb], ob1 = [outer[j][0], outer[j][1], zbb]
      const ib0 = [inner[i][0], inner[i][1], zb], ib1 = [inner[j][0], inner[j][1], zb]
      pushTri(front, if0, if1, letter, 0)
      pushTri(back, ib1, ib0, letter, 3)
      pushQuad(of0, of1, if1, if0, letter, 1)
      pushQuad(ob0, ob1, of1, of0, letter, 2)
      pushQuad(ib0, ib1, ob1, ob0, letter, 1)
      pushEdge(if0, if1, letter)
      pushEdge(of0, of1, letter)
    }
  }

  return { extrude, pushEdge, edgePos, edgeLid, positions, normals, attrs }
}

export function buildLetters(text) {
  const { width, shapes, slits } = glyphShapes(text)
  const mesh = createBuilder()
  for (const { letter, bevel, points } of shapes) mesh.extrude(points, letter, BEVEL * bevel)
  for (const [x0, y, x1, letter] of slits) {
    const sx0 = x0 + y * SLANT, sx1 = x1 + y * SLANT
    for (const dz of [-0.08, 0, 0.08]) mesh.pushEdge([sx0, y, dz], [sx1, y, dz], letter)
  }
  return {
    width, letters: text.length, shapes: shapes.length, slits: slits.length,
    body: [[new Float32Array(mesh.positions), 3], [new Float32Array(mesh.normals), 3], [new Float32Array(mesh.attrs), 2]],
    edges: [[new Float32Array(mesh.edgePos), 3], [new Float32Array(mesh.edgeLid), 1]]
  }
}

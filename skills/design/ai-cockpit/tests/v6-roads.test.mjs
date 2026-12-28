import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadConfig } from '../scripts/config.mjs'
import { longest, medium, minimal } from './fixtures.mjs'

const example = fileURLToPath(new URL('../config/example.json', import.meta.url))
const self = fileURLToPath(import.meta.url)
let folder

async function inspect(configFile) {
  const data = await loadConfig(configFile)
  globalThis.COCKPIT_DATA = data
  const { PerspectiveCamera, Vector3 } = await import('three')
  const { roads, hubs, dock, inletEdges, itinerary } = await import('../templates/v6/src/routes.js')
  const { pointOnLane, surfaceAt } = await import('../templates/v6/src/surface.js')
  const { height, wells } = await import('../templates/v6/src/terrain.js')
  const { lampSites, zones, rotate } = await import('../templates/v6/src/layout.js')
  const { skills } = data

  const equal = (a, b) => a[0] === b[0] && a[1] === b[1]
  const distance = (p, [x, z]) => Math.hypot(p.x - x, p.z - z)
  const bases = [...hubs, ...lampSites, dock, ...wells.map(v => [v.x, v.z])]
  const radii = [...hubs.map(() => .555), ...lampSites.map(() => .94), .08, ...wells.map(() => .464 * 1.44)]
  const ends = edge => [edge.from, edge.to].map(p => bases.findIndex(v => equal(v, p)))
  const point = (row, lane) => new Vector3(...pointOnLane(row, lane))
  let maxSlope = 0, maxWidthChange = 0, worstBend = 0, minClearance = Infinity

  assert.equal(roads.filter(r => r.kind === 'spur').length, skills.length)
  assert.equal(inletEdges.length, hubs.length + roads.filter(r => r.kind === 'feed').length)
  const reached = new Set([-1])
  for (const r of roads) {
    const [a, b] = ends(r)
    assert.ok(b >= 0, '悬空末端')
    if (a === -1) {
      assert.ok(inletEdges.includes(r), '悬空起点')
      assert.ok(Math.abs(Math.hypot(...r.from) - 3.36) < 1e-6)
    }
    assert.ok(distance(r.rows[0], r.from) < 1e-8)
    assert.ok(distance(r.rows.at(-1), r.to) < 1e-8)
  }
  for (let size = 0; size !== reached.size;) {
    size = reached.size
    for (const r of roads) {
      const pair = ends(r)
      if (pair.some(endpoint => reached.has(endpoint))) pair.forEach(endpoint => reached.add(endpoint))
    }
  }
  assert.equal(reached.size, bases.length + 1, '孤立底座')
  for (const [i, { x, z }] of wells.entries()) {
    const [main, branch, ratio] = itinerary(i)
    assert.equal(roads[main].to, roads[branch].from)
    assert.deepEqual(roads[branch].to, [x, z])
    assert.ok(Math.abs(roads[main].length / ratio - roads[branch].length / (1 - ratio)) < 1e-6)
  }
  assert.equal(roads[itinerary(null)[0]].to, dock)
  hubs.forEach((center, id) => {
    const members = skills.filter(skill => skill.group === id)
    const spurs = roads.filter(r => r.kind === 'spur' && r.id === id && r.from === center)
    assert.equal(spurs.length, members.length)
  })

  roads.forEach((r, index) => {
    const pair = ends(r)
    for (const p of r.rows) {
      for (const [i, base] of bases.entries()) {
        if (pair.includes(i)) continue
        assert.ok(distance(p, base) > .89 * p.width + radii[i], `路段 ${index} 擦碰底座 ${i}`)
      }
    }
    roads.slice(0, index).forEach((other, id) => {
      const shared = ends(other).find(i => i >= 0 && pair.includes(i))
      const away = p => shared == null || distance(p, bases[shared]) > radii[shared]
      const a = r.rows.filter(away), b = other.rows.filter(away)
      for (const p of a) for (const q of b) {
        const gap = .886 * (p.width + q.width)
        if (Math.abs(p.x - q.x) > gap || Math.abs(p.z - q.z) > gap) continue
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > gap, `路缘重叠 ${index} / ${id}`)
      }
    })
    const n = 8
    for (let i = 1; i < r.rows.length; i++) {
      const a = r.rows[i - 1], b = r.rows[i], ds = b.d - a.d
      worstBend = Math.max(worstBend, Math.hypot(a.nx - b.nx, a.nz - b.nz) * a.width / ds)
      maxWidthChange = Math.max(maxWidthChange, Math.abs(a.width - b.width) / ds)
      for (let j = 0; j <= n; j++) {
        const lane = 2 * j / n - 1
        const p = point(a, lane), q = point(b, lane)
        maxSlope = Math.max(maxSlope, Math.abs(p.y - q.y) / ds)
        if (j === n) continue
        const s = point(a, lane + 2 / n), t = point(b, lane + 2 / n)
        const mid = p.clone().lerp(t, .5)
        for (const v of [mid, mid.clone().lerp(q, 1 / 3), mid.clone().lerp(s, 1 / 3)]) {
          minClearance = Math.min(minClearance, v.y - surfaceAt(v.x, v.z))
        }
      }
    }
  })
  assert.ok(maxSlope < .31 && maxWidthChange < .17 && worstBend < .6 && minClearance > .0001)

  function cameraAt([x, y, z, d, pitch, heading, sx, sy], angle, zoom) {
    const [dx, dz] = rotate(0, d * Math.cos(pitch) * zoom, heading + angle)
    const cam = new PerspectiveCamera(37, 16 / 9, .1, 140)
    cam.position.set(x + dx, y + d * Math.sin(pitch) * zoom, z + dz)
    cam.lookAt(x, y, z)
    cam.setViewOffset(1600, 900, -sx * 1600, -sy * 900, 1600, 900)
    cam.updateMatrixWorld()
    return cam
  }
  function checkView(cam, group) {
    let count = 0
    for (const [i, r] of roads.entries()) {
      if (group != null && r.id !== group) continue
      for (const row of r.rows) for (const lane of [0, -.78, .78]) {
        const p = point(row, lane), v = p.clone().project(cam)
        if (v.z > 1 || v.z < 0 || v.x < -1 || v.x > (group == null ? 1 : .39) || v.y < -1 || v.y > .75) continue
        const ray = cam.position.clone().sub(p)
        const step = .066 / Math.hypot(ray.x, ray.z)
        for (let t = step; t < 1 && t * ray.y < 3.44; t += step) {
          if (surfaceAt(p.x + t * ray.x, p.z + t * ray.z) > p.y + t * ray.y + .002) {
            assert.fail(`路段 ${i} 在 ${row.d.toFixed(2)} 处被地形遮断`)
          }
        }
        count++
      }
    }
    assert.ok(count > 40)
  }
  for (const yaw of [0, -.44, .44]) for (const zoom of [1, .85, 1.22]) {
    checkView(cameraAt([0, .56, 0, 18.62, .308, 0, 0, -.025], yaw, zoom))
  }
  for (const [id, [x, z, a]] of zones.entries()) {
    checkView(cameraAt([x, height(x, z) + .79, z, 7.92, .468, a, -.15, -.012], 0, 1), id)
  }
}

if (process.argv[2] === '--run') {
  await inspect(process.argv[3])
} else {
  before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-roads-')) })
  after(() => rm(folder, { recursive: true, force: true }))

  for (const [name, config] of Object.entries({ example, minimal: minimal(), medium: medium(), longest: longest() })) {
    test(`v6 道路连通且宽度渐收：${name}`, async () => {
      const file = typeof config === 'string' ? config : join(folder, `${name}.json`)
      if (typeof config !== 'string') await writeFile(file, JSON.stringify(config))
      const result = spawnSync(process.execPath, [self, '--run', file], { encoding: 'utf8' })
      assert.equal(result.status, 0, result.stderr || result.stdout)
    })
  }
}

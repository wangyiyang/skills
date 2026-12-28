import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadConfig } from '../scripts/config.mjs'
import { minimal } from './fixtures.mjs'

const self = fileURLToPath(import.meta.url)
const near = (actual, expected, delta) => assert.ok(Math.abs(expected - actual) <= delta, `${actual} 偏离 ${expected}±${delta}`)
let folder

async function inspect(configFile, mode) {
  globalThis.COCKPIT_DATA = await loadConfig(configFile)
  const { localTime, sunAtMinute, daylight } = await import('../templates/v6/src/sun.js')
  const { setLight, solarUniforms } = await import('../templates/v6/src/lighting.js')

  if (mode === 'beijing') {
    const tables = [
      ['2026-06-21', 285, 736, 1186, 58, 302, 73.5],
      ['2026-09-13', 353, 730, 1107, 84, 276, 53.9],
      ['2026-12-27', 454, 735, 1015, 120, 240, 26.8]
    ]
    for (const [date, rise, noon, set, east, west, altitude] of tables) {
      const { start } = localTime(Date.parse(date))
      const events = daylight(start), at = t => sunAtMinute(start, t)
      near(events.rise, rise, 1)
      near(events.noon, noon, 1)
      near(events.set, set, 1)
      near(at(rise).azimuth, east, 1)
      near(at(set).azimuth, west, 1)
      near(at(noon).elevation, altitude, .12)
      near(at(noon).azimuth, 180, .6)
      assert.ok(at(rise + 60).x > 0 && at(set - 60).x < 0 && at(noon).z > 0)
      assert.ok(at(0).y < 0)
    }
    const shared = solarUniforms()
    for (let day = 0; day < 365; day++) {
      const { start } = localTime(Date.UTC(2026, 0, day + 1))
      const { rise, noon, set } = daylight(start)
      assert.ok(0 < rise && rise < noon && noon < set && set < 1440)
      for (let m = 0; m < 1440; m += 5) {
        const s = sunAtMinute(start, m)
        setLight(shared, s)
        near(Math.hypot(s.x, s.y, s.z), 1, 1e-12)
        assert.ok(s.azimuth >= 0 && s.azimuth < 360)
        assert.equal(shared.sunColor.value.length() > 0, s.elevation > 0)
        assert.ok(shared.skyLevel.value <= 1 && shared.skyLevel.value >= 0)
        if (s.elevation <= -8) assert.equal(shared.skyLevel.value, 0)
      }
    }
    assert.equal(localTime(Date.parse('2026-12-31T15:59:59Z')).minute, 1439)
    assert.equal(localTime(Date.parse('2026-12-31T16:00:00Z')).minute, 0)
    return
  }

  const { start } = localTime(Date.parse('2026-06-21'))
  const events = daylight(start)
  assert.ok(0 < events.rise && events.rise < events.noon && events.noon < events.set && events.set < 1440)
  const noon = sunAtMinute(start, events.noon)
  near(Math.hypot(noon.x, noon.y, noon.z), 1, 1e-12)
  assert.ok(noon.elevation > 50)
  assert.ok(Math.abs(noon.azimuth - 180) < 8)
}

if (process.argv[2] === '--run') {
  await inspect(process.argv[3], process.argv[4])
} else {
  before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-sun-')) })
  after(() => rm(folder, { recursive: true, force: true }))

  test('v6 北京日照与公开时刻表一致', async () => {
    const file = join(folder, 'beijing.json')
    await writeFile(file, JSON.stringify(minimal()))
    const result = spawnSync(process.execPath, [self, '--run', file, 'beijing'], { encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr || result.stdout)
  })

  test('v6 非北京地点也能算出日出正午日落', async () => {
    const file = join(folder, 'shanghai.json')
    await writeFile(file, JSON.stringify({
      ...minimal(),
      location: { name: '上海', latitude: 31.2304, longitude: 121.4737, utcOffset: 8 }
    }))
    const result = spawnSync(process.execPath, [self, '--run', file, 'city'], { encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr || result.stdout)
  })
}

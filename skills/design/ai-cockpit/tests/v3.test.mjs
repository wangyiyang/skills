import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickOrbits, slotAngle, slotRadius, wordWidth } from '../templates/v3/src/overview/layout.js'
import { shelfPlan } from '../templates/v3/src/library/project.js'
import { placeMembers } from '../templates/v3/src/tower/slots.js'
import { glyphRails } from '../templates/shared/glyphs.js'

test('v3：组数不足六组时轨道取分布最匀的子集', () => {
  assert.deepEqual(pickOrbits(6).map((_, i) => i), [0, 1, 2, 3, 4, 5])
  assert.equal(pickOrbits(2).length, 2)
  assert.equal(pickOrbits(4).length, 4)
  assert.notEqual(pickOrbits(2)[0], pickOrbits(2)[1])
})

test('v3：组内技能按实际数量均分一圈', () => {
  assert.equal(slotAngle(0, 3, 0), 0)
  assert.ok(Math.abs(slotAngle(1, 3, 0) - Math.PI * 2 / 3) < 1e-9)
  assert.ok(slotRadius(0) > slotRadius(1))
})

test('v3：四个字母的大字不会比三字基准宽出太多', () => {
  const three = wordWidth(360, glyphRails('HUB').aspect)
  const four = wordWidth(360, glyphRails('WMWM').aspect)
  const two = wordWidth(360, glyphRails('AI').aspect)
  assert.ok(four <= 360 * 0.74)
  assert.ok(two < three)
  assert.ok(four <= three)
})

test('v3：书壁按单位数量分行，末行不会只剩半格空洞的算法', () => {
  assert.equal(shelfPlan(4).tiers, 1)
  assert.equal(shelfPlan(12).tiers, 3)
  assert.equal(shelfPlan(20).tiers, 4)
  assert.equal(shelfPlan(20).per, 5)
})

test('v3：休息中的成员优先坐休息位，其余坐工位', () => {
  const placed = placeMembers([
    { status: 'working' }, { status: 'idle' }, { status: 'working' }
  ])
  assert.equal(placed[1].zone, 'lounge')
  assert.equal(placed[0].zone, 'desk')
})

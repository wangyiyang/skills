import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fitTitle, planRoutes, shelfRows } from '../templates/v5/src/layout.js'
import { glyphShapes } from '../templates/shared/glyphs.js'

test('v5：不足六组时方位尽量均匀，线路终点跟着技能数缩短', () => {
  const two = planRoutes([1, 1])
  assert.equal(two.length, 2)
  assert.ok(Math.abs(two[0].angle - two[1].angle) > 1)
  const six = planRoutes([6, 6, 6, 6, 6, 6])
  assert.equal(six[0].last, 0.98)
  const few = planRoutes([2, 2, 2, 2, 2, 2])
  assert.ok(few[0].last < six[0].last)
})

test('v5：书架按数量分行并尽量排满，不留半行空洞', () => {
  assert.deepEqual(shelfRows(4), [4])
  assert.deepEqual(shelfRows(12), [4, 4, 4])
  assert.deepEqual(shelfRows(20), [5, 5, 5, 5])
})

test('v5：主题字 HUB 与共用字形一致，两到四个字母都能缩放到台座上', () => {
  const hub = glyphShapes('HUB')
  assert.equal(hub.shapes.length, 46)
  assert.equal(hub.slits.length, 6)
  for (const text of ['AI', 'HR', 'MES', 'WMWM']) {
    const glyphs = glyphShapes(text)
    const pose = fitTitle(glyphs.width, text.length)
    assert.ok(pose.scale * glyphs.width <= 9.68)
    assert.ok(pose.stagger * (text.length - 1) <= 0.32)
  }
})

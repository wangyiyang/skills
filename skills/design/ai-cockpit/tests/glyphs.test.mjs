import assert from 'node:assert/strict'
import { test } from 'node:test'
import { glyphRails, glyphShapes } from '../templates/shared/glyphs.js'

const CHARS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']

test('每个字母和数字都有字形，且互不相同', () => {
  const seen = new Map()
  for (const char of CHARS) {
    const { width, shapes } = glyphShapes(char)
    assert.ok(width > 0.4 && width < 2.1, `${char} 的宽度 ${width}`)
    const key = JSON.stringify(shapes.map(({ points }) => points.map(([x, y]) => [x.toFixed(2), y.toFixed(2)])))
    assert.ok(!seen.has(key), `${char} 与 ${seen.get(key)} 的字形相同`)
    seen.set(key, char)
  }
})

test('多边形都是凸的且不越出字高', () => {
  for (const char of CHARS) {
    for (const { points } of glyphShapes(char).shapes) {
      const turns = points.map(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length]
        const [x2, y2] = points[(i + 2) % points.length]
        return (x1 - x0) * (y2 - y1) - (y1 - y0) * (x2 - x1)
      })
      const straight = turns.every(turn => turn > -1e-9) || turns.every(turn => turn < 1e-9)
      assert.ok(straight, `${char} 有凹多边形`)
      assert.ok(points.every(([, y]) => Math.abs(y) < 0.765), `${char} 越出字高`)
    }
  }
})

test('HUB 与共用字形一致，全部字符统一扫描成光纤', () => {
  const { shapes, slits } = glyphShapes('HUB')
  assert.equal(shapes.length, 46)
  assert.equal(slits.length, 6)
  const { rails, rows } = glyphRails('HUB')
  assert.equal(rails.length, 140)
  assert.equal(rows, 30)
  for (const char of CHARS) {
    const scanned = glyphRails(char + char)
    assert.ok(scanned.rails.length > 0, `${char} 扫描结果为空`)
    for (const { c0, c1, row } of scanned.rails) {
      assert.ok(c0 >= 0 && c1 > c0 && c1 <= scanned.cols + 8, `${char} 第 ${row} 行越界`)
      assert.ok(row !== 8 && row !== 21, `${char} 横缝处不应有线段`)
    }
  }
})

test('2 到 4 个字都能排成光纤，每个字有自己的颜色和序号', () => {
  for (const [text, order] of [['AI', '#*'], ['MES', '#+*'], ['WMWM', '#++*']]) {
    const { cols, rails, aspect } = glyphRails(text)
    assert.equal(aspect, cols / 30)
    assert.deepEqual([...new Set(rails.map(rail => rail.letter))].sort(), [...text].map((_, i) => i))
    for (const { letter, sym, c0, c1, row } of rails) {
      assert.equal(sym, order[letter])
      assert.ok(c0 >= 0 && c1 > c0 && c1 <= cols + 8, `${text} 第 ${row} 行越界`)
      assert.ok(row !== 8 && row !== 21, '横缝处不应有线段')
    }
  }
})

test('不支持的字符直接报错', () => {
  assert.throws(() => glyphShapes('中'), /不支持字符 中/)
})

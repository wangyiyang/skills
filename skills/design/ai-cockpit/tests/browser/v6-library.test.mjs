import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { buildCockpit } from '../../scripts/build.mjs'
import { openPage, settle } from '../../scripts/browser.mjs'
import { medium, minimal } from '../fixtures.mjs'

process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.HOME + '/Library/Caches/ms-playwright'
let folder

before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-library-')) })
after(() => rm(folder, { recursive: true, force: true }))

async function build(name, config) {
  const source = join(folder, `${name}.json`)
  await writeFile(source, JSON.stringify(config))
  return (await buildCockpit({ tier: 'v6', config: source, out: join(folder, `${name}.html`) })).file
}

async function labels(page) {
  return page.locator('.bookLabel').evaluateAll(nodes => nodes.filter(node => !node.hidden).map(node => {
    const box = node.getBoundingClientRect()
    return { text: node.innerText.replace(/\s+/g, ' ').trim(), left: box.left, right: box.right, top: box.top, bottom: box.bottom }
  }))
}

function overlaps(rows) {
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j]
    const width = Math.min(a.right, b.right) - Math.max(a.left, b.left)
    const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    if (width > 3 && height > 4) return `${a.text} 与 ${b.text}`
  }
  return ''
}

test('v6 选中最后一个单位时名称标签仍可见', async () => {
  for (const [name, config, last] of [['minimal', minimal(), '行政部'], ['medium', medium(), '第12车间']]) {
    const html = await build(name, config)
    const { page, errors, close } = await openPage(html)
    try {
      await page.evaluate(index => cockpit.show('library', index), config.units.length - 1)
      await settle(page)
      const visible = await labels(page)
      assert.ok(visible.some(item => item.text.includes(last)), `${name} 缺少 ${last}`)
      assert.equal(overlaps(visible), '')
      assert.deepEqual(errors, [])
    } finally {
      await close()
    }
  }
})

test('v6 知识库总览标签按文字宽度避让，趋势按配置显示', async () => {
  const html = await build('medium-lib', medium())
  const { page, errors, close } = await openPage(html)
  try {
    await page.evaluate(() => cockpit.show('library'))
    await settle(page)
    const visible = await labels(page)
    assert.ok(visible.length >= 3)
    assert.equal(overlaps(visible), '')
    assert.match(await page.locator('#sheet').innerText(), /近 7 天/)
    assert.doesNotMatch(await page.locator('#sheet').innerText(), /近 30 天/)
    assert.doesNotMatch(await page.locator('#sheet figure').innerText(), /模拟/)
    await page.evaluate(() => cockpit.show('library', 0))
    await settle(page)
    assert.match(await page.locator('#sheet figure').innerText(), /模拟/)
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

test('v6 没有趋势时隐藏入库曲线', async () => {
  const html = await build('minimal-lib', minimal())
  const { page, close } = await openPage(html)
  try {
    await page.evaluate(() => cockpit.show('library'))
    await settle(page)
    assert.equal(await page.locator('#sheet figure').count(), 0)
    await page.evaluate(() => cockpit.show('library', 0))
    await settle(page)
    assert.equal(await page.locator('#sheet .trendHead').count(), 0)
  } finally {
    await close()
  }
})

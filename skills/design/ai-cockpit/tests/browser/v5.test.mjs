import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildCockpit } from '../../scripts/build.mjs'
import { openPage } from '../../scripts/browser.mjs'
import { medium, minimal } from '../fixtures.mjs'
import { writeFile } from 'node:fs/promises'

const example = fileURLToPath(new URL('../../config/example.json', import.meta.url))
let folder, exampleHtml, minimalHtml, mediumHtml

before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cockpit-v5-'))
  exampleHtml = (await buildCockpit({ tier: 'v5', config: example, out: join(folder, 'example.html') })).file
  const mini = join(folder, 'minimal.json')
  await writeFile(mini, JSON.stringify(minimal()))
  minimalHtml = (await buildCockpit({ tier: 'v5', config: mini, out: join(folder, 'minimal.html') })).file
  const mid = join(folder, 'medium.json')
  await writeFile(mid, JSON.stringify(medium()))
  mediumHtml = (await buildCockpit({ tier: 'v5', config: mid, out: join(folder, 'medium.html') })).file
})
after(() => rm(folder, { recursive: true, force: true }))

test('v5：页面提供总览和知识库，并能切换主题与选中项', async () => {
  const { page, close } = await openPage(exampleHtml)
  try {
    const start = await page.evaluate(() => ({ tier: cockpit.tier, views: cockpit.views, skills: cockpit.count('overview'), units: cockpit.count('library') }))
    assert.equal(start.tier, 'v5')
    assert.deepEqual(start.views, ['overview', 'library'])
    assert.equal(start.skills, 36)
    assert.equal(start.units, 20)
    await page.evaluate(() => cockpit.show('overview', 8))
    assert.equal(await page.locator('#ins-code').textContent(), 'S09')
    await page.evaluate(() => cockpit.theme('light'))
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
    await page.evaluate(() => cockpit.show('library', 0))
    assert.equal(await page.locator('#btn-view-kb').textContent().then(text => text.includes('知识库')), true)
  } finally {
    await close()
  }
})

test('v5：演示工具收进菜单，没有告警时隐藏告警入口', async () => {
  const { page, close } = await openPage(minimalHtml)
  try {
    assert.equal(await page.locator('#btn-simulate').isVisible(), false)
    await page.click('#btn-tools')
    assert.equal(await page.locator('#btn-simulate').isVisible(), true)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#demo-menu').isHidden(), true)
    assert.equal(await page.locator('#btn-lock-alert').isVisible(), false)
    assert.equal(await page.locator('#trend-section').isHidden(), true)
  } finally {
    await close()
  }
})

test('v5：全局趋势末日按累计差来画，不改用今日新增', async () => {
  const { page, close } = await openPage(mediumHtml)
  try {
    await page.evaluate(() => cockpit.show('library'))
    assert.equal(await page.locator('#trend-section').isHidden(), false)
    const tip = await page.evaluate(() => {
      const canvas = document.getElementById('trend')
      const box = canvas.getBoundingClientRect()
      canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: box.right - 12, clientY: box.top + 20, bubbles: true }))
      return document.getElementById('trend-tip').textContent
    })
    assert.match(tip, /\+1\.00 万条/)
  } finally {
    await close()
  }
})

test('v5：关闭图形加速后仍可用列表查看技能和单位', async () => {
  const { page, close } = await openPage(exampleHtml, { args: ['--disable-webgl', '--disable-webgl2'] })
  try {
    assert.ok(await page.locator('button:visible').count() >= 4)
    await page.locator('#compat-list [data-skill-idx="3"]').click()
    assert.equal(await page.locator('#ins-code').textContent(), 'S04')
    await page.evaluate(() => cockpit.show('library', 1))
    assert.ok(await page.locator('#compat-list [data-unit]').count() > 0)
  } finally {
    await close()
  }
})

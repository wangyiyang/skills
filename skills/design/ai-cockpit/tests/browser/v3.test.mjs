import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildCockpit } from '../../scripts/build.mjs'
import { openPage, settle } from '../../scripts/browser.mjs'
import { medium, minimal } from '../fixtures.mjs'

const example = fileURLToPath(new URL('../../config/example.json', import.meta.url))
let folder

before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-v3-')) })
after(() => rm(folder, { recursive: true, force: true }))

async function open(name, config) {
  const source = typeof config === 'string' ? config : join(folder, `${name}.json`)
  if (typeof config !== 'string') await writeFile(source, JSON.stringify(config))
  const { file } = await buildCockpit({ tier: 'v3', config: source, out: join(folder, `${name}.html`) })
  return openPage(file, { size: '1440x900' })
}

test('v3：示例配置的视图、选中和主题切换可用', async () => {
  const { page, errors, close } = await open('example', example)
  try {
    const start = await page.evaluate(() => ({ tier: cockpit.tier, views: cockpit.views, skills: cockpit.count('overview'), floors: cockpit.count('staff') }))
    assert.equal(start.tier, 'v3')
    assert.deepEqual(start.views, ['overview', 'staff', 'bots', 'library'])
    assert.equal(start.skills, 36)
    await page.evaluate(() => cockpit.show('overview', 0))
    await settle(page)
    assert.equal(await page.locator('#det-code').textContent(), 'S01')
    await page.evaluate(() => cockpit.show('library', 0))
    await settle(page)
    assert.equal(await page.evaluate(() => document.getElementById('view-kb').classList.contains('active')), true)
    await page.evaluate(() => cockpit.theme('light'))
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light')
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

test('v3：没有楼层时不出现数字员工和机器人入口', async () => {
  const { page, close } = await open('minimal', minimal())
  try {
    const views = await page.evaluate(() => cockpit.views)
    assert.deepEqual(views, ['overview', 'library'])
    assert.equal(await page.locator('#tab-agents').isHidden(), true)
    assert.equal(await page.locator('#tab-robots').isHidden(), true)
  } finally {
    await close()
  }
})

test('v3：回到楼层全景时收起成员详情', async () => {
  const { page, close } = await open('example-panorama', example)
  try {
    await page.evaluate(() => cockpit.show('staff', 0))
    await settle(page)
    assert.equal(await page.locator('#agents-detail-wrap').isHidden(), false)
    await page.evaluate(() => cockpit.theme('light'))
    await page.evaluate(() => cockpit.show('staff'))
    await settle(page)
    assert.equal(await page.locator('#agents-detail-wrap').isHidden(), true)
    assert.equal(await page.locator('#agents-team-wrap').isHidden(), false)
    await page.evaluate(() => cockpit.show('bots', 0))
    await settle(page)
    assert.equal(await page.locator('#robots-detail-wrap').isHidden(), false)
    await page.evaluate(() => cockpit.show('bots'))
    await settle(page)
    assert.equal(await page.locator('#robots-detail-wrap').isHidden(), true)
    assert.equal(await page.locator('#robots-team-wrap').isHidden(), false)
  } finally {
    await close()
  }
})

test('v3：中等配置按实际组数和单位数展示', async () => {
  const { page, close } = await open('medium', medium())
  try {
    assert.equal(await page.evaluate(() => cockpit.count('overview')), 15)
    assert.equal(await page.evaluate(() => cockpit.count('library')), 12)
    assert.equal(await page.locator('.domain-tile').count(), 4)
    await page.evaluate(() => cockpit.show('staff', 0))
    await settle(page)
    assert.equal(await page.locator('#tower-agents-root .unit-row').count() > 0, true)
  } finally {
    await close()
  }
})

import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildCockpit } from '../../scripts/build.mjs'
import { openPage, settle } from '../../scripts/browser.mjs'
import { loadConfig } from '../../scripts/config.mjs'

process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.HOME + '/Library/Caches/ms-playwright'
const example = fileURLToPath(new URL('../../config/example.json', import.meta.url))
let folder, html, data

before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-accept-'))
  data = await loadConfig(example)
  html = (await buildCockpit({ tier: 'v6', config: example, out: join(folder, 'example.html') })).file
})
after(() => rm(folder, { recursive: true, force: true }))

test('v6 分组、筛选、案例和知识库交互可用', async () => {
  const { page, errors, close } = await openPage(html)
  try {
    await settle(page)
    assert.equal(await page.locator('.place').count(), data.groups.length)
    assert.equal(await page.locator('#activity .cap b').innerText(), data.totals.calls.toLocaleString('en-US'))
    await page.locator('.place[data-group="0"]').click()
    await settle(page)
    assert.equal(await page.locator('.skillRows button').count(), data.groups[0] ? data.skills.filter(s => s.group === 0).length : 0)
    await page.locator('.skillRows button').first().click()
    await settle(page)
    assert.equal(await page.locator('.skillName h3').innerText(), data.skills.find(s => s.group === 0).short)
    await page.keyboard.press('Escape')
    await page.locator('#summary [data-status=warn]').click()
    await settle(page)
    assert.equal(await page.locator('.skillRows button').count(), data.totals.warn)
    await page.keyboard.press('1')
    await settle(page)
    await page.locator('[data-action=trace]').click()
    await settle(page)
    assert.equal(await page.locator('.skillRows [aria-pressed=true]').getAttribute('data-skill'), data.skills[data.cases[0].skill].id)
    await page.keyboard.press('2')
    await settle(page)
    assert.equal(await page.locator('.rank button').count(), data.units.length)
    await page.locator('.rank button').first().click()
    await settle(page)
    assert.match(await page.locator('#sheet').innerText(), /近 15 天/)
    await page.locator('[data-period=months]').click()
    await settle(page)
    assert.match(await page.locator('.bookDetail figure').innerText(), /12月/)
    await page.locator('[data-dimension=usage]').click()
    assert.equal(await page.locator('.distribution div').count(), data.dimensions.usage.labels.length)
    await page.locator('[data-doc="0"]').click()
    assert.match(await page.locator('#modal').innerText(), /引用次数/)
    await page.keyboard.press('Escape')
    await page.locator('#theme').click()
    assert.equal(await page.locator('body').getAttribute('class'), 'light')
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

test('v6 演示工具可模拟调用并还原', async () => {
  const { page, errors, close } = await openPage(html)
  try {
    await page.evaluate(() => cockpit.show('overview', 0))
    await settle(page)
    const before = await page.locator('.skillRows [aria-pressed=true] b').innerText()
    await page.locator('#tools').click()
    await page.locator('[data-tool=simulate]').click()
    await settle(page)
    const after = await page.locator('.skillRows [aria-pressed=true] b').innerText()
    assert.notEqual(after, before)
    await page.locator('#tools').click()
    await page.locator('[data-tool=reset]').click()
    await settle(page)
    assert.equal(await page.locator('#activity .cap b').innerText(), data.totals.calls.toLocaleString('en-US'))
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

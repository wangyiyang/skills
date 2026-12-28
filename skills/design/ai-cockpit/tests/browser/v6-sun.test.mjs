import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildCockpit } from '../../scripts/build.mjs'
import { openPage, settle } from '../../scripts/browser.mjs'

process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.HOME + '/Library/Caches/ms-playwright'
const example = fileURLToPath(new URL('../../config/example.json', import.meta.url))
let folder, html

before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-sunui-'))
  html = (await buildCockpit({ tier: 'v6', config: example, out: join(folder, 'example.html') })).file
})
after(() => rm(folder, { recursive: true, force: true }))

test('v6 日照面板可预览、还原并保持在屏幕内', async () => {
  const { page, errors, close } = await openPage(html, { reduced: false })
  try {
    await page.locator('#sunToggle').click()
    await settle(page)
    assert.equal(await page.locator('#sunPanel').isVisible(), true)
    assert.match(await page.locator('#sunPanel h2').innerText(), /北京日照/)
    const live = await page.locator('#sunToggle time').innerText()
    await page.locator('#sunOptions button').nth(1).click()
    await page.waitForTimeout(600)
    assert.match(await page.locator('#sunToggle').innerText(), /预览/)
    assert.notEqual(await page.locator('#sunToggle time').innerText(), live)
    await page.locator('#sunLive').click()
    await settle(page)
    assert.doesNotMatch(await page.locator('#sunToggle').innerText(), /预览/)
    await page.locator('#sunMinute').focus()
    await page.keyboard.press('Home')
    assert.equal(await page.locator('#sunMinute').inputValue(), '0')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#sunPanel').isVisible(), false)
    for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(size)
      await page.locator('#sunToggle').click()
      await settle(page)
      const fit = await page.evaluate(() => {
        const panel = document.querySelector('#sunPanel').getBoundingClientRect()
        return panel.right <= innerWidth && panel.bottom <= innerHeight
          && panel.top >= document.querySelector('#summary').getBoundingClientRect().bottom
      })
      assert.ok(fit, '日照面板超出屏幕')
      await page.locator('#sunClose').click()
    }
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

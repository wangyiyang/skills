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
  folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-space-'))
  data = await loadConfig(example)
  html = (await buildCockpit({ tier: 'v6', config: example, out: join(folder, 'example.html') })).file
})
after(() => rm(folder, { recursive: true, force: true }))

async function tip(page, selector) {
  return page.locator(selector).first().evaluate(node => {
    const r = node.getBoundingClientRect(), stick = node.querySelector('i')
    const transform = new DOMMatrixReadOnly(getComputedStyle(stick).transform)
    return { x: r.x + r.width / 2 + transform.a * stick.offsetWidth, y: r.y + r.height / 2 + transform.b * stick.offsetWidth }
  })
}

test('v6 点击场景节点和书架能选中对应项', async () => {
  const { page, errors, close } = await openPage(html)
  try {
    await page.evaluate(() => cockpit.show('overview'))
    await settle(page)
    await page.locator('.place[data-group="0"]').click()
    await settle(page)
    const id = data.skills.find(skill => skill.group === 0).id
    const gem = await tip(page, `.marker[data-skill="${id}"]`)
    await page.mouse.click(gem.x, gem.y)
    await settle(page)
    assert.equal(await page.locator('.skillRows [aria-pressed=true]').getAttribute('data-skill'), id)
    await page.evaluate(() => cockpit.show('library'))
    await settle(page)
    const book = await tip(page, '.bookLabel:visible')
    await page.mouse.click(book.x, book.y + 80)
    await settle(page)
    assert.ok(await page.locator('#unitLabels [aria-pressed=true]').count())
    await page.mouse.move(520, 540)
    await page.mouse.down()
    await page.mouse.move(610, 520, { steps: 6 })
    await page.mouse.up()
    await page.mouse.wheel(0, -160)
    await page.locator('#tools').click()
    await page.locator('[data-tool=center]').click()
    await settle(page)
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

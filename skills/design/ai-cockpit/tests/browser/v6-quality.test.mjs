import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildCockpit } from '../../scripts/build.mjs'
import { openPage, settle } from '../../scripts/browser.mjs'
import { qualityController } from '../../templates/v6/src/quality.js'

process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.HOME + '/Library/Caches/ms-playwright'
const example = fileURLToPath(new URL('../../config/example.json', import.meta.url))
let folder, html

before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cockpit-v6-quality-'))
  html = (await buildCockpit({ tier: 'v6', config: example, out: join(folder, 'example.html') })).file
})
after(() => rm(folder, { recursive: true, force: true }))

test('v6 低帧率先关多重采样再降分辨率，恢复后回到满档', () => {
  const policy = qualityController()
  const frames = (n, dt) => { for (let i = 0; i < n; i++) policy.observe(dt) }
  frames(90, 1 / 30)
  policy.observe(.2)
  frames(90, 1 / 60)
  assert.ok(policy.multisample)
  frames(105, 1 / 20)
  assert.equal(policy.scale, .68)
  assert.ok(!policy.multisample)
  frames(1140, 1 / 60)
  assert.ok(policy.multisample && policy.scale === 1)
})

test('v6 页面能创建 WebGL2 画布', async () => {
  const { page, errors, close } = await openPage(html)
  try {
    await settle(page)
    const info = await page.evaluate(() => {
      const scene = document.querySelector('#scene')
      return { width: scene.width, webgl: Boolean(scene.getContext('webgl2')) }
    })
    assert.ok(info.width > 0)
    assert.equal(info.webgl, true)
    assert.deepEqual(errors, [])
  } finally {
    await close()
  }
})

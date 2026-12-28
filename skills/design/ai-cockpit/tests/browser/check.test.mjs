import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { TIERS, buildCockpit } from '../../scripts/build.mjs'
import { check } from '../../scripts/check.mjs'
import { longest, medium, minimal } from '../fixtures.mjs'

const example = fileURLToPath(new URL('../../config/example.json', import.meta.url))
let folder

before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-check-')) })
after(() => rm(folder, { recursive: true, force: true }))

for (const tier of TIERS) {
  test(`${tier}：示例配置通过全部浏览器和分辨率`, async () => {
    const { file } = await buildCockpit({ tier, config: example, out: join(folder, `example-${tier}.html`) })
    assert.deepEqual((await check({ html: file })).problems, [])
  })

  for (const [name, config] of Object.entries({ minimal: minimal(), medium: medium(), longest: longest() })) {
    test(`${tier}：${name} 配置在最小分辨率下没有截断和遮挡`, async () => {
      const source = join(folder, `${name}.json`)
      await writeFile(source, JSON.stringify(config))
      const { file } = await buildCockpit({ tier, config: source, out: join(folder, `${name}-${tier}.html`) })
      assert.deepEqual((await check({ html: file, engine: 'chromium', size: '1280x720' })).problems, [])
    })
  }
}

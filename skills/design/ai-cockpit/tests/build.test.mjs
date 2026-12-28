import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { TIERS, buildCockpit } from '../scripts/build.mjs'
import { longest, medium, minimal } from './fixtures.mjs'

const example = fileURLToPath(new URL('../config/example.json', import.meta.url))
const LIMIT_KB = { v3: 500, v5: 512, v6: 3300 }
let folder

before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-build-')) })
after(() => rm(folder, { recursive: true, force: true }))

async function render(tier, name, config) {
  const file = join(folder, `${name}.json`)
  await writeFile(file, typeof config === 'string' ? config : JSON.stringify(config))
  const built = await buildCockpit({ tier, config: file, out: join(folder, `${name}-${tier}.html`) })
  return { ...built, html: await readFile(built.file, 'utf8') }
}

for (const tier of TIERS) {
  test(`${tier}：四种配置都能构建成自包含的单个文件`, async () => {
    const configs = { example: await readFile(example, 'utf8'), minimal: minimal(), medium: medium(), longest: longest() }
    for (const [name, config] of Object.entries(configs)) {
      const { html, kilobytes } = await render(tier, name, config)
      const { brand } = typeof config === 'string' ? JSON.parse(config) : config
      assert.ok(html.includes(`<title>${brand.title}`), `${name} 的标题没有写入`)
      if (name !== 'longest') assert.ok(kilobytes < LIMIT_KB[tier], `${name} 有 ${kilobytes}KB，超过 ${LIMIT_KB[tier]}KB`)
      const page = html.replace(/<script>[\s\S]*<\/script>/g, '')
      assert.doesNotMatch(page, /\{\{|@@\w/, `${name} 有未替换的占位`)
      assert.doesNotMatch(page, /<(?:script|link|img|iframe)[^>]+(?:src|href)=["'](?!data:|#)/, `${name} 引用了外部文件`)
      assert.doesNotMatch(page, /@import|url\(["']?https?:/, `${name} 的样式引用了外部地址`)
    }
  })

  test(`${tier}：换了公司和主题词，页面不留示例公司的内容`, async () => {
    const { html } = await render(tier, 'other', medium())
    const sample = JSON.parse(await readFile(example, 'utf8'))
    for (const text of [sample.brand.company, sample.units[0].name, sample.groups[0].name, sample.cases[0].title]) {
      assert.ok(!html.includes(text), `还留着「${text}」`)
    }
  })
}

test('参数不对时说明怎么改', async () => {
  await assert.rejects(buildCockpit({ tier: 'v4', config: example }), /--tier 应为 v3、v5、v6 之一/)
  await assert.rejects(buildCockpit({ tier: 'v3' }), /--config/)
})

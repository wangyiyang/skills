// 用法：node scripts/shoot.mjs --html <页面> [--out <目录>] [--size 1440x900]
// 每个视图拍全景和选中一项两张，深浅主题各一套。
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { openPage } from './browser.mjs'

const OPENING = 5200, MOVING = 3400
const THEMES = ['dark', 'light']

export async function shoot({ html, out = 'shots', size = '1440x900' }) {
  if (!html) throw Error('请用 --html 指定页面')
  const folder = resolve(out)
  await mkdir(folder, { recursive: true })
  const { page, errors, close } = await openPage(html, { size, reduced: false })
  const files = []
  try {
    const { tier, views } = await page.evaluate(() => ({ tier: cockpit.tier, views: cockpit.views }))
    await page.waitForTimeout(OPENING)
    for (const theme of THEMES) {
      await page.evaluate(name => cockpit.theme(name), theme)
      for (const view of views) {
        for (const [state, index] of [['', undefined], ['-detail', 0]]) {
          await page.evaluate(([name, item]) => cockpit.show(name, item), [view, index])
          await page.waitForTimeout(MOVING)
          const file = join(folder, `${tier}-${view}${state}-${theme}.png`)
          await page.screenshot({ path: file })
          files.push(file)
        }
      }
    }
  } finally {
    await close()
  }
  if (errors.length) throw Error(`拍摄时页面有报错：\n- ${[...new Set(errors)].join('\n- ')}`)
  return files
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { html: { type: 'string' }, out: { type: 'string' }, size: { type: 'string' } } })
  try {
    const files = await shoot(values)
    console.log(`已拍 ${files.length} 张：\n${files.join('\n')}`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

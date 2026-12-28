// 用法：node scripts/check.mjs --html <页面> [--engine chromium|webkit] [--size 1280x720]
// 断网打开页面，逐个查看每个视图、每项技能、每个楼层和每个单位，列出显示和操作问题。
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ENGINES, SIZES, inspect, openPage, settle } from './browser.mjs'

const THEMES = ['dark', 'light']

// 深色主题查全部明细，浅色主题查各视图的全景和第一项
async function visit(page, found, place) {
  const views = await page.evaluate(() => cockpit.views.map(view => [view, cockpit.count(view)]))
  let screens = 0
  for (const theme of THEMES) {
    await page.evaluate(name => cockpit.theme(name), theme)
    for (const [view, count] of views) {
      const items = theme === 'dark' ? count : Math.min(1, count)
      for (let index = -1; index < items; index++) {
        await page.evaluate(([name, item]) => cockpit.show(name, item < 0 ? undefined : item), [view, index])
        await settle(page)
        screens++
        for (const problem of await page.evaluate(inspect)) {
          if (!found.has(problem)) found.set(problem, `${place} ${theme} ${view}${index < 0 ? '' : ' 第 ' + (index + 1) + ' 项'}`)
        }
      }
    }
  }
  return screens
}

// 会议室电脑可能禁用图形加速，页面仍要能打开并操作
async function visitWithoutGpu(html, found) {
  const { page, errors, close } = await openPage(html, { size: SIZES[0], args: ['--disable-webgl', '--disable-webgl2'] })
  try {
    await settle(page)
    const buttons = await page.locator('button:visible').count()
    if (buttons < 4) found.set('关闭图形加速后没有可操作的内容', '无图形加速')
    for (const error of errors) if (!/WebGL/i.test(error)) found.set(error, '无图形加速')
  } finally {
    await close()
  }
}

export async function check({ html, engine, size }) {
  if (!html) throw Error('请用 --html 指定页面')
  const found = new Map()
  let screens = 0
  for (const name of engine ? [engine] : Object.keys(ENGINES)) {
    for (const resolution of size ? [size] : SIZES) {
      const { page, errors, close } = await openPage(html, { engine: name, size: resolution })
      try {
        screens += await visit(page, found, `${name} ${resolution}`)
        for (const error of errors) if (!found.has(error)) found.set(error, `${name} ${resolution}`)
      } finally {
        await close()
      }
    }
  }
  if (engine !== 'webkit') await visitWithoutGpu(html, found)
  return { screens, problems: [...found].map(([problem, place]) => `${problem}  ← ${place}`) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { html: { type: 'string' }, engine: { type: 'string' }, size: { type: 'string' } } })
  try {
    const { screens, problems } = await check(values)
    if (problems.length) {
      console.error(`查看了 ${screens} 个画面，发现 ${problems.length} 个问题：\n- ${problems.join('\n- ')}`)
      process.exitCode = 1
    } else {
      console.log(`查看了 ${screens} 个画面，没有报错、外部请求、文字截断或被挡住的按钮`)
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

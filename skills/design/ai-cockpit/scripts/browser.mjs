// 打开构建好的页面，收集报错和外部请求，检查文字与按钮是否可用。
import { chromium, webkit } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const ENGINES = { chromium, webkit }
export const SIZES = ['1280x720', '1440x900', '1920x1080']

export function parseSize(text) {
  const match = /^(\d{3,5})x(\d{3,5})$/.exec(text)
  if (!match) throw Error(`分辨率应写成 1440x900，现为 ${text}`)
  return { width: Number(match[1]), height: Number(match[2]) }
}

// 只允许页面自身和内嵌资源，其余请求都算问题
function watch(page, address) {
  const errors = []
  page.on('pageerror', error => errors.push(`脚本报错：${error.message}`))
  page.on('console', message => { if (message.type() === 'error') errors.push(`控制台报错：${message.text().slice(0, 400)}`) })
  page.on('request', request => {
    const url = request.url()
    if (url !== address && !/^(data|blob):/.test(url)) errors.push(`请求了页面以外的资源：${url.slice(0, 160)}`)
  })
  return errors
}

export async function openPage(file, { engine = 'chromium', size = '1440x900', reduced = true, args = [] } = {}) {
  if (!ENGINES[engine]) throw Error(`浏览器应为 ${Object.keys(ENGINES).join('、')} 之一，现为 ${engine}`)
  const address = pathToFileURL(resolve(file)).href
  const chrome = engine === 'chromium'
  const browser = await ENGINES[engine].launch(chrome ? { channel: 'chromium', args } : {})
  try {
    // WebKit 在断网模式下打不开本地文件，两种浏览器都另外拦截网络请求
    const page = await browser.newPage({ viewport: parseSize(size), offline: chrome, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    await page.route(/^https?:/, route => route.abort())
    const errors = watch(page, address)
    await page.goto(address)
    await page.waitForFunction(() => window.cockpit, null, { timeout: 15000 }).catch(() => {
      throw Error(`页面没有正常启动。${errors.join('；') || '找不到 window.cockpit'}`)
    })
    return { page, errors, close: () => browser.close() }
  } catch (error) {
    await browser.close()
    throw error
  }
}

export const settle = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

// 在页面里运行，返回当前画面的问题
export function inspect() {
  const problems = new Set()
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })
  const describe = (el, text) => `「${(text || el.getAttribute('aria-label') || el.title || el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24)}」（${el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList[0] ? '.' + el.classList[0] : '')}）`
  const styles = new Map()
  const style = el => styles.get(el) ?? styles.set(el, getComputedStyle(el)).get(el)
  const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }

  // 逐级求可见范围；遇到滚动区域时，该方向不再要求全部露出
  function bounds(el) {
    const area = { ...screen, scrollX: false, scrollY: false }
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      const { overflowX, overflowY, position } = style(node)
      const box = node.getBoundingClientRect()
      if (overflowX !== 'visible') {
        if (/auto|scroll/.test(overflowX) && node.scrollWidth > node.clientWidth + 1) area.scrollX = true
        if (!area.scrollX) { area.left = Math.max(area.left, box.left); area.right = Math.min(area.right, box.right) }
      }
      if (overflowY !== 'visible') {
        if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight + 1) area.scrollY = true
        if (!area.scrollY) { area.top = Math.max(area.top, box.top); area.bottom = Math.min(area.bottom, box.bottom) }
      }
      if (position === 'fixed') break
    }
    return area
  }

  const texts = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode, el = node.parentElement, text = node.data.trim()
    if (!text || el.closest('script, style, svg, option, [aria-hidden=true]') || !shown(el)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const box = range.getBoundingClientRect()
    if (box.width < 1 || box.height < 1) continue
    const area = bounds(el)
    const outX = !area.scrollX && (box.left < area.left - 2 || box.right > area.right + 2)
    const outY = !area.scrollY && (box.top < area.top - 3 || box.bottom > area.bottom + 3)
    const explained = style(el).textOverflow === 'ellipsis' && el.closest('[title]')
    if ((outX && !explained) || outY) problems.add(`文字显示不全 ${describe(el, text)}`)
    const size = parseFloat(style(el).fontSize)
    if (size < 11.95) problems.add(`字号只有 ${Number(size.toFixed(1))}px ${describe(el, text)}`)
    // 省略号截断后，Range 仍给出完整字宽；重叠只按裁切后看得见的部分算
    const visible = {
      left: Math.max(box.left, area.left),
      right: Math.min(box.right, area.right),
      top: Math.max(box.top, area.top),
      bottom: Math.min(box.bottom, area.bottom)
    }
    if (visible.right - visible.left > 1 && visible.bottom - visible.top > 1 && !area.scrollX && !area.scrollY) {
      texts.push({ el, text, box: visible })
    }
  }

  texts.forEach((a, i) => texts.slice(i + 1).forEach(b => {
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) return
    const width = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
    const height = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
    if (width > 3 && height > 4) problems.add(`文字重叠 ${describe(a.el, a.text)} 与 ${describe(b.el, b.text)}`)
  }))

  for (const el of document.querySelectorAll('button, select, a[href], input, [role=button]')) {
    if (!shown(el) || el.disabled || style(el).pointerEvents === 'none' || el.closest('[aria-hidden=true]')) continue
    const box = el.getBoundingClientRect(), area = bounds(el)
    const x = box.left + box.width / 2, y = box.top + box.height / 2
    if (box.width < 1 || box.height < 1) continue
    if (area.scrollX || area.scrollY ? false : x < area.left || x > area.right || y < area.top || y > area.bottom) {
      problems.add(`按钮在画面外 ${describe(el)}`)
      continue
    }
    const hit = document.elementFromPoint(x, y)
    if (hit && !el.contains(hit) && !hit.contains(el)) {
      const clipped = [...document.querySelectorAll('*')].some(node => node !== el && node.contains(el) && /auto|scroll/.test(style(node).overflowY + style(node).overflowX)
        && (y < node.getBoundingClientRect().top || y > node.getBoundingClientRect().bottom || x < node.getBoundingClientRect().left || x > node.getBoundingClientRect().right))
      if (!clipped) problems.add(`按钮被 ${describe(hit)} 挡住 ${describe(el)}`)
    }
  }
  if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) problems.add('页面出现滚动条，应正好铺满一屏')
  return [...problems]
}

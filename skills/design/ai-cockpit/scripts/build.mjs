// 用法：node scripts/build.mjs --tier v3|v5|v6 --config <配置文件> [--out <输出文件>]
import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { loadConfig } from './config.mjs'

export const TIERS = ['v3', 'v5', 'v6']
const root = fileURLToPath(new URL('../', import.meta.url))
const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

async function bundle(entry, options) {
  const result = await build({ entryPoints: [entry], bundle: true, minify: true, write: false, logLevel: 'silent', ...options })
  return result.outputFiles[0].text
}

// {{brand.title}} 取数据字段并转义；@@css、@@js、@@license 填构建产物
function fill(template, data, assets) {
  const filled = template.replace(/\{\{([\w.]+)\}\}/g, (_, path) => {
    const value = path.split('.').reduce((node, key) => node?.[key], data)
    if (value === undefined || value === null || typeof value === 'object') throw Error(`模板占位 {{${path}}} 没有对应的数据`)
    return String(value).replace(/[&<>"]/g, ch => escapes[ch])
  })
  return filled.replace(/@@(\w+)/g, (_, name) => {
    if (assets[name] === undefined) throw Error(`模板占位 @@${name} 没有对应的产物`)
    return assets[name]
  })
}

export async function buildCockpit({ tier, config, out }) {
  if (!TIERS.includes(tier)) throw Error(`--tier 应为 ${TIERS.join('、')} 之一`)
  if (!config) throw Error('请用 --config 指定配置文件')
  const data = await loadConfig(config)
  if (tier !== 'v3') data.floors = { staff: [], bots: [] } // 只有 v3 有楼层，页面里不带用不到的数据
  const folder = resolve(root, 'templates', tier)
  const [template, js, css, license] = await Promise.all([
    readFile(resolve(folder, 'template.html'), 'utf8'),
    bundle(resolve(folder, 'src/main.js'), { format: 'iife', target: 'es2020', loader: { '.hdr': 'binary' }, define: { COCKPIT_DATA: JSON.stringify(data) } }),
    bundle(resolve(folder, 'src/style.css')),
    tier === 'v6' ? readFile(resolve(root, 'node_modules/three/LICENSE'), 'utf8') : ''
  ])
  const html = fill(template, data, { css, license, js: js.replace(/<\/script/gi, '<\\/script') })
  const target = resolve(out ?? config.replace(/\.json$/, '') + `-${tier}.html`)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, html)
  return { file: target, kilobytes: Math.round(Buffer.byteLength(html) / 1024) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { tier: { type: 'string' }, config: { type: 'string' }, out: { type: 'string' } } })
  try {
    const { file, kilobytes } = await buildCockpit(values)
    console.log(`已生成 ${file}（${kilobytes}KB）`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

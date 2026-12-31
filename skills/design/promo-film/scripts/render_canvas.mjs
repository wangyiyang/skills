import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'

const usage = '用法：node render_canvas.mjs motion.html OUTPUT.mp4 --start 0 --end 2 --fps 60'
const mime = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', css: 'text/css', wasm: 'application/wasm',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml',
  webp: 'image/webp', gif: 'image/gif', woff2: 'font/woff2', woff: 'font/woff',
  ttf: 'font/ttf', otf: 'font/otf',
}

function frameNumber(seconds, fps) {
  const frame = Number(seconds) * fps
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(seconds) || !Number.isSafeInteger(Math.round(frame))) {
    throw Error('起止时间必须为非负秒数')
  }
  if (Math.abs(frame - Math.round(frame)) > 1e-6) throw Error('起止时间必须对齐到整帧')
  return Math.round(frame)
}

function parseOptions() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { start: { type: 'string' }, end: { type: 'string' }, fps: { type: 'string' } },
  })
  if (positionals.length !== 2 || Object.keys(values).length !== 3) throw Error(usage)
  const [input, output] = positionals.map(file => path.resolve(file))
  if (!/\.html$/i.test(input) || !/\.mp4$/i.test(output)) throw Error(usage)
  if (!fs.statSync(input, { throwIfNoEntry: false })?.isFile()) throw Error('找不到入口文件 ' + input)
  if (fs.lstatSync(output, { throwIfNoEntry: false })) throw Error('拒绝覆盖已有文件 ' + output)
  const fps = Number(values.fps)
  if (!Number.isSafeInteger(fps) || fps <= 0) throw Error('帧率必须为正整数')
  const first = frameNumber(values.start, fps)
  const count = frameNumber(values.end, fps) - first
  if (count <= 0) throw Error('结束时间必须晚于开始时间')
  return { input, output, timing: { first, count, fps } }
}

function serveProject(root) {
  return createServer((req, res) => {
    try {
      if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + req.socket.localPort) {
        return res.writeHead(403).end()
      }
      const name = decodeURIComponent(req.url.split('?')[0])
      if (name === '/favicon.ico') return res.writeHead(204).end()
      const file = fs.realpathSync(path.resolve(root, '.' + name))
      const type = mime[path.extname(file).slice(1).toLowerCase()]
      if (!file.startsWith(root + path.sep) || typeof type !== 'string' || !fs.statSync(file).isFile()) {
        return res.writeHead(404).end()
      }
      res.setHeader('Content-Type', type)
      fs.createReadStream(file).on('error', error => res.destroy(error)).pipe(res)
    } catch (error) {
      if (error.code === 'ENOENT') return res.writeHead(404).end()
      console.error('读取工程资源失败：', error.message)
      res.writeHead(400).end()
    }
  })
}

async function launchChrome() {
  const require = createRequire(path.resolve('package.json'))
  let chromium
  try {
    chromium = require('playwright').chromium
  } catch (error) {
    throw Error('请从已安装 playwright 的工程根目录执行。' + error.message)
  }
  const executablePath = process.env.CHROME_PATH
  const options = {headless:true, args:['--enable-gpu','--disable-background-timer-throttling',
    '--disable-renderer-backgrounding']}
  if (executablePath) return chromium.launch({...options, executablePath})
  const messages = []
  for (const variant of [{channel:'chrome'}, {channel:'msedge'}, {}]) {
    try { return await chromium.launch({...options, ...variant}) }
    catch(error) { messages.push(error.message.split('\n')[0]) }
  }
  throw Error('找不到可用的浏览器，请设置 CHROME_PATH。' + messages.join(' | '))
}

// 由 Playwright 在页面中执行，时间线使用绝对帧号，视频时间戳从零开始。
async function encodeFrames({ first, count, fps }) {
  const canvas = window.finalCanvas
  if (!(canvas instanceof HTMLCanvasElement) || typeof window.drawFrame !== 'function') {
    throw Error('页面须提供 window.finalCanvas 和 window.drawFrame(t)')
  }
  const { width, height } = canvas
  if (!width || !height || width % 2 || height % 2) throw Error('画布宽高必须为正偶数')
  if (window.__useFFmpeg || !window.VideoEncoder) return window.encodeImages(first, count, fps)
  const config = {
    codec: width * height > 1920 * 1080 || fps > 60 ? 'avc1.640034' : 'avc1.64002a',
    width, height, bitrate: 20500000, framerate: fps, latencyMode: 'realtime', avc: { format: 'annexb' },
  }
  if (!(await VideoEncoder.isConfigSupported(config)).supported) return window.encodeImages(first, count, fps)
  const pending = []
  let failure, written = 0
  const encoder = new VideoEncoder({
    output(chunk) {
      const bytes = new Uint8Array(chunk.byteLength)
      chunk.copyTo(bytes)
      pending.push(window.writeChunk(window.encodeBytes(bytes)).catch(error => { failure = error }))
      written++
    },
    error(error) { failure = error },
  })
  encoder.configure(config)
  const timestamp = i => Math.round(i * 1e6 / fps)
  for (let i = 0; i < count; i++) {
    if (failure) throw failure
    await window.drawFrame((first + i) / fps)
    const frame = new VideoFrame(canvas, { timestamp: timestamp(i), duration: timestamp(i + 1) - timestamp(i) })
    try {
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 })
    } finally {
      frame.close()
    }
    if (encoder.encodeQueueSize > 5) {
      await new Promise(resolve => encoder.addEventListener('dequeue', resolve, { once: true }))
    }
    if (pending.length >= 30) await Promise.all(pending.splice(0))
  }
  await encoder.flush()
  await Promise.all(pending)
  encoder.close()
  if (failure) throw failure
  if (written !== count) throw Error(`编码帧数异常：收到 ${written} 帧，预期 ${count} 帧`)
  return { width, height }
}

function encodeBytes(bytes){
  if(bytes.toBase64)return bytes.toBase64()
  let chars=''
  for(let i=0;i<bytes.length;i+=16384)chars+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(chars)
}

async function encodeImages(first,count,fps) {
  const canvas = window.finalCanvas
  for(let i=0;i<count;i++){
    await window.drawFrame((first+i)/fps)
    await window.writeChunk(canvas.toDataURL('image/jpeg', .985).split(',')[1])
  }
  return {width: canvas.width, height: canvas.height, jpeg:true}
}

async function render(input, timing, raw) {
  const server = serveProject(fs.realpathSync(path.dirname(input)))
  let browser, fd
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + server.address().port
    browser = await launchChrome()
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('requestfailed', req => errors.push('资源加载失败 ' + req.url()))
    page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()) })
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
    await page.addInitScript(() => { window.__recording = window.__seekRender = true })
    await page.addInitScript(enabled => { window.__useFFmpeg=enabled },process.env.FILM_ENCODER==='ffmpeg')
    await page.addInitScript({content:'window.encodeBytes = '+encodeBytes.toString()})
    await page.addInitScript({content:'window.encodeImages = '+encodeImages.toString()})
    await page.goto(origin + '/' + encodeURIComponent(path.basename(input)))
    await page.waitForFunction(() => window.filmReady === true).catch(error => {
      throw Error('页面未就绪，请检查 window.filmReady 和资源。' + (errors.join('\n') || error.message))
    })
    if (errors.length) throw Error(errors.join('\n'))
    await page.evaluate(async () => { await document.fonts.ready })
    fd = fs.openSync(raw, 'wx')
    await page.exposeFunction('writeChunk', base64 => fs.writeFileSync(fd, Buffer.from(base64, 'base64')))
    const size = await page.evaluate(encodeFrames, timing)
    if (errors.length) throw Error(errors.join('\n'))
    return size
  } finally {
    if (fd !== undefined) fs.closeSync(fd)
    server.close()
    await browser?.close()
  }
}

async function main() {
  const { input, output, timing } = parseOptions()
  const { fps, count } = timing
  fs.mkdirSync(path.dirname(output), { recursive: true })
  const temp = fs.mkdtempSync(path.join(path.dirname(output), '.canvas-'))
  try {
    const raw = path.join(temp, 'frames.h264')
    const video = path.join(temp, 'video.mp4')
    const { width, height, jpeg } = await render(input, timing, raw)
    // 裸 H.264 的解复用器默认按 25 fps 估算末帧，短片必须显式指定输入帧率。
    const scale = String(fps * 1000)
    if (jpeg) {
      execFileSync('ffmpeg',['-n','-v','error','-f','mjpeg','-framerate',String(fps),'-i',raw,
        '-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',video],
        {stdio:'inherit'})
    } else execFileSync('ffmpeg', [
      '-n', '-v', 'error', '-fflags', '+genpts', '-framerate', String(fps), '-r', String(fps), '-i', raw,
      '-c:v', 'copy', '-movie_timescale', scale, '-video_track_timescale', scale, '-movflags', '+faststart', video,
    ], { stdio: 'inherit' })
    // 完成封装后再发布，渲染期间若出现同名文件，独占复制会以 EEXIST 失败。
    fs.copyFileSync(video, output, fs.constants.COPYFILE_EXCL)
    console.log(`已生成 ${output}（${width}×${height}，${fps} fps，${count} 帧，${count / fps} 秒，无声）`)
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
}

main().catch(error => {
  console.error('渲染失败：', error.message)
  process.exitCode = 1
})

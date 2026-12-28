import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { compute, loadConfig } from '../scripts/config.mjs'
import { validate } from '../scripts/validate.mjs'
import { longest, medium, minimal } from './fixtures.mjs'

const example = fileURLToPath(new URL('../config/example.json', import.meta.url))
const add = (rows, key) => Number(rows.reduce((sum, row) => sum + row[key], 0).toFixed(4))
let folder

before(async () => { folder = await mkdtemp(join(tmpdir(), 'cockpit-config-')) })
after(() => rm(folder, { recursive: true, force: true }))

async function save(name, content) {
  const file = join(folder, name)
  await writeFile(file, typeof content === 'string' || Buffer.isBuffer(content) ? content : JSON.stringify(content))
  return file
}

test('示例和三种边界配置都能通过校验', async () => {
  assert.deepEqual(validate(JSON.parse(await readFile(example, 'utf8'))), [])
  for (const make of [minimal, medium, longest]) assert.deepEqual(validate(make()), [], make.name)
})

test('合计由明细算出，页面不必另填', async () => {
  const data = await loadConfig(example)
  assert.equal(data.totals.skills, 36)
  assert.equal(data.totals.ok + data.totals.busy + data.totals.warn, 36)
  assert.equal(data.totals.calls, add(data.skills, 'calls'))
  assert.equal(data.totals.gb, add(data.units, 'gb'))
  assert.equal(data.totals.docs, add(data.units, 'docs'))
  assert.equal(data.totals.maxGb, Math.max(...data.units.map(unit => unit.gb)))
  assert.equal(data.totals.bots, add(data.bots, 'total'))
  assert.equal(data.categories.reduce((sum, { count }) => sum + count, 0), data.units.length)
})

test('示例数据前后对得上', async () => {
  const { trend, totals, floors, staff, bots, skills } = await loadConfig(example)
  assert.equal(trend.days.at(-1).gb, totals.todayGb)
  assert.equal(trend.days.at(-1).items, totals.items)
  assert.equal(trend.months.at(-1).items, totals.items)
  for (const [rows, group] of [[floors.staff, staff], [floors.bots, bots[0]]]) {
    const members = rows.flatMap(floor => floor.members)
    const idle = members.filter(member => member.status === 'idle').length
    assert.equal(members.length, group.total)
    assert.equal(members.length - idle, group.online)
  }
  for (const skill of skills) assert.equal(skill.sources.reduce((a, b) => a + b, 0), 100, skill.id)
})

test('成功率和耗时按调用量加权', () => {
  const config = minimal()
  Object.assign(config.groups[0].skills[0], { calls: 300, rate: 100, ms: 1000 })
  Object.assign(config.groups[1].skills[0], { calls: 100, rate: 96, ms: 600 })
  const { totals } = compute(config, '')
  assert.equal(totals.rate, 99)
  assert.equal(totals.ms, 900)
})

test('没填动态和案例时由技能推出，不编造执行者', () => {
  const config = medium()
  const { activity, cases, skills } = compute(config, '')
  const owners = new Set(skills.map(skill => skill.owner))
  assert.ok(activity.length > 0 && activity.every(event => owners.has(event.actor)))
  assert.equal(skills[cases[0].skill].status, 'warn')
  assert.ok(cases.every(item => item.result === skills[item.skill].summary && !item.question))
})

test('选填项缺失时给空值，不给假数字', () => {
  const data = compute(minimal(), '')
  assert.deepEqual([data.categories, data.trend.days, data.floors.staff, data.floors.bots], [[], [], [], []])
  assert.deepEqual([data.metrics, data.dimensions], [{}, {}])
  assert.equal(data.totals.hasToday, false)
  assert.equal(data.skills[0].sources, null)
  assert.equal(data.demo.badge, '演示数据')
})

test('有多处问题时一次列全，并写明字段', async () => {
  const config = medium()
  config.brand.topic = 'hub'
  config.staff.online = config.staff.total + 1
  config.groups[0].skills[1].status = 'good'
  config.groups[0].skills[2].id = config.groups[0].skills[1].id
  config.units[0].gb = '40'
  config.units[1].category = '第三类'
  config.units[2].mix.domain = [90, 30, 20, 10]
  config.extra = true
  const file = await save('bad.json', config)
  await assert.rejects(loadConfig(file), error => {
    for (const path of ['brand.topic', 'staff.online', 'groups[0].skills[1].status', 'groups[0].skills[2].id', 'units[0].gb', 'units[2].mix.domain', '配置.extra']) {
      assert.ok(error.message.includes(path), `应指出 ${path}：\n${error.message}`)
    }
    return true
  })
})

test('数量超出上限时提示合并', () => {
  const config = longest()
  config.groups.push(config.groups[0])
  config.units.push(config.units[0])
  config.groups[1].skills.push({ ...config.groups[1].skills[0], id: 'NEW' })
  const problems = validate(config).join('\n')
  assert.match(problems, /groups：最多 6 项，现有 7 项。超出时请合并/)
  assert.match(problems, /groups\[1\]\.skills：最多 6 项/)
  assert.match(problems, /units：最多 20 项，现有 21 项/)
})

test('文字里不能带标签、引号和实体', () => {
  for (const name of ['<b>客服</b>', '客服"部"', '客服&amp;', '客服\n部']) {
    const config = minimal()
    config.units[0].name = name
    assert.match(validate(config).join('\n'), /units\[0\]\.name：不能包含/, name)
  }
})

test('动态、案例和占比的引用要存在', () => {
  const config = medium()
  config.activity = [{ actor: '数字员工', skill: 'NONE', seconds: 1, status: 'ok' }]
  config.cases = [{ skill: 'M1', title: '标题', result: '结论', question: '只有问题' }]
  config.units[0].mix.usage = [50, 30, 20]
  const problems = validate(config).join('\n')
  assert.match(problems, /activity\[0\]\.skill：没有编号为 NONE 的技能/)
  assert.match(problems, /cases\[0\]：question 和 advice 要么都填/)
  config.groups[0].skills[0].question = '只有问题'
  assert.match(validate(config).join('\n'), /skills\[0\]：question 和 advice 要么都填/)
  assert.match(problems, /units\[0\]\.mix\.usage：请先在 dimensions\.usage/)
})

test('不是合法 JSON 时说明原因', async () => {
  await assert.rejects(loadConfig(await save('broken.json', '{ "brand": ')), /不是合法的 JSON/)
})

test('徽标转成内嵌图片，缺失、过大或格式不对时报错', async () => {
  const config = minimal()
  const placeholder = await loadConfig(await save('plain.json', config))
  assert.match(placeholder.brand.logo, /^data:image\/svg\+xml;base64,/)

  await save('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')
  config.brand.logo = 'logo.svg'
  assert.match((await loadConfig(await save('logo.json', config))).brand.logo, /^data:image\/svg\+xml;base64,PHN2Zy/)

  config.brand.logo = 'none.png'
  await assert.rejects(loadConfig(await save('missing.json', config)), /brand\.logo：读不到/)
  config.brand.logo = 'logo.gif'
  await assert.rejects(loadConfig(await save('type.json', config)), /brand\.logo：只支持/)
  await save('big.png', Buffer.alloc(201 * 1024))
  config.brand.logo = 'big.png'
  await assert.rejects(loadConfig(await save('big.json', config)), /brand\.logo：文件 201KB/)
})

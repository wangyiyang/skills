// 三种边界配置：最少、常见减量、数量和文字都到上限。
// 用法：node tests/fixtures.mjs <目录>，把三份配置写成 JSON，供构建和截图检查。
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const times = (count, make) => Array.from({ length: count }, (_, i) => make(i))
const wide = count => '宽'.repeat(count)

// 只有必填项：2 组、4 个单位，没有告警、分类、趋势和楼层
export const minimal = () => ({
  brand: { company: '示例公司', title: 'AI 能力驾驶舱', topic: 'AI' },
  staff: { total: 3, online: 3, tasks: 120 },
  bots: [{ name: '机器人', total: 2, online: 2, runs: 80 }],
  groups: [
    { name: '客户服务', skills: [{ name: '问题答复', status: 'ok', calls: 860, qps: 1.2, rate: 99.1, ms: 740, summary: '常见问题均可直接答复' }] },
    { name: '内部办公', skills: [{ name: '会议纪要', status: 'ok', calls: 240, qps: 0.4, rate: 99.6, ms: 910, summary: '待办已分配到责任人' }] }
  ],
  units: times(4, i => ({ name: ['客服部', '销售部', '财务部', '行政部'][i], gb: [6.4, 4.1, 2.8, 1.2][i], items: [1.6, 1.1, 0.7, 0.3][i], docs: [420, 260, 180, 90][i] }))
})

// 4 组共 15 项技能、12 个单位，主题词 MES，只给出部分选填项
export function medium() {
  const groups = [['计划排程', 6], ['质量管理', 5], ['设备运维', 3], ['车间服务', 1]]
  const statuses = { 2: 'warn', 7: 'busy' }
  let index = 0
  return {
    brand: { company: '示例制造', title: '示例制造 AI 工作台', topic: 'MES' },
    staff: { total: 16, online: 15, tasks: 4260 },
    bots: [{ name: '产线机器人', total: 24, online: 22, runs: 9180 }, { name: '通用机器人', total: 6, online: 6, runs: 1140 }],
    groups: groups.map(([name, count]) => ({
      name,
      skills: times(count, i => {
        const n = index++
        return { id: `M${n + 1}`, name: `${name}技能 ${i + 1}`, short: `${name.slice(0, 2)}技能${i + 1}`, owner: '制造运营部', status: statuses[n] ?? 'ok',
          calls: 900 + n * 137, qps: 1 + n * 0.2, rate: 99 + (n % 5) / 10, ms: 700 + n * 60, summary: `${name}运行正常，已处理 ${20 + n} 项`, sources: [50, 35, 15] }
      })
    })),
    units: times(12, i => ({ name: `第${i + 1}车间`, category: i % 3 ? '生产车间' : '辅助部门', gb: 40 - i * 3.1, items: 11 - i * 0.8, docs: 2400 - i * 180, todayGb: i % 4 ? 0.2 : 0, todayItems: i % 4 ? 300 : 0,
      ...(i % 2 ? {} : { mix: { domain: [40, 30, 20, 10] } }), ...(i % 3 ? { samples: [{ title: `车间作业指导书 ${i + 1}`, tier: '公司级', format: 'PDF', size: '2.4 MB', cites: 120 - i }] } : {}) })),
    dimensions: { domain: { labels: ['计划', '质量', '设备', '人员'], share: [38, 30, 21, 11] } },
    trend: { days: times(7, i => ({ label: `12-${22 + i}`, gb: 1.2 + i * 0.3, items: 60 + i })) },
    floors: { staff: times(4, floor => ({ name: ['计划部', '质量部', '设备部', '车间办公室'][floor],
      members: times(4, i => ({ tag: '岗位', name: `数字员工 ${floor * 4 + i + 1}`, status: ['working', 'done', 'waiting', 'idle'][i], task: '核对当班记录', ...(i ? {} : { metric: '1.2 秒' }) })) })) },
    metrics: { savedDays: 86, recall: 92.4 }
  }
}

// 每个字段都写满允许的字数，每类都放满允许的数量
export function longest() {
  const statuses = ['ok', 'busy', 'warn'], states = ['working', 'waiting', 'error', 'idle', 'done']
  const floors = (levels, members) => times(levels, floor => ({
    name: wide(14), short: wide(10),
    members: times(members, i => ({ tag: wide(3), name: wide(14), status: states[(floor + i) % 5], task: wide(26), metric: wide(6), stats: { steps: 9999, done: 9999, hours: 24, load: 100 },
      history: times(5, step => ({ time: '09:58', text: wide(26), status: states[step] })) }))
  }))
  return {
    brand: { company: wide(12), title: wide(18), topic: 'WMWM' },
    demo: { badge: wide(6), time: '2026-12-28T09:58:00' },
    location: { name: wide(6), latitude: 66, longitude: 180, utcOffset: 14 },
    staff: { total: 9876, online: 9876, tasks: 98765432 },
    bots: [{ name: wide(6), total: 98765, online: 98765, runs: 98765432 }, { name: wide(6), total: 98765, online: 98765, runs: 98765432 }],
    groups: times(6, group => ({ name: wide(10), short: wide(7), skills: times(6, i => ({ id: `SKL-${group}${i}`, name: wide(18), short: wide(8), owner: wide(12), status: statuses[(group + i) % 3],
      calls: 9876543, qps: 9876.5, rate: 100, ms: 59876, summary: wide(30), sources: [100, 0, 0] })) })),
    units: times(20, i => ({ name: wide(12), short: wide(7), category: `${wide(5)}${i % 4}`, gb: 9876.54, items: 9876.5, docs: 9876543, todayGb: 987.65, todayItems: 9876543,
      mix: { domain: [50, 10, 10, 10, 10, 10], usage: [50, 10, 10, 10, 10, 10], format: [50, 10, 10, 10, 10, 10] },
      samples: times(3, () => ({ title: wide(28), tier: wide(8), format: 'PPTXX', size: '1234.5 MB', cites: 9876543 })) })),
    dimensions: Object.fromEntries(['domain', 'usage', 'format'].map(key => [key, { labels: times(6, () => wide(6)), share: [50, 10, 10, 10, 10, 10] }])),
    trend: { days: times(31, i => ({ label: `12-${String(i + 1).padStart(2, '0')}`, gb: 19753.09 - i, items: 197500 + i })), months: times(12, i => ({ label: `${i + 1}月`, gb: 98765.43 - i, items: 197500 + i })) },
    activity: times(16, i => ({ actor: wide(14), skill: `SKL-${i % 6}0`, seconds: 58.76, status: statuses[i % 3] })),
    cases: times(6, i => ({ skill: `SKL-${i}0`, title: wide(10), result: wide(26), question: wide(30), advice: wide(60), note: wide(50) })),
    floors: { staff: floors(9, 18), bots: floors(9, 18) },
    metrics: { savedDays: 98765, closure: 100, gpu: 100, tokens: '9999.9k', growth: 999, indexed: 100, recall: 100, searchP95: 9876, catalogs: 99, tiers: wide(8) }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2]
  if (!folder) throw Error('请给出输出目录')
  await mkdir(folder, { recursive: true })
  for (const [name, config] of Object.entries({ minimal: minimal(), medium: medium(), longest: longest() })) {
    await writeFile(join(folder, `${name}.json`), JSON.stringify(config, null, 2))
  }
}

// 页面里读取配置数据的唯一出口。COCKPIT_DATA 由 scripts/build.mjs 在构建时注入。
export const {
  brand, demo, location, staff, bots, groups, skills, units, categories,
  dimensions, trend, activity, cases, floors, metrics, totals
} = COCKPIT_DATA

export const statusName = { ok: '正常', busy: '高负载', warn: '告警' }
export const dimensionName = { domain: '业务领域', usage: '文档用途', format: '文件类型' }

// 数字写法。comma 写全；brief 遇到千万以上改用「万」「亿」；size 用于 GB 和万条，数越大小数越少
export const comma = n => n.toLocaleString('en-US')
export const brief = n => n < 1e7 ? comma(n) : n < 1e9 ? comma(Math.round(n / 1e4)) + ' 万' : comma(Number((n / 1e8).toFixed(1))) + ' 亿'
export const size = n => n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 0 : n >= 100 ? 1 : 2 })

const opened = Date.now()
const start = demo.time ? new Date(demo.time).getTime() : opened

// 演示时钟：配置了 demo.time 就从那一刻走起，否则用电脑时间
export const now = () => new Date(start + Date.now() - opened)

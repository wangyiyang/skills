// 读取配置，校验后算出合计和下标，三档模板共用这份结果。
import { readFile } from 'node:fs/promises'
import { dirname, extname, resolve } from 'node:path'
import { validate } from './validate.mjs'

const LOGO_TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
const LOGO_MAX_KB = 200
const BEIJING = { name: '北京', latitude: 39.9042, longitude: 116.4074, utcOffset: 8 }
const PLACEHOLDER_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 44">
<defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#2f7fb5"/><stop offset="1" stop-color="#c79a4b"/></linearGradient></defs>
<g fill="none" stroke="url(#g)" stroke-width="5" stroke-linejoin="round"><path d="M8 34 24 10h14L22 34Z"/><path d="M34 34 50 10h14L48 34Z"/><path d="M60 34 76 10h8"/></g></svg>`

const two = n => String(n).padStart(2, '0')
const round = (n, digits) => Number(n.toFixed(digits))
const sum = (rows, key) => round(rows.reduce((total, row) => total + (row[key] ?? 0), 0), 5)
const weighted = (skills, key, digits) => {
  const calls = sum(skills, 'calls')
  const value = calls
    ? skills.reduce((total, skill) => total + skill[key] * skill.calls, 0) / calls
    : sum(skills, key) / skills.length
  return round(value, digits)
}

async function readLogo(brand, folder) {
  if (!brand.logo) return 'data:image/svg+xml;base64,' + Buffer.from(PLACEHOLDER_LOGO).toString('base64')
  const file = resolve(folder, brand.logo)
  const type = LOGO_TYPES[extname(file).toLowerCase()]
  if (!type) throw Error(`brand.logo：只支持 ${Object.keys(LOGO_TYPES).join('、')}`)
  const bytes = await readFile(file).catch(error => { throw Error(`brand.logo：读不到 ${file}（${error.code}）`) })
  if (bytes.length > LOGO_MAX_KB * 1024) throw Error(`brand.logo：文件 ${Math.round(bytes.length / 1024)}KB，请压缩到 ${LOGO_MAX_KB}KB 以内`)
  return `data:${type};base64,${bytes.toString('base64')}`
}

function buildSkills(groups) {
  const skills = []
  groups.forEach((group, index) => group.skills.forEach((skill, slot) => {
    skills.push({ ...skill, index: skills.length, group: index, slot, id: skill.id ?? 'S' + two(skills.length + 1),
      short: skill.short ?? skill.name, owner: skill.owner ?? group.short ?? group.name, sources: skill.sources ?? null })
  }))
  return skills
}

function buildCategories(units) {
  const counts = new Map()
  for (const { category } of units) if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count }))
}

function buildFloors(floors = {}) {
  const build = (rows = [], prefix) => rows.map((floor, i) => {
    const level = rows.length - i
    return { floor: level, name: floor.name, short: floor.short ?? floor.name,
      members: floor.members.map((member, j) => ({ metric: '', history: [], stats: null, ...member, id: prefix + level + two(j + 1) })) }
  })
  return { staff: build(floors.staff, 'A'), bots: build(floors.bots, 'R') }
}

// 没填动态和案例时，用技能自身的摘要、耗时和状态，不编造执行者
function buildActivity(activity, skills, find) {
  if (activity?.length) return activity.map(event => ({ ...event, skill: find(event.skill) }))
  return [...skills].sort((a, b) => a.slot - b.slot || a.group - b.group).slice(0, 12)
    .map(({ owner, index, ms, status }) => ({ actor: owner, skill: index, seconds: round(ms / 1000, 2), status }))
}
function buildCases(cases, skills, find) {
  if (cases?.length) return cases.map(item => ({ question: '', advice: '', note: '', ...item, skill: find(item.skill) }))
  const urgency = { warn: 0, busy: 1, ok: 2 }
  return [...skills].sort((a, b) => urgency[a.status] - urgency[b.status] || b.calls - a.calls).slice(0, 4)
    .map(({ index, short, summary }) => ({ skill: index, title: short, result: summary, question: '', advice: '', note: '' }))
}

function buildTotals({ skills, units, bots }) {
  const capacity = units.map(unit => unit.gb)
  const count = status => skills.filter(skill => skill.status === status).length
  return {
    skills: skills.length, ok: count('ok'), busy: count('busy'), warn: count('warn'),
    calls: sum(skills, 'calls'), qps: round(sum(skills, 'qps'), 1), rate: weighted(skills, 'rate', 1), ms: weighted(skills, 'ms', 0),
    units: units.length, gb: round(sum(units, 'gb'), 2), items: round(sum(units, 'items'), 4), docs: sum(units, 'docs'),
    todayGb: round(sum(units, 'todayGb'), 2), todayItems: sum(units, 'todayItems'), hasToday: units.some(unit => unit.todayGb > 0),
    maxGb: Math.max(...capacity), minGb: Math.min(...capacity), ratio: round(Math.max(...capacity) / Math.min(...capacity), 1),
    bots: sum(bots, 'total'), botsOnline: sum(bots, 'online'), botRuns: sum(bots, 'runs')
  }
}

export function compute(config, logo) {
  const skills = buildSkills(config.groups)
  const units = config.units.map((unit, index) => ({ todayGb: 0, todayItems: 0, category: '', mix: null, samples: [], ...unit,
    index, id: index + 1, short: unit.short ?? unit.name }))
  const find = id => skills.findIndex(skill => skill.id === id)
  return {
    brand: { ...config.brand, logo },
    demo: { badge: config.demo?.badge || '演示数据', time: config.demo?.time ?? '' },
    location: config.location ?? BEIJING,
    staff: config.staff,
    bots: config.bots,
    groups: config.groups.map(({ name, short }, index) => ({ index, name, short: short ?? name })),
    skills,
    units,
    categories: buildCategories(units),
    dimensions: config.dimensions ?? {},
    trend: { days: config.trend?.days ?? [], months: config.trend?.months ?? [] },
    activity: buildActivity(config.activity, skills, find),
    cases: buildCases(config.cases, skills, find),
    floors: buildFloors(config.floors),
    metrics: config.metrics ?? {},
    totals: buildTotals({ skills, units, bots: config.bots })
  }
}

export async function loadConfig(file) {
  const text = await readFile(file, 'utf8')
  let config
  try {
    config = JSON.parse(text)
  } catch (error) {
    throw Error(`${file} 不是合法的 JSON：${error.message}`)
  }
  const problems = validate(config)
  if (problems.length) throw Error(`配置有 ${problems.length} 处问题：\n- ${problems.join('\n- ')}`)
  return compute(config, await readLogo(config.brand, dirname(resolve(file))))
}

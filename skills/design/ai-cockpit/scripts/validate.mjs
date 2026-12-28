// 检查配置。一次列出全部问题，每条带字段路径和处理办法。

export const LIMITS = { groups: [2, 6], slots: 6, units: [4, 20], floors: 9, members: 18 }
export const STATUS = ['ok', 'busy', 'warn']
export const MEMBER_STATUS = ['working', 'waiting', 'error', 'idle', 'done']
export const DIMENSIONS = ['domain', 'usage', 'format']
const COUNT = 99999999

// 汉字按 1 计，字母、数字和空格按 0.55 计
export const textWidth = text => [...text].reduce((sum, ch) => sum + (/[\u2e80-\uffff]/.test(ch) ? 1 : 0.55), 0)

class Checker {
  problems = []

  report(path, message) {
    this.problems.push(`${path}：${message}`)
  }

  object(path, value, allowed) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      this.report(path, '应为对象')
      return false
    }
    for (const key of Object.keys(value)) {
      if (!allowed.includes(key)) this.report(`${path}.${key}`, `没有这个字段，可用字段：${allowed.join('、')}`)
    }
    return true
  }

  list(path, value, [min, max], hint, each) {
    if (!Array.isArray(value)) return this.report(path, '应为数组')
    if (value.length < min) this.report(path, `至少 ${min} 项，现有 ${value.length} 项。${hint}`)
    if (value.length > max) this.report(path, `最多 ${max} 项，现有 ${value.length} 项。${hint}`)
    value.forEach((item, i) => each(`${path}[${i}]`, item, i))
  }

  text(path, value, max, optional = false) {
    if (value === undefined || value === '') {
      if (!optional) this.report(path, '必填')
      return
    }
    if (typeof value !== 'string') return this.report(path, '应为文字')
    if (/[<>"\n]|&#?\w+;/.test(value)) this.report(path, '不能包含 <、>、英文双引号、换行或 HTML 实体，引号请用中文引号')
    const width = textWidth(value)
    if (width > max) this.report(path, `约 ${Math.ceil(width)} 个字宽，最多 ${max} 个，请缩短：${value}`)
  }

  number(path, value, { min = 0, max = COUNT, integer = false, optional = false } = {}) {
    if (value === undefined && optional) return
    if (typeof value !== 'number' || !Number.isFinite(value)) return this.report(path, '应为数字')
    if (integer && !Number.isInteger(value)) this.report(path, `应为整数，现为 ${value}`)
    if (value < min || value > max) this.report(path, `应在 ${min} 到 ${max} 之间，现为 ${value}`)
  }

  oneOf(path, value, options) {
    if (!options.includes(value)) this.report(path, `应为 ${options.join('、')} 之一，现为 ${value}`)
  }

  shares(path, value, length) {
    if (!Array.isArray(value) || value.length !== length) return this.report(path, `应为 ${length} 个百分数`)
    value.forEach((share, i) => this.number(`${path}[${i}]`, share, { max: 100 }))
    const sum = value.reduce((a, b) => a + b, 0)
    if (Math.abs(sum - 100) > 1.5) this.report(path, `合计应为 100，现为 ${Number(sum.toFixed(1))}`)
  }
}

function checkBrand(check, brand) {
  if (!check.object('brand', brand, ['company', 'title', 'topic', 'logo'])) return
  check.text('brand.company', brand.company, 12)
  check.text('brand.title', brand.title, 18)
  check.text('brand.logo', brand.logo, 200, true)
  if (!/^[A-Z0-9]{2,4}$/.test(brand.topic ?? '')) {
    check.report('brand.topic', '主视觉大字应为 2 到 4 位大写英文字母或数字，例如 HUB、MES、HR、AI')
  }
}

function checkPeople(check, { staff, bots }) {
  if (check.object('staff', staff, ['total', 'online', 'tasks'])) {
    check.number('staff.total', staff.total, { min: 1, max: 9999, integer: true })
    check.number('staff.online', staff.online, { max: staff.total, integer: true })
    check.number('staff.tasks', staff.tasks, { integer: true })
  }
  check.list('bots', bots, [1, 2], '机器人最多分两类，多余的请合并', (path, bot) => {
    if (!check.object(path, bot, ['name', 'total', 'online', 'runs'])) return
    check.text(`${path}.name`, bot.name, 6)
    check.number(`${path}.total`, bot.total, { min: 1, max: 99999, integer: true })
    check.number(`${path}.online`, bot.online, { max: bot.total, integer: true })
    check.number(`${path}.runs`, bot.runs, { integer: true })
  })
}

function checkSkill(check, path, skill, ids) {
  const fields = ['id', 'name', 'short', 'owner', 'status', 'calls', 'qps', 'rate', 'ms', 'summary', 'sources', 'question', 'advice']
  if (!check.object(path, skill, fields)) return
  check.text(`${path}.name`, skill.name, 18)
  check.text(`${path}.short`, skill.short ?? skill.name, 8)
  check.text(`${path}.owner`, skill.owner, 12, true)
  check.text(`${path}.summary`, skill.summary, 30)
  check.text(`${path}.question`, skill.question, 30, true)
  check.text(`${path}.advice`, skill.advice, 60, true)
  if (Boolean(skill.question) !== Boolean(skill.advice)) check.report(path, 'question 和 advice 要么都填，要么都不填')
  check.oneOf(`${path}.status`, skill.status, STATUS)
  check.number(`${path}.calls`, skill.calls, { max: 9999999, integer: true })
  check.number(`${path}.qps`, skill.qps, { max: 9999 })
  check.number(`${path}.rate`, skill.rate, { max: 100 })
  check.number(`${path}.ms`, skill.ms, { max: 60000 })
  if (skill.sources !== undefined) check.shares(`${path}.sources`, skill.sources, 3)
  if (skill.id === undefined) return
  if (!/^[A-Z0-9-]{1,6}$/.test(skill.id)) check.report(`${path}.id`, '应为 1 到 6 位大写字母、数字或短横线')
  if (ids.has(skill.id)) check.report(`${path}.id`, `编号 ${skill.id} 重复`)
  ids.add(skill.id)
}

function checkGroups(check, groups) {
  const ids = new Set()
  check.list('groups', groups, LIMITS.groups, '超出时请合并相近的组', (path, group) => {
    if (!check.object(path, group, ['name', 'short', 'skills'])) return
    check.text(`${path}.name`, group.name, 10)
    check.text(`${path}.short`, group.short ?? group.name, 7)
    check.list(`${path}.skills`, group.skills, [1, LIMITS.slots], '超出时请选代表性技能或合并',
      (skillPath, skill) => checkSkill(check, skillPath, skill, ids))
  })
  return ids
}

function checkUnit(check, path, unit, dimensions) {
  const fields = ['name', 'short', 'category', 'gb', 'items', 'docs', 'todayGb', 'todayItems', 'mix', 'samples']
  if (!check.object(path, unit, fields)) return
  check.text(`${path}.name`, unit.name, 12)
  check.text(`${path}.short`, unit.short ?? unit.name, 7)
  check.text(`${path}.category`, unit.category, 6, true)
  check.number(`${path}.gb`, unit.gb, { min: 0.01, max: 9999.99 })
  check.number(`${path}.items`, unit.items, { max: 9999 })
  check.number(`${path}.docs`, unit.docs, { max: 9999999, integer: true })
  check.number(`${path}.todayGb`, unit.todayGb, { max: unit.gb, optional: true })
  check.number(`${path}.todayItems`, unit.todayItems, { max: 9999999, integer: true, optional: true })
  if (unit.mix !== undefined && check.object(`${path}.mix`, unit.mix, DIMENSIONS)) {
    for (const [key, shares] of Object.entries(unit.mix)) {
      if (!dimensions?.[key]?.labels) check.report(`${path}.mix.${key}`, `请先在 dimensions.${key} 里写分类名称`)
      else check.shares(`${path}.mix.${key}`, shares, dimensions[key].labels.length)
    }
  }
  check.list(`${path}.samples`, unit.samples ?? [], [0, 3], '只留最有代表性的文档', (docPath, doc) => {
    if (!check.object(docPath, doc, ['title', 'tier', 'format', 'size', 'cites'])) return
    check.text(`${docPath}.title`, doc.title, 28)
    check.text(`${docPath}.tier`, doc.tier, 8)
    check.text(`${docPath}.format`, doc.format, 5)
    check.text(`${docPath}.size`, doc.size, 8)
    check.number(`${docPath}.cites`, doc.cites, { max: 9999999, integer: true })
  })
}

function checkUnits(check, units, dimensions) {
  check.list('units', units, LIMITS.units, '太少时画面会空，太多时请合并小单位',
    (path, unit) => checkUnit(check, path, unit, dimensions))
  if (!Array.isArray(units)) return
  const categories = new Set(units.map(unit => unit?.category).filter(Boolean))
  if (categories.size > 4) check.report('units[].category', `最多 4 类，现有 ${categories.size} 类：${[...categories].join('、')}`)
  if (categories.size && units.some(unit => !unit?.category)) check.report('units[].category', '要么全部单位都填，要么都不填')
}

function checkDimensions(check, dimensions) {
  if (dimensions === undefined || !check.object('dimensions', dimensions, DIMENSIONS)) return
  for (const [key, dimension] of Object.entries(dimensions)) {
    const path = `dimensions.${key}`
    if (!check.object(path, dimension, ['labels', 'share'])) continue
    check.list(`${path}.labels`, dimension.labels, [3, 6], '过细的分类请合并', (labelPath, label) => check.text(labelPath, label, 6))
    if (Array.isArray(dimension.labels)) check.shares(`${path}.share`, dimension.share, dimension.labels.length)
  }
}

function checkTrend(check, trend) {
  if (trend === undefined || !check.object('trend', trend, ['days', 'months'])) return
  for (const [key, range] of [['days', [5, 31]], ['months', [3, 12]]]) {
    if (trend[key] === undefined) continue
    check.list(`trend.${key}`, trend[key], range, '点太少画不成趋势', (path, point) => {
      if (!check.object(path, point, ['label', 'gb', 'items'])) return
      check.text(`${path}.label`, point.label, 5)
      check.number(`${path}.gb`, point.gb, { max: 999999 })
      check.number(`${path}.items`, point.items, { max: 999999 })
    })
  }
}

function checkStories(check, { activity, cases }, ids) {
  const known = (path, id) => {
    if (!ids.has(id)) check.report(path, `没有编号为 ${id} 的技能，请先给技能填 id`)
  }
  check.list('activity', activity ?? [], [0, 16], '', (path, event) => {
    if (!check.object(path, event, ['actor', 'skill', 'seconds', 'status'])) return
    check.text(`${path}.actor`, event.actor, 14)
    known(`${path}.skill`, event.skill)
    check.number(`${path}.seconds`, event.seconds, { max: 60 })
    check.oneOf(`${path}.status`, event.status, STATUS)
  })
  check.list('cases', cases ?? [], [0, 6], '只留领导最关心的案例', (path, item) => {
    if (!check.object(path, item, ['skill', 'title', 'result', 'question', 'advice', 'note'])) return
    known(`${path}.skill`, item.skill)
    check.text(`${path}.title`, item.title, 10)
    check.text(`${path}.result`, item.result, 26)
    check.text(`${path}.question`, item.question, 30, true)
    check.text(`${path}.advice`, item.advice, 60, true)
    check.text(`${path}.note`, item.note, 50, true)
    if (Boolean(item.question) !== Boolean(item.advice)) check.report(path, 'question 和 advice 要么都填，要么都不填')
  })
}

function checkMember(check, path, member) {
  if (!check.object(path, member, ['tag', 'name', 'status', 'task', 'metric', 'stats', 'history'])) return
  check.text(`${path}.tag`, member.tag, 3)
  check.text(`${path}.name`, member.name, 14)
  check.text(`${path}.task`, member.task, 26)
  check.text(`${path}.metric`, member.metric, 6, true)
  check.oneOf(`${path}.status`, member.status, MEMBER_STATUS)
  if (member.stats !== undefined && check.object(`${path}.stats`, member.stats, ['steps', 'done', 'hours', 'load'])) {
    for (const key of ['steps', 'done']) check.number(`${path}.stats.${key}`, member.stats[key], { max: 9999, integer: true, optional: true })
    check.number(`${path}.stats.hours`, member.stats.hours, { max: 24, optional: true })
    check.number(`${path}.stats.load`, member.stats.load, { max: 100, optional: true })
  }
  check.list(`${path}.history`, member.history ?? [], [0, 5], '只留最近几步', (stepPath, step) => {
    if (!check.object(stepPath, step, ['time', 'text', 'status'])) return
    check.text(`${stepPath}.time`, step.time, 6)
    check.text(`${stepPath}.text`, step.text, 26)
    check.oneOf(`${stepPath}.status`, step.status, MEMBER_STATUS)
  })
}

function checkFloors(check, { floors, staff, bots }) {
  if (floors === undefined || !check.object('floors', floors, ['staff', 'bots'])) return
  const totals = { staff: staff?.total, bots: bots?.[0]?.total }
  for (const [key, rows] of Object.entries(floors)) {
    let count = 0
    check.list(`floors.${key}`, rows, [2, LIMITS.floors], '按部门合并到 9 层以内', (path, floor) => {
      if (!check.object(path, floor, ['name', 'short', 'members'])) return
      check.text(`${path}.name`, floor.name, 14)
      check.text(`${path}.short`, floor.short ?? floor.name, 10)
      check.list(`${path}.members`, floor.members, [1, LIMITS.members], '一层放不下时拆到相邻楼层',
        (memberPath, member) => checkMember(check, memberPath, member))
      count += floor.members?.length ?? 0
    })
    if (count > totals[key]) check.report(`floors.${key}`, `楼层成员共 ${count} 个，超过总数 ${totals[key]}`)
  }
}

function checkRest(check, { demo, location, metrics }) {
  if (demo !== undefined && check.object('demo', demo, ['badge', 'time'])) {
    check.text('demo.badge', demo.badge, 6, true)
    if (demo.time !== undefined && !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(demo.time)) {
      check.report('demo.time', '格式应为 2026-12-28T09:58:00')
    }
  }
  if (location !== undefined && check.object('location', location, ['name', 'latitude', 'longitude', 'utcOffset'])) {
    check.text('location.name', location.name, 6)
    check.number('location.latitude', location.latitude, { min: -66, max: 66 })
    check.number('location.longitude', location.longitude, { min: -180, max: 180 })
    check.number('location.utcOffset', location.utcOffset, { min: -12, max: 14 })
  }
  if (metrics === undefined) return
  const percents = ['closure', 'gpu', 'indexed', 'recall']
  const numbers = { savedDays: 999999, searchP95: 9999, catalogs: 99 }
  if (!check.object('metrics', metrics, [...percents, ...Object.keys(numbers), 'growth', 'tokens', 'tiers'])) return
  for (const key of percents) check.number(`metrics.${key}`, metrics[key], { max: 100, optional: true })
  for (const [key, max] of Object.entries(numbers)) check.number(`metrics.${key}`, metrics[key], { max, optional: true })
  check.number('metrics.growth', metrics.growth, { min: -100, max: 999, optional: true })
  check.text('metrics.tokens', metrics.tokens, 7, true)
  check.text('metrics.tiers', metrics.tiers, 8, true)
}

export function validate(config) {
  const check = new Checker()
  const fields = ['brand', 'demo', 'location', 'staff', 'bots', 'groups', 'units', 'dimensions', 'trend', 'activity', 'cases', 'floors', 'metrics']
  if (!check.object('配置', config, fields)) return check.problems
  checkBrand(check, config.brand)
  checkPeople(check, config)
  const ids = checkGroups(check, config.groups)
  checkDimensions(check, config.dimensions)
  checkUnits(check, config.units, config.dimensions)
  checkTrend(check, config.trend)
  checkStories(check, config, ids)
  checkFloors(check, config)
  checkRest(check, config)
  return check.problems
}

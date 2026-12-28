import { activity, comma, skills } from '../../shared/cockpit.js'
import { clockText } from './clock.js'
import { ingestUnits } from './data.js'
import { sendPulse } from './overview/flow.js'
import { state } from './state.js'

const clip = (text, max) => [...text].length > max ? [...text].slice(0, max - 1).join('') + '…' : text

const statusText = { ok: '正常', busy: '繁忙', warn: '告警' }

export function pushDispatch(skillIndex) {
  const event = typeof skillIndex === 'number'
    ? activity.find(item => item.skill === skillIndex) ?? activity[state.dispatch % activity.length]
    : activity[state.dispatch % activity.length]
  state.dispatch += 1
  const skill = skills[typeof skillIndex === 'number' ? skillIndex : event.skill]
  state.feed.unshift({
    time: clockText(),
    skill: skill.index,
    text: `${event.actor} → 调用 ${skill.id} ${skill.short} · ${event.seconds.toFixed(2)} 秒`,
    status: skill.status
  })
  if (state.feed.length > 4) state.feed.pop()
  const rows = document.getElementById('neural-ticker-rows')
  if (rows) {
    rows.innerHTML = state.feed.map((item, i) => {
      const age = i === 0 ? `is-fresh is-${item.status}` : i <= 2 ? 'is-old' : 'is-older'
      return `<div class="ticker-line ${age}" data-skidx="${item.skill}" title="${item.text}">
        <span class="tk-ts">[${item.time}]</span><span class="tk-body" title="${item.text}">${clip(item.text, 22)}</span>
        <span class="tk-badge ${item.status}">${statusText[item.status]}</span></div>`
    }).join('')
  }
  if (state.view === 'overview') sendPulse(skill.index, skill.status)
}

export function renderIngest() {
  const box = document.getElementById('kb-ingest-log')
  if (!box) return
  const lines = ingestUnits.slice(0, 2).map(unit =>
    `<div class="ingest-line"><span class="ingest-tag">今日新增</span> [${unit.short}] +${unit.todayGb.toFixed(2)} GB · +${comma(unit.todayItems)} 条</div>`)
  box.innerHTML = lines.join('')
  box.hidden = !lines.length
}

export function seedFeed() {
  activity.slice(0, 4).forEach(item => pushDispatch(item.skill))
}

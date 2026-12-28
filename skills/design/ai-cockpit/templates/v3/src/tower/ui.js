import { STATUS, countStatus } from './slots.js'

const el = (id) => document.getElementById(id)
const clip = (text, max) => [...text].length > max ? [...text].slice(0, max - 1).join('') + '…' : text

export function shell(prefix, title, floors) {
  return `<canvas class="tower-canvas" id="${prefix}-canvas"></canvas>
    <div class="fui-frame tower-status-bar" id="${prefix}-status-bar" role="tablist" aria-label="状态筛选"></div>
    <div class="tower-dept-wrap">
      <button class="tower-dept-btn" id="${prefix}-dept-btn" type="button" aria-haspopup="menu" aria-expanded="false"><span id="${prefix}-dept-btn-lbl">部门</span><span style="opacity:0.7;">▾</span></button>
      <div class="tower-dept-menu" id="${prefix}-dept-menu" role="menu"></div>
    </div>
    <aside class="fui-frame tower-left-dock" aria-label="楼层切换">
      <div class="tower-dock-head"><span class="tower-dock-title">楼层 · ${title}</span><span class="tower-dock-badge">${floors.length} 层</span></div>
      <div class="tower-floor-list" id="${prefix}-floor-list" role="tablist">
        <div class="floor-shaft-car" id="${prefix}-floor-car" aria-hidden="true"></div>
        <div class="floor-items-wrap" id="${prefix}-floor-items"></div>
      </div>
    </aside>
    <div class="fui-frame tower-feed-dock" aria-label="动态">
      <div class="tower-feed-head"><span class="tower-feed-title"><span>◈</span>动态</span><span class="ticker-meta">实时更新</span></div>
      <div class="tower-feed-rows" id="${prefix}-feed-rows"></div>
    </div>
    <aside class="tower-right-deck" aria-label="当前楼层详情">
      <section class="tower-team-wrap" id="${prefix}-team-wrap">
        <div class="fui-frame tower-summary-card" id="${prefix}-summary"></div>
        <div class="fui-frame tower-list-card">
          <div class="tlc-head"><span class="tlc-title" id="${prefix}-list-title">楼层成员</span>
            <div class="tlc-filters" id="${prefix}-list-filters">
              <button class="tlc-fbtn active" data-st="all" type="button">全部</button>
              <button class="tlc-fbtn" data-st="working" type="button">工作中</button>
              <button class="tlc-fbtn" data-st="error" type="button">出错</button>
              <button class="tlc-fbtn" data-st="idle" type="button">休息</button>
            </div>
          </div>
          <div class="tower-unit-list" id="${prefix}-unit-list"></div>
        </div>
      </section>
      <section class="tower-detail-wrap" id="${prefix}-detail-wrap" hidden></section>
    </aside>
    <div class="fui-frame tower-zoom-bar" aria-label="缩放">
      <button class="tz-btn" id="${prefix}-zout" type="button" title="缩小">−</button>
      <span class="tz-readout" id="${prefix}-zval">100%</span>
      <button class="tz-btn" id="${prefix}-zin" type="button" title="放大">+</button>
      <button class="tz-btn" id="${prefix}-zrst" type="button" title="重置视角">复位</button>
    </div>`
}

export function renderStatus(prefix, floors, filter) {
  const all = floors.flatMap(floor => floor.members)
  const counts = countStatus(all)
  const items = [['working', '工作中'], ['waiting', '等待中'], ['error', '出错'], ['idle', '休息中'], ['done', '完成']]
  el(`${prefix}-status-bar`).innerHTML = items.map(([key, label], i) =>
    `${i ? '<span class="ts-sep" aria-hidden="true"></span>' : ''}<button class="ts-pill${filter === key ? ' active' : ''}" data-st="${key}" type="button"><i class="ts-dot ${key}"></i><strong>${counts[key]}</strong><span>${label}</span></button>`
  ).join('')
}

export function renderFloors(prefix, floors, active) {
  el(`${prefix}-floor-items`).innerHTML = floors.map(floor => {
    const on = floor.floor === active
    const dots = floor.members.slice(0, 15).map(member => `<i class="${member.status}"></i>`).join('')
    return `<button class="floor-item${on ? ' active' : ''}" data-fl="${floor.floor}" type="button" role="tab" aria-selected="${on}" title="${floor.name}">
      <span class="fi-num">${floor.floor}</span><span class="fi-mid"><span class="fi-name">${floor.short}</span><span class="fi-dots">${dots}</span></span>
      <span class="fi-cnt">${floor.members.length}</span></button>`
  }).join('')
  requestAnimationFrame(() => syncCar(prefix, active))
}

export function syncCar(prefix, active) {
  const list = el(`${prefix}-floor-list`)
  const car = el(`${prefix}-floor-car`)
  const btn = list?.querySelector(`.floor-item[data-fl="${active}"]`)
  if (!btn || !car) return
  car.style.transform = `translateY(${btn.offsetTop}px)`
  car.style.height = `${btn.offsetHeight}px`
  car.classList.add('ready')
}

export function renderScope(prefix, scope, floors) {
  const meta = [
    { key: 'department', label: '部门', sub: `按 ${floors.length} 个部门楼层查看` },
    { key: 'company', label: '全楼', sub: `查看全楼 ${floors.length} 层全景` }
  ]
  const current = meta.find(item => item.key === scope) ?? meta[0]
  el(`${prefix}-dept-btn-lbl`).textContent = current.label
  el(`${prefix}-dept-menu`).innerHTML = meta.map(item =>
    `<button class="tower-dept-opt${item.key === scope ? ' active' : ''}" data-scope="${item.key}" type="button" role="menuitem"><span>${item.label}</span><span class="dm-cnt">${item.sub}</span></button>`
  ).join('')
}

export function renderFeed(prefix, log) {
  el(`${prefix}-feed-rows`).innerHTML = log.map((item, i) =>
    `<div class="tower-feed-line ${i === 0 ? 'fresh' : 'old'}" data-fl="${item.floor}" data-uid="${item.id}" title="${item.name} · ${item.msg}">
      <span class="tf-fl">${item.floor}F</span><span class="tf-msg" title="${item.name} · ${item.msg}">${clip(`${item.name} · ${item.msg}`, 16)}</span>
      <span class="tf-st ${item.status}">${STATUS[item.status].short}</span></div>`
  ).join('')
}

function statsHtml(stats) {
  if (!stats) return ''
  const cells = [
    stats.steps != null && `<div class="udb-stat"><strong>${stats.steps}</strong><span>今日步骤</span></div>`,
    stats.done != null && `<div class="udb-stat"><strong>${stats.done}</strong><span>完成任务</span></div>`,
    stats.hours != null && `<div class="udb-stat"><strong>${stats.hours}h</strong><span>运行工时</span></div>`
  ].filter(Boolean)
  const load = stats.load != null
    ? `<div style="display:flex;flex-direction:column;gap:4px;"><div class="udb-sec-lbl"><span>负载占比</span><span>${stats.load}% / 本层</span></div><div class="udb-load-bar"><div class="udb-load-fill" style="width:${stats.load}%;"></div></div></div>`
    : ''
  return cells.length || load ? `<div class="udb-stats">${cells.join('')}</div>${load}` : ''
}

export function renderRight(prefix, floor, ts, noun, listed, total) {
  const team = el(`${prefix}-team-wrap`)
  const detail = el(`${prefix}-detail-wrap`)
  const selected = ts.detailOpen && ts.selectedId ? floor.members.find(member => member.id === ts.selectedId) : null
  if (selected) {
    team.hidden = true
    detail.hidden = false
    const seat = Math.max(0, floor.members.findIndex(member => member.id === selected.id)) + 1
    const history = selected.history ?? []
    detail.innerHTML = `<div class="fui-frame unit-detail-hero st-${selected.status}">
      <div class="udh-bar"><button class="udh-back" data-action="close-card" type="button">◀ 返回 ${floor.floor}F 团队</button>
        <button class="udh-close" data-action="close-card" type="button" title="关闭详情">✕</button></div>
      <div class="udh-head"><span class="unit-avatar udh-ava av-${selected.status}">${selected.tag}</span>
        <div class="udh-title-box"><div class="udh-name" title="${selected.name}">${selected.name}</div>
          <div class="udh-sub" title="${floor.floor}F ${floor.short} · ${seat} 号工位${selected.metric ? ' · ' + selected.metric : ''}">${floor.floor}F ${floor.short} · ${seat} 号工位${selected.metric ? ' · ' + selected.metric : ''}</div></div></div>
      <div class="udh-status-row st-${selected.status}"><span class="unit-st-badge ${selected.status}">● ${STATUS[selected.status].label}</span>
        <span class="udh-now" title="${selected.task}">${selected.task}</span></div></div>
      <div class="fui-frame unit-detail-body">${statsHtml(selected.stats)}
        ${history.length ? `<div class="udb-sec-lbl"><span>最近步骤</span><span>${history.length} 条</span></div><div class="udb-steps">${history.map((step, i) =>
          `<div class="udb-step${i === 0 ? ' latest' : ''}"><i class="udb-sdot ${step.status}"></i><span class="udb-stxt" title="${step.text}">${step.text}</span><span class="udb-stm">${step.time}</span></div>`).join('')}</div>` : ''}
      </div>`
    return
  }
  detail.hidden = true
  team.hidden = false
  const counts = countStatus(floor.members)
  const listedNote = listed < total ? `<div class="tsc-listed">已列出 ${listed} / ${total}</div>` : ''
  el(`${prefix}-summary`).innerHTML = `<div class="tsc-top"><div class="tsc-dept" title="${floor.name}"><span class="tsc-dept-fl">${floor.floor}F</span> ${clip(floor.name, 10)}</div>
    <div class="tsc-total">${counts.total} ${noun}</div></div>${listedNote}
    <div class="tsc-main"><div class="tsc-hero-wrap"><span class="tsc-hero-num">${counts.working}</span><span class="tsc-hero-lbl">工作中</span></div>
    <div class="tsc-mini-stats"><span>等待 <strong class="st-wait">${counts.waiting}</strong></span><span>出错 <strong class="st-err">${counts.error}</strong></span>
    <span>休息 <strong>${counts.idle}</strong></span><span>完成 <strong class="st-done">${counts.done}</strong></span></div></div>`
  document.querySelectorAll(`#${prefix}-list-filters .tlc-fbtn`).forEach(btn => btn.classList.toggle('active', btn.dataset.st === ts.filter))
  const visible = floor.members.filter(member => ts.filter === 'all' || member.status === ts.filter)
  el(`${prefix}-list-title`).textContent = `${floor.floor}F 成员 (${visible.length}/${floor.members.length})`
  el(`${prefix}-unit-list`).innerHTML = visible.length ? visible.map(member =>
    `<div class="unit-row st-${member.status}${member.id === ts.selectedId ? ' active' : ''}" data-uid="${member.id}" title="${member.name}">
      <span class="unit-avatar av-${member.status}">${member.tag}</span>
      <span class="unit-info"><span class="unit-name">${member.name}</span><span class="unit-task" title="${member.task}">${member.task}</span></span>
      <span class="unit-right"><span class="unit-st-badge ${member.status}">${STATUS[member.status].label}</span><span class="unit-metric">${member.metric || ''}</span></span></div>`
  ).join('') : `<div style="padding:18px 8px;text-align:center;color:var(--ink-3);font-size:12px;">当前楼层没有该状态的成员</div>`
}

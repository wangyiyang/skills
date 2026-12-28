import { floors as allFloors, staff, bots } from '../../../shared/cockpit.js'
import { createSurface } from '../canvas.js'
import { clamp, lerp } from '../math.js'
import { still } from '../motion.js'
import { clockText } from '../clock.js'
import { state } from '../state.js'
import { drawTower } from './draw.js'
import { renderFeed, renderFloors, renderRight, renderScope, renderStatus, shell, syncCar } from './ui.js'

function defaultFloor(rows, prefer) {
  return rows.some(floor => floor.floor === prefer) ? prefer : rows[Math.floor(rows.length / 2)]?.floor ?? rows[0].floor
}

export function createTower({ rootId, prefix, title, rows, agent, prefer, listed, total, noun }) {
  const root = document.getElementById(rootId)
  if (!rows.length) return { resize() {}, render() {}, setFloor() {}, closeCard() {}, stepFloor() {}, refresh() {}, openFirst() {} }
  root.innerHTML = shell(prefix, title, rows)
  const canvas = document.getElementById(`${prefix}-canvas`)
  const surface = createSurface(canvas)
  const start = defaultFloor(rows, prefer)
  const ts = {
    agent, floor: start, animFloor: start, scope: 'department', filter: 'all',
    selectedId: null, detailOpen: false, hoverId: null, listHoverId: null,
    zoom: 1, targetZoom: 1, panX: 0, panY: 0, targetPanX: 0, targetPanY: 0,
    dragging: false, moved: false, lastX: 0, lastY: 0, pulse: 0, hits: [], feed: [], scale: 160
  }

  const floorOf = num => rows.find(floor => floor.floor === num) ?? rows[0]
  const refreshUi = () => {
    renderStatus(prefix, rows, ts.filter)
    renderFloors(prefix, rows, ts.floor)
    renderScope(prefix, ts.scope, rows)
    renderRight(prefix, floorOf(ts.floor), ts, noun, listed, total)
    renderFeed(prefix, ts.feed)
    const zoom = document.getElementById(`${prefix}-zval`)
    if (zoom) zoom.textContent = `${Math.round(ts.targetZoom * 100)}%`
  }

  function pushFeed(floor, member, msg) {
    ts.feed.unshift({ time: clockText(), floor: floor.floor, id: member.id, name: member.name, msg: msg || member.task, status: member.status })
    if (ts.feed.length > 3) ts.feed.pop()
    renderFeed(prefix, ts.feed)
  }

  function setFloor(num, unitId, open) {
    ts.floor = clamp(Math.round(num), 1, rows.length)
    if (!rows.some(floor => floor.floor === ts.floor)) ts.floor = rows[0].floor
    ts.pulse = 1
    const floor = floorOf(ts.floor)
    if (unitId) {
      ts.selectedId = unitId
      ts.detailOpen = open !== false
    } else {
      ts.selectedId = (floor.members.find(member => member.status === 'error') || floor.members.find(member => member.status === 'working') || floor.members[0]).id
      ts.detailOpen = false
    }
    if (still) ts.animFloor = ts.floor
    refreshUi()
  }

  function closeCard() {
    if (!ts.detailOpen) return
    ts.detailOpen = false
    refreshUi()
  }

  function setFilter(next) {
    ts.filter = ts.filter === next && next !== 'all' ? 'all' : next
    refreshUi()
  }

  document.getElementById(`${prefix}-floor-list`).addEventListener('click', event => {
    const btn = event.target.closest('.floor-item')
    if (btn) setFloor(Number(btn.dataset.fl))
  })
  document.getElementById(`${prefix}-status-bar`).addEventListener('click', event => {
    const btn = event.target.closest('.ts-pill')
    if (btn) setFilter(btn.dataset.st)
  })
  document.getElementById(`${prefix}-list-filters`).addEventListener('click', event => {
    const btn = event.target.closest('.tlc-fbtn')
    if (btn) setFilter(btn.dataset.st)
  })
  const deptBtn = document.getElementById(`${prefix}-dept-btn`)
  const deptMenu = document.getElementById(`${prefix}-dept-menu`)
  deptBtn.addEventListener('click', event => {
    event.stopPropagation()
    const open = deptMenu.classList.toggle('open')
    deptBtn.setAttribute('aria-expanded', String(open))
  })
  deptMenu.addEventListener('click', event => {
    const opt = event.target.closest('.tower-dept-opt')
    if (!opt) return
    ts.scope = opt.dataset.scope
    ts.detailOpen = false
    ts.targetZoom = ts.scope === 'company' ? 0.88 : 1
    ts.targetPanY = ts.scope === 'company' ? 12 : 0
    deptMenu.classList.remove('open')
    refreshUi()
  })
  const list = document.getElementById(`${prefix}-unit-list`)
  list.addEventListener('pointerover', event => {
    const row = event.target.closest('.unit-row')
    ts.listHoverId = row ? row.dataset.uid : null
  })
  list.addEventListener('pointerleave', () => { ts.listHoverId = null })
  list.addEventListener('click', event => {
    const row = event.target.closest('.unit-row')
    if (!row) return
    ts.selectedId = row.dataset.uid
    ts.detailOpen = true
    ts.pulse = 0.65
    refreshUi()
  })
  document.getElementById(`${prefix}-detail-wrap`).addEventListener('click', event => {
    if (event.target.closest('[data-action="close-card"]')) closeCard()
  })
  document.getElementById(`${prefix}-feed-rows`).addEventListener('click', event => {
    const line = event.target.closest('.tower-feed-line')
    if (line) setFloor(Number(line.dataset.fl), line.dataset.uid, true)
  })
  document.getElementById(`${prefix}-zout`).addEventListener('click', () => { ts.targetZoom = clamp(+(ts.targetZoom - 0.12).toFixed(2), 0.72, 1.42); refreshUi() })
  document.getElementById(`${prefix}-zin`).addEventListener('click', () => { ts.targetZoom = clamp(+(ts.targetZoom + 0.12).toFixed(2), 0.72, 1.42); refreshUi() })
  document.getElementById(`${prefix}-zrst`).addEventListener('click', () => { ts.targetZoom = 1; ts.targetPanX = 0; ts.targetPanY = 0; refreshUi() })

  canvas.addEventListener('pointerdown', event => {
    ts.dragging = true; ts.moved = false; ts.lastX = event.clientX; ts.lastY = event.clientY
    canvas.classList.add('is-dragging')
    canvas.setPointerCapture?.(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect()
    const mx = event.clientX - rect.left, my = event.clientY - rect.top
    if (ts.dragging) {
      const dx = event.clientX - ts.lastX, dy = event.clientY - ts.lastY
      if (Math.abs(dx) + Math.abs(dy) > 2) ts.moved = true
      ts.targetPanX = clamp(ts.targetPanX + dx, -180, 180)
      ts.targetPanY = clamp(ts.targetPanY + dy, -140, 140)
      ts.lastX = event.clientX; ts.lastY = event.clientY
      ts.hoverId = null
      return
    }
    let hit = null, best = 28
    for (let i = ts.hits.length - 1; i >= 0; i--) {
      const item = ts.hits[i]
      const d = Math.hypot(mx - item.x, my - item.y)
      if (d < Math.min(best, item.r)) { best = d; hit = item.id }
    }
    ts.hoverId = hit
    canvas.classList.toggle('is-hovering', Boolean(hit))
  })
  canvas.addEventListener('pointerup', event => {
    const dragged = ts.moved
    ts.dragging = false
    canvas.classList.remove('is-dragging')
    try { canvas.releasePointerCapture?.(event.pointerId) } catch { /* 指针已释放 */ }
    if (dragged) return
    if (ts.hoverId) {
      ts.selectedId = ts.hoverId
      ts.detailOpen = true
      ts.pulse = 0.6
      refreshUi()
    } else closeCard()
  })
  canvas.addEventListener('pointerleave', () => { if (!ts.dragging) { ts.hoverId = null; canvas.classList.remove('is-hovering') } })
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    ts.targetZoom = clamp(ts.targetZoom - event.deltaY * 0.0007, 0.72, 1.42)
    refreshUi()
  }, { passive: false })
  canvas.addEventListener('dblclick', () => { ts.targetZoom = 1; ts.targetPanX = 0; ts.targetPanY = 0; refreshUi() })

  const others = rows.filter(floor => floor.floor !== start)
  if (others[0]) pushFeed(others[0], others[0].members[0])
  if (others[1]) pushFeed(others[1], others[1].members[0])
  pushFeed(floorOf(start), floorOf(start).members[0])
  setFloor(start)

  return {
    resize() { surface.resize(); syncCar(prefix, ts.floor) },
    render(dt, time) {
      if (surface.w < 20 || surface.h < 20) surface.resize()
      if (surface.w < 20 || surface.h < 20) return
      ts.animFloor = still ? ts.floor : lerp(ts.animFloor, ts.floor, clamp(dt * 7.5, 0.08, 0.35))
      ts.zoom = still ? ts.targetZoom : lerp(ts.zoom, ts.targetZoom, clamp(dt * 8, 0.08, 0.35))
      ts.panX = still ? ts.targetPanX : lerp(ts.panX, ts.targetPanX, clamp(dt * 8, 0.08, 0.35))
      ts.panY = still ? ts.targetPanY : lerp(ts.panY, ts.targetPanY, clamp(dt * 8, 0.08, 0.35))
      if (ts.pulse > 0) ts.pulse = Math.max(0, ts.pulse - dt * 1.4)
      surface.clear()
      ts.hits = drawTower(surface.ctx, surface, ts, floorOf(ts.floor), rows.length, time, state.rotating)
    },
    setFloor,
    closeCard,
    stepFloor(delta) { setFloor(ts.floor + delta) },
    refresh() { ts.pulse = 1; syncCar(prefix, ts.floor) },
    openFirst() {
      const floor = floorOf(ts.floor)
      setFloor(floor.floor, floor.members[0].id, true)
    },
    currentFloor: () => ts.floor
  }
}

export function createStaffTower() {
  return createTower({
    rootId: 'tower-agents-root', prefix: 'agents', title: '数字员工', rows: allFloors.staff,
    agent: true, prefer: 8, listed: allFloors.staff.reduce((sum, floor) => sum + floor.members.length, 0),
    total: staff.total, noun: '名'
  })
}

export function createBotTower() {
  return createTower({
    rootId: 'tower-robots-root', prefix: 'robots', title: bots[0]?.name ?? '机器人', rows: allFloors.bots,
    agent: false, prefer: 7, listed: allFloors.bots.reduce((sum, floor) => sum + floor.members.length, 0),
    total: bots[0]?.total ?? 0, noun: '台'
  })
}

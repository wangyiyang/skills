export const DESKS = [
  { u: -0.58, v: -0.44, zone: 'desk' }, { u: -0.26, v: -0.44, zone: 'desk' },
  { u: 0.06, v: -0.44, zone: 'desk' }, { u: 0.38, v: -0.44, zone: 'desk' },
  { u: -0.58, v: -0.06, zone: 'desk' }, { u: -0.26, v: -0.06, zone: 'desk' },
  { u: 0.06, v: -0.06, zone: 'desk' }, { u: 0.38, v: -0.06, zone: 'desk' },
  { u: -0.58, v: 0.32, zone: 'desk' }, { u: -0.26, v: 0.32, zone: 'desk' },
  { u: 0.06, v: 0.32, zone: 'desk' }, { u: -0.58, v: 0.64, zone: 'desk' }
]
export const LOUNGES = [
  { u: 0.42, v: 0.36, zone: 'lounge' }, { u: 0.68, v: 0.42, zone: 'lounge' },
  { u: 0.34, v: 0.66, zone: 'lounge' }, { u: 0.62, v: 0.68, zone: 'lounge' },
  { u: 0.08, v: 0.66, zone: 'lounge' }, { u: -0.22, v: 0.64, zone: 'lounge' }
]

export const STATUS = {
  working: { label: '工作中', short: '运行' },
  waiting: { label: '等待中', short: '排队' },
  error: { label: '出错', short: '告警' },
  idle: { label: '休息中', short: '待命' },
  done: { label: '完成', short: '完成' }
}

export function placeMembers(members) {
  let desk = 0, lounge = 0
  return members.map((member, index) => {
    const slot = member.status === 'idle' && lounge < LOUNGES.length
      ? LOUNGES[lounge++]
      : desk < DESKS.length ? DESKS[desk++] : LOUNGES[lounge++ % LOUNGES.length]
    return { member, index, u: slot.u, v: slot.v, zone: slot.zone }
  })
}

export function countStatus(members) {
  const counts = { working: 0, waiting: 0, error: 0, idle: 0, done: 0, total: members.length }
  members.forEach(member => { counts[member.status] += 1 })
  return counts
}

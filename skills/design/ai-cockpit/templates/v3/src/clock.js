import { now } from '../../shared/cockpit.js'

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const pad = n => String(n).padStart(2, '0')

export function clockText() {
  const date = now()
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function dateText() {
  const date = now()
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 · ${WEEK[date.getDay()]}`
}

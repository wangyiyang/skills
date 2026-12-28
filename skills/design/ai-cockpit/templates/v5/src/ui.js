// 页面上的小工具：取元素、提示条、时钟。
import { now } from './data.js'

export const el = id => document.getElementById(id)

let toastTimer = null
export function toast(text) {
  const node = el('toast')
  node.textContent = text
  node.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => node.classList.remove('show'), 2600)
}

const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const pad = n => String(n).padStart(2, '0')

export function tickClock() {
  const date = now()
  el('live-clock').textContent = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 · ${WEEK[date.getDay()]} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

// 交互提示音。默认关闭，不引用外部音频。
import { state } from './state.js'

let context = null

function ready() {
  if (!state.sound) return null
  if (!context) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return null
    context = new Audio()
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
  return context
}

function tone(ctx, type, from, to, start, peak, hold, stop) {
  const osc = ctx.createOscillator(), gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + hold)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(peak, start + 0.04)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + stop)
  osc.connect(gain).connect(ctx.destination)
  osc.start(start)
  osc.stop(start + stop + 0.02)
}

export const sound = {
  scan() {
    const ctx = ready(); if (!ctx) return
    const now = ctx.currentTime
    tone(ctx, 'sine', 145, 48, now, 0.11, 0.85, 0.9)
    ;[1320, 1980].forEach((freq, i) => tone(ctx, 'triangle', freq, freq, now + 0.06 + i * 0.09, 0.032, 0.1, 0.46))
  },
  lock() {
    const ctx = ready(); if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.frequency.setValueAtTime(880, now)
    osc.frequency.setValueAtTime(1320, now + 0.045)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.045, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now); osc.stop(now + 0.15)
  },
  beam() {
    const ctx = ready(); if (!ctx) return
    const now = ctx.currentTime
    ;[220, 330, 440, 659.25].forEach((freq, i) => tone(ctx, i % 2 ? 'triangle' : 'sine', freq * 0.92, freq, now, 0.028, 0.45, 1.05))
  },
  fly() {
    const ctx = ready(); if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.frequency.setValueAtTime(220, now)
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.45)
    osc.frequency.exponentialRampToValueAtTime(260, now + 1)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.04, now + 0.25)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now); osc.stop(now + 1.08)
  }
}

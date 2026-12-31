// 保持画面和事件互为逆映射。将文件与 times.json 放在同一目录。
export function makeClock(points) {
  const invalid = !Array.isArray(points) || points.length < 2 ||
    points.some((p, i) => !Array.isArray(p) || p.length !== 2 ||
      p.some((v, j) => !Number.isFinite(v) || (i ? v <= points[i-1][j] : v !== 0)))
  if (invalid) throw Error('时间轴应从 [0,0] 开始，两列均需严格递增')
  const last = points.at(-1)
  function at(t, side) {
    if (!Number.isFinite(t)) throw Error('时间必须是有限数值')
    const to = 1 - side
    if (t <= 0) return 0
    if (t >= last[side]) return last[to]
    let lo = 0, hi = points.length - 1
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (points[mid][side] <= t) lo = mid
      else hi = mid
    }
    const a = points[lo], b = points[hi]
    return a[to] + (b[to] - a[to]) * (t - a[side]) / (b[side] - a[side])
  }
  return {sourceTime: t => at(t, 1), outputTime: t => at(t, 0), duration: last[1]}
}

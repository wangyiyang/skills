export const el=id=>document.getElementById(id)
export const icon=(path,size=18)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
export const arrow=icon('M9 5l7 7-7 7',16)
export const back=icon('M15 5l-7 7 7 7',16)
export const sun=icon('M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M17.6 6.4L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',21)
export const moon=icon('M20.7 14A9 9 0 019.9 3.3 9 9 0 1020.7 14Z',20)
export const close=`<button data-action="close" class="close" aria-label="收起详情">${icon('M6 6l12 12M18 6 6 18',21)}</button>`
// 正文里的数字单独加重
export const emphasize=text=>text.replace(/\d[\d,]*(?:\.\d+)?/g,n=>`<b>${n}</b>`)
export function switcher(options,current,key){
  return `<div class="tabs">${options.map(([id,name])=>`<button data-${key}="${id}" aria-pressed="${id===current}">${name}</button>`).join('')}</div>`
}
let timer
export function notice(text){
  el('notice').textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>{el('notice').textContent=''},2700)
}
export function allocate(weights,total){
  const denominator=weights.reduce((n,v)=>n+v,0)
  let cumulative=0
  return weights.map(v=>{
    const previous=Math.round(cumulative)
    cumulative+=v/denominator*total
    return Math.round(cumulative)-previous
  })
}
let chartId=0
export function chart(series,labels,description,simulated=true){
  const max=Math.max(...series,.00001)
  const span=Math.max(1,series.length-1)
  const pts=series.map((v,i)=>[i*340/span,62-v/max*55])
  const key='wave'+(++chartId)
  const line=pts.map(([x,y],i)=>{
    if(!i) return 'M0 '+y
    const [a,b]=pts[i-1]
    return `C${a+(x-a)*.42},${b} ${x-(x-a)*.42},${y} ${x},${y}`
  }).join(' ')
  const title=series.map((v,i)=>`<rect x="${340*(i-.5)/span}" width="${340/span}" height="65" fill="transparent"><title>${description(i,v)}</title></rect>`).join('')
  return `<figure aria-label="${simulated?'模拟趋势':'入库趋势'}">${simulated?'<small>模拟</small>':''}<svg viewBox="0 0 340 65" preserveAspectRatio="none">
    <defs><linearGradient id="${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".4"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient>
    <pattern id="${key}bar" width="5" height="65" patternUnits="userSpaceOnUse"><path d="M0 0V65" stroke="currentColor" stroke-width="1.4" opacity=".46"/></pattern></defs>
    <path d="M0 10H340M0 36H340M0 62H340" stroke="var(--line)" fill="none" stroke-dasharray="2 3"/>
    <path d="${line} L340 63H0Z" fill="url(#${key})"/>
    <path d="${line} L340 63H0Z" fill="url(#${key}bar)"/>
    <path d="${line}" fill="none" stroke="currentColor" stroke-width="1.95" class="wave"/>${title}</svg>
    <figcaption>${labels.map(s=>'<span>'+s+'</span>').join('')}</figcaption></figure>`
}

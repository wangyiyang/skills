import {skills,units,cases,totals,dimensions,dimensionName,trend} from '../../shared/cockpit.js'

export * from '../../shared/cockpit.js'
export const two=n=>String(n).padStart(2,'0')
// 模拟会改动明细，合计每次现算
export const sum=(rows,key)=>+rows.reduce((n,row)=>n+row[key],0).toFixed(5)
export const members=group=>skills.filter(s=>(typeof group==='number'?s.group:s.status)===group)
export const buckets=Object.entries(dimensionName).filter(([key])=>dimensions[key])
export const state={
  group:null,skill:null,example:0,library:false,unit:null,document:null,category:'',
  sort:'gb',dimension:buckets[0]?.[0],period:trend.days.length?'days':trend.months.length?'months':'',tour:false,light:false,hover:null
}
// 几个案例可能指向同一项技能，正在看的那个优先；案例没写问题时再用技能自己的拍板问题
export function caseOf(skill){
  const found=[cases[state.example],...cases].find(c=>c.skill===skill.index)
  if(found?.question||!skill.question) return found
  return {skill:skill.index,title:found?.title??skill.short,result:found?.result??skill.summary,question:skill.question,advice:skill.advice,note:found?.note??''}
}
export function sortedUnits(){
  const rows=units.filter(u=>!state.category||state.category===u.category)
  return rows.sort((a,b)=>state.sort==='id'?a.id-b.id:b[state.sort]-a[state.sort]||a.id-b.id)
}
export const reduced=matchMedia('(prefers-reduced-motion: reduce)')

// 每秒按实际帧间隔判断一次，升档要求更长的稳定期，避免频繁重建显存资源。
export function qualityController(){
  const scales=[1,.956,.82,.68]
  let level=0,frames=0,elapsed=0,peak=0,headroom=0,stable=3,retry=5
  function observe(dt){
    if(dt<=0||dt>.25)return false
    elapsed+=dt
    peak=Math.max(peak,dt)
    if(++frames<6||elapsed<1)return false
    const average=(elapsed-peak)/(frames-1)
    stable+=elapsed
    headroom=average<.0189?headroom+elapsed:0
    frames=elapsed=peak=0
    if(average>(level===0?.0348:.0295)&&level<scales.length-1){
      if(stable<3&&level===0)retry=Math.min(40,retry*2)
      level++
    }else if(level>0&&headroom>=retry){
      level--
    }else return false
    headroom=stable=0
    return true
  }
  return {observe,get scale(){return scales[level]},get multisample(){return level===0}}
}

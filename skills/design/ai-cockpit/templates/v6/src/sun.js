import {location,demo,now} from '../../shared/cockpit.js'

const rad=Math.PI/180
const minuteMs=60000,offset=Math.round(location.utcOffset*60)
const latitude=location.latitude*rad,longitude=location.longitude
const signed=angle=>angle-360*Math.floor((angle+180)/360)

// 配置的演示时间按所在地的当地时间理解，换到其他时区的电脑上也显示同一刻
export function present(){
  const t=now()
  return t.getTime()-(demo.time?(t.getTimezoneOffset()+offset)*minuteMs:0)
}
export function localTime(epoch){
  const local=Math.floor(epoch/minuteMs)+offset
  const minute=((local%1440)+1440)%1440
  const midnight=new Date((local-minute)*minuteMs)
  return {start:(local-minute-offset)*minuteMs,minute,date:`${midnight.getUTCMonth()+1}月${midnight.getUTCDate()}日`}
}

// USNO 太阳视黄经近似式和 NOAA 本地时角。由 UTC 计算，不使用主机时区。
export function sunAt(epoch){
  const days=epoch/86400000-10957.5
  const anomaly=(357.529+.98560028*days)*rad
  const mean=280.459+.98564736*days
  const lambda=(mean+1.915*Math.sin(anomaly)+.020*Math.sin(2*anomaly))*rad
  const tilt=(23.439-.00000036*days)*rad
  const ra=Math.atan2(Math.cos(tilt)*Math.sin(lambda),Math.cos(lambda))/rad
  const decl=Math.asin(Math.sin(tilt)*Math.sin(lambda))
  const hours=signed((epoch/minuteMs%1440)/4+longitude+signed(mean-ra)-180)
  const cosD=Math.cos(decl),sinD=Math.sin(decl),noon=cosD*Math.cos(hours*rad)
  // 默认镜头面向北，向右为东。光源位置固定在世界坐标，运镜不改变地理朝向。
  const x=-cosD*Math.sin(hours*rad)
  const y=Math.sin(latitude)*sinD+Math.cos(latitude)*noon
  const z=Math.sin(latitude)*noon-Math.cos(latitude)*sinD
  const elevation=Math.asin(y)/rad
  const azimuth=(Math.atan2(x,-z)/rad+360)%360
  return {x,y,z,azimuth,elevation,hours}
}

export const sunAtMinute=(start,minute)=>sunAt(start+minute*minuteMs)
function crossing(lo,hi,after){
  for(let i=0;i<16;i++){
    const mid=(lo+hi)/2
    if(after(mid))hi=mid
    else lo=mid
  }
  return Math.round((lo+hi)/2)
}
export function daylight(start){
  const at=t=>sunAtMinute(start,t)
  // 时区中线与当地经度每差 1 度，正午推迟 4 分钟；均时差一年内不超过 17 分钟
  const expected=720+signed(offset/4-longitude)*4
  const noon=crossing(expected-20,expected+20,t=>at(t).hours>=0)
  // 预报日出日落采用太阳上缘与标准折射，直射光方向仍取太阳中心的几何位置。
  const rise=crossing(0,noon,t=>at(t).elevation>=-.833)
  const set=crossing(noon,1440,t=>at(t).elevation<-.833)
  return {rise,noon,set}
}

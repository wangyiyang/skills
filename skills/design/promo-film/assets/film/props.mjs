import {T,group,box,mesh,cyl,mat,face,rounded,text,label,ball,pi,photo,sun} from './core.mjs'

const white='#fbf8e9', blue='#06354b', mint='#00846b', ember='#ce4d29'
function clip(obj){
  const clip=group(obj,0,2.08,.195)
  const brass=mat('#edaa47',{metalness:.44,roughness:.27})
  box(clip,1.47,.46,.18,0,0,0,brass,.076)
  box(clip,1.39,.1,.2,0,-.13,.048,'#edbf7d',.047)
  for(let i of [-1,1])ball(clip,.055,i*.55,.08,.09,'#a47742')
  mesh(clip,new T.TorusGeometry(.21,.05,12,36),brass,0,.26,0)
}
function sheet(scene,data){
  const form=group(scene)
  box(form,3.88,4.97,.24,0,0,-.18,'#174d56',.15)
  for(let i=0;i<3;i++){
    const page=box(form,3.54,4.42,.054,.022*i,-.08,.056*i,i===2?white:'#e7dabb',.033)
    page.rotation.z=(2-i)*.025
  }
  face(form,3.54,4.42,.044,-.08,.145,(g,w,h)=>{
    text(g,data.site,60,122,40,blue)
    text(g,data.record,w-60,122,36,'#528589','right')
    rounded(g,60,178,w-120,4,1,'#bfcac2')
    text(g,'巡检工单',60,256,60,blue)
    text(g,data.target,47,478,332,blue,'left',750)
    text(g,'号机',w-60,550,60,blue,'right')
    for(let j=0;j<31;j++)g.fillStyle=blue,g.fillRect(67+j*8,746,j%3===0?5:3,84)
    text(g,'影像核验',65,876,32,'#426064')
    rounded(g,425,730,260,122,16,'#ede8d9')
  },768)
  clip(form)
  const stamps=['已勾选','请核对','不匹配','待核对','已归档'].map((s,i)=>{
    const tint=[mint,ember,ember,'#b86b0f',mint][i]
    return face(form,1.56,.83,.813,-1.51,.174,(g,w,h)=>{
      rounded(g,17,17,w-34,h-34,25,tint)
      rounded(g,26,26,w-52,h-52,17,white)
      text(g,s,w/2,h/2+3,113,tint,'center',750)
    },480)
  })
  return {form,stamps}
}
function pen(parent){
  const p=group(parent)
  cyl(p,.081,.081,2.8,0,0,0,'#ed8743',8)
  cyl(p,.081,.008,.34,0,-1.57,0,'#f3ce93',8)
  cyl(p,.028,.002,.12,0,-1.716,0,blue,8)
  cyl(p,.085,.085,.23,0,1.32,0,'#e8aa58')
  cyl(p,.079,.079,.16,0,1.51,0,'#c34632')
  return p
}
function still(field,renderer,number){
  const sign=field.main.sign
  const parent=sign.parent
  const over=label(parent,.50,.312,0,1.53,.342,number,'#ffffff',.98)
  sign.visible=false
  const cam=photo(field.scene,[0,1.53,.30],[0,1.53,1.38],46)
  renderer.render(field.scene,cam)
  const paper=document.createElement('canvas')
  paper.width=960;paper.height=960
  const image=renderer.domElement
  paper.getContext('2d').drawImage(image,(image.width-image.height)/2,0,image.height,image.height,0,0,960,960)
  parent.remove(over);sign.visible=true
  over.material.map.dispose();over.material.dispose();over.geometry.dispose()
  return paper
}
function card(scene,field,renderer,data){
  const print=group(scene)
  box(print,4,4.62,.088,0,0,0,white,.04)
  const shots=[data.mismatch,data.target].map(n=>{
    const picture=still(field,renderer,n)
    return face(print,3.68,3.68,0,.285,.048,(g,w,h)=>g.drawImage(picture,0,0,w,h),1024)
  })
  const mask=group(print,-.92,.285,.08)
  box(mask,1.88,3.73,.048,0,0,0,'#e6c67f',.04)
  face(mask,1.85,3.70,0,0,.027,(g,w,h)=>{
    for(let i=-10;i<35;i++){
      g.fillStyle='#c4954d52'
      g.beginPath();g.moveTo(0,60*i);g.lineTo(w,60*i+w);g.lineTo(w,60*i+w+12);g.lineTo(0,60*i+12);g.fill()
    }
    text(g,'?',w/2,h/2,290,'#916028','center',800)
  },512)
  face(print,3.55,.59,0,-1.93,.049,(g,w,h)=>{
    text(g,'现场照片',0,h*.55,65,blue)
    rounded(g,534,h*.53-11,22,22,11,ember)
    text(g,'CAM  01',w,h*.55,45,blue,'right')
  })
  const clip=box(print,.92,.32,.05,.39,2.28,.075,'#edba73',.02)
  clip.rotation.z=.14
  return {print,mask,shots}
}
export function kit(field,renderer,data){
  const scene=new T.Scene()
  sun(scene,-5,6,8,6,'#ffebd2','#fffcfa','#dee5ec')
  const camera=photo(scene,[0,0,0],[0,0,12],33)
  const paper=sheet(scene,data), snapshot=card(scene,field,renderer,data)
  const pencil=pen(scene)
  return {scene,camera,pencil,...paper,...snapshot}
}

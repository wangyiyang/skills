import {T,pi,box,cyl,group,mesh,mat,rand,sun,label,ball,sky,texture,clamp} from './core.mjs'

function blade(hub,turn){
  const pivot=group(hub)
  pivot.rotation.z=turn
  const shape=new T.Shape()
  shape.moveTo(-.059,.106)
  shape.lineTo(-.15,.77)
  shape.bezierCurveTo(-.158,1.25,-.02,2.24,.10,2.945)
  shape.lineTo(.153,2.945)
  shape.bezierCurveTo(.13,1.9,.09,1.28,.093,.24)
  shape.lineTo(.06,.106)
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:.055,bevelThickness:.025,bevelSize:.015,bevelSegments:2})
  const part=mesh(pivot,geo,'#fbfcf7')
  part.rotation.y=.14
  for(let j=0;j<2;j++){
    const stripe=box(pivot,.106-j*.019,.088,.118,.094+.017*j,2.68+.14*j,.02,'#e35e36',.011)
    stripe.rotation.z=-.05
  }
}
function turbine(p,x,z,number){
  const pole=group(p,x,0,z)
  const rotor=group(pole,0,5.22,.64)
  cyl(pole,.122,.36,5.18,0,2.59,0,'#fbf9ee',48)
  cyl(pole,.38,.415,.53,0,.265,0,'#19586b')
  cyl(pole,.389,.392,.065,0,.515,0,'#ffc56f')
  cyl(pole,.129,.136,.15,0,4.97,0,'#eb6639')
  box(pole,.535,.475,1.13,0,5.22,-.12,'#f0f6f0',.13)
  box(pole,.541,.11,.55,0,5.22,-.295,'#0b6578',.044)
  for(let i=0;i<3;i++)blade(rotor,2*pi*i/3)
  ball(rotor,.244,0,0,.075,'#ffffff').scale.z=1.2
  cyl(rotor,.077,.09,.15,0,0,.31,'#dc5f43').rotation.x=pi/2
  box(pole,.56,.39,.106,0,1.53,.281,'#15566b',.035)
  const sign=label(pole,.5,.312,0,1.53,.34,number,'#ffffff',.98)
  for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2)
    ball(pole,.013,.248*i,1.53+.16*j,.336,'#f6bd66')
  return {pole,rotor,sign}
}
function surface(z,x){
  return -.08+.22*Math.sin(x*.54)*Math.cos(z*.57)+.086*Math.sin(z+x)
    +clamp((-z-7)/19)*(1+.53*Math.cos(x*.38-z*.2))
}
function meadow(scene){
  const geo=new T.PlaneGeometry(104,82,106,92)
  geo.rotateX(-pi/2)
  const p=geo.attributes.position, colors=[]
  const from=new T.Color('#5d9970'),to=new T.Color('#cadf80')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)-16
    p.setZ(i,z)
    p.setY(i,surface(z,x))
    const r=.47+.22*Math.cos(x*.8-z*.42)+.29*Math.cos(z*.38+.36*x)
    colors.push(...from.clone().lerp(to,r).toArray())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  const grass=mesh(scene,geo,mat('#ffffff',{vertexColors:true,flatShading:true}))
  grass.castShadow=false
  const track=[]
  for(let i=0;i<125;i++){
    const z=-i*.26+14, x=3+Math.sin(z*.46)*1.89
    track.push(new T.Vector3(x,surface(z,x)+.055,z))
  }
  const road=mesh(scene,new T.TubeGeometry(new T.CatmullRomCurve3(track),128,.28,16,false),'#e7c898')
  const vertices=road.geometry.attributes.position
  for(let j=0;j<vertices.count;j++){
    const y=surface(vertices.getZ(j),vertices.getX(j))
    vertices.setY(j,y+.01+(vertices.getY(j)-y)*.11)
  }
  road.geometry.computeVertexNormals()
  for(const k of [0,1,2]){
    const rand01=rand(312+k)
    const spruces=new T.InstancedMesh(new T.ConeGeometry(.206,.95,7),mat(['#205d50','#388066','#3e8769'][k]),300)
    const temp=new T.Object3D()
    for(let i=0;i<300;i++){
      const x=(rand01()-.5)*67, z=-rand01()*35+2, h=.25+rand01()*.95
      temp.position.set(x,surface(z,x)+h*.34,z)
      temp.scale.setScalar(Math.abs(x)<1.9&&z>-2||Math.abs(x-3-Math.sin(z*.46)*1.89)<.45?0:h)
      temp.updateMatrix()
      spruces.setMatrixAt(i,temp.matrix)
    }
    spruces.castShadow=true;scene.add(spruces)
  }
}
function landscape(scene){
  const r=rand(71)
  for(let row=0;row<3;row++){
    const n=60
    const base=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat(['#76959a','#8197a5','#9bb1be'][row]),n)
    const dummy=new T.Object3D()
    for(let j=0;j<n;j++){
      const radius=48+row*14+r()*6
      const x=Math.sin(j*.13)*radius, z=-Math.cos(j*.13)*radius
      dummy.position.set(x,-.55,z)
      dummy.rotation.y=r()
      dummy.scale.set(7+r()*10,3+r()*7+row*3,6+r()*10)
      dummy.updateMatrix();base.setMatrixAt(j,dummy.matrix)
    }
    scene.add(base)
  }
}
function shelter(scene,x,z){
  const hut=group(scene,x,surface(z,x),z)
  box(hut,1.7,.68,.94,0,.34,0,'#fff5df')
  for(const dir of [-1,1])box(hut,1.9,.075,.64,0,.81,.256*dir,'#d46039').rotation.x=.42*dir
  for(let j=-1;j<=1;j++)box(hut,.31,.29,.018,.51*j,.37,.48,'#185268')
  cyl(hut,.044,.043,1.56,1,.78,0,'#f3f0ea')
  cyl(hut,.12,.056,.52,1.22,1.45,0,'#ff6d36').rotation.z=-1.74
}
function clouds(scene){
  const map=texture(512,256,(g,w,h)=>{
    const r=rand(7717);g.scale(w,h)
    for(let i=0;i<73;i++){
      const x=.2+.6*r(),y=.37+.23*r(),r0=.065+.12*r()
      const d=g.createRadialGradient(x,y,0,x,y,r0)
      d.addColorStop(0,'#ffffffa5');d.addColorStop(1,'#fff9df00')
      g.fillStyle=d;g.fillRect(0,0,1,1)
    }
  })
  const material=new T.SpriteMaterial({map,opacity:.72,transparent:true,depthWrite:false})
  const list=[]
  for(let i=0;i<10;i++){
    const c=new T.Sprite(material)
    c.position.set((i-4)*9,6+i%3*2,-17-3*(i%4))
    c.scale.set(24,7,1);scene.add(c);list.push(c)
  }
  return list
}
export function buildField(info){
  const scene=new T.Scene()
  const {key,fill}=sun(scene,-6,10,5,10,'#ffe5bf','#fffaff','#cad9cc')
  scene.background=sky('#237bbe','#d4eff3','#ffdea3')
  scene.fog=new T.FogExp2('#cfe4ea',.027)
  meadow(scene);landscape(scene);shelter(scene,-3.1,-1.35)
  const cloudsList=clouds(scene)
  const main=turbine(scene,0,0,info.target)
  const missing=label(main.pole,.5,.312,0,1.53,.34,'  '+info.target.at(-1),'#ffffff',.98)
  missing.visible=false
  const row=[main]
  for(const [i,[x,z]] of [[-17,-6],[6,-7],[-14,-13],[13,-11],[2,-22],[-5,-28],[20,-18]].entries()){
    const item=turbine(scene,x,z,i===1?info.mismatch:String(9+i))
    item.pole.position.y=surface(z,x)
    row.push(item)
  }
  const haze=new T.Color('#dce9ed')
  function animate(t,fog){
    row.forEach(({rotor},i)=>{rotor.rotation.z=.38+i*1.2-t*(.61+.22*Math.sin(i*1.3))})
    cloudsList.forEach((o,i)=>o.position.x=(i-4)*9+t*.105)
    scene.fog.density=.026+.14*fog
    key.intensity=2.43-fog*1.87;fill.intensity=1.98+.35*fog
    scene.fog.color.lerpColors(new T.Color('#cfe4ea'),haze,fog)
  }
  return {scene,animate,main,missing}
}

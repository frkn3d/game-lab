import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, InstancedMesh,
  PlaneGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry, ConeGeometry,
  Object3D, Vector4, Color, DoubleSide, DynamicDrawUsage, Points, ShaderMaterial,
  AdditiveBlending, Group
} from '../../../vendor/three/three.module.min.js';
import { settings, heightAt, pathDistance, seeded, clamp } from '../logic/movement.js';

const SIZE=settings.world, HALF=SIZE*.5, CELL=8;
const color=new Color();
const dummy=new Object3D();

function standard(params={}) {
  return new MeshStandardMaterial({roughness:.88,metalness:0,...params});
}
function batch(scene,geometry,material,items,cast=true,receive=true) {
  const mesh=new InstancedMesh(geometry,material,items.length);
  for(let i=0;i<items.length;i++){
    const o=items[i];
    dummy.position.set(o.x,o.y,o.z);
    dummy.rotation.set(o.rx||0,o.ry||0,o.rz||0);
    dummy.scale.set(o.sx||1,o.sy||1,o.sz||1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    if(o.c!==undefined)mesh.setColorAt(i,color.set(o.c));
  }
  mesh.castShadow=cast;mesh.receiveShadow=receive;mesh.computeBoundingSphere();
  scene.add(mesh);return mesh;
}
function irregularGeometry(detail,amount) {
  const geo=new IcosahedronGeometry(1,detail),p=geo.attributes.position;
  const cs=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const n=Math.sin(x*7.8+y*4.7-z*6.1)*Math.cos(z*8.2+y*5.3);
    const scale=1+amount*n+amount*.35*Math.sin(x*15+z*11);
    p.setXYZ(i,x*scale,y*scale,z*scale);
    const v=.81+.15*(y*.5+.5)+.08*n;
    cs.push(v,v,v);
  }
  geo.setAttribute('color',new Float32BufferAttribute(cs,3));
  return geo;
}
function terrain(scene,trees){
  const geo=new PlaneGeometry(SIZE,SIZE,128,128).rotateX(-Math.PI/2);
  const pos=geo.attributes.position,cs=[];
  const moss=new Color('#456239'),sun=new Color('#8d9e55'),dark=new Color('#344c33'),earth=new Color('#a88b62'),edge=new Color('#756d40');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=heightAt(x,z);
    pos.setY(i,y);
    const n=.5+.25*Math.sin(x*.37+Math.cos(z*.28)*2)+.20*Math.sin(z*.61-x*.17);
    color.copy(moss).lerp(sun,clamp(n,0,1)*.7);
    const shade=.5+.5*Math.cos(x*.73+z*.54);
    color.lerp(dark,shade*.15);
    const d=pathDistance(x,z),width=1.22+.20*Math.sin(z*.7);
    const w=1-clamp((d-width)/.65,0,1);
    if(w>0)color.lerp(edge,Math.min(1,w*2)).lerp(earth,w*w*.92);
    for(const t of trees){
      const dx=x-t.x,dz=z-t.z,dist2=dx*dx+dz*dz;
      if(dist2<4)color.multiplyScalar(1-.20*(1-Math.sqrt(dist2)/2));
    }
    cs.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new Float32BufferAttribute(cs,3));geo.computeVertexNormals();
  const mat=standard({vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 vGround;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGround = position.xz;');
    s.fragmentShader='varying vec2 vGround;\nfloat grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat soilNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);}\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat grain1=soilNoise(vGround*52.); float grain2=soilNoise(vGround*9.); diffuseColor.rgb *= .83+.15*grain1+.21*grain2;');
  };
  const mesh=new Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
}
function grassGeometry(){
  const rand=seeded(742),p=[],cs=[],flex=[],indices=[];
  const root=new Color('#283f27'),mid=new Color('#708b45'),tip=new Color('#bfd086');
  for(let b=0;b<5;b++){
    const a=b*2.399+rand()*.35,dx=Math.cos(a),dz=Math.sin(a),sideX=-dz,sideZ=dx;
    const h=.33+rand()*.33,w=.045+rand()*.037,curve=.17+rand()*.19;
    const bx=dx*(.02+rand()*.075),bz=dz*(.02+rand()*.075);
    let start=p.length/3;
    for(let s=0;s<=3;s++){
      const f=s/3,y=h*f,bend=curve*f*f,half=w*Math.pow(1-f,.68)+.001;
      color.copy(root).lerp(mid,Math.min(1,f*2)).lerp(tip,Math.max(0,(f-.48)/.52)*.78);
      color.multiplyScalar(.88+rand()*.16);
      for(let j=-1;j<=1;j+=2){
        p.push(bx+dx*bend+sideX*half*j,y,bz+dz*bend+sideZ*half*j);
        cs.push(color.r,color.g,color.b);flex.push(f);
      }
      if(s<3){const k=start+s*2;indices.push(k,k+2,k+1,k+1,k+2,k+3)}
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('color',new Float32BufferAttribute(cs,3));
  geo.setAttribute('bladeFlex',new Float32BufferAttribute(flex,1));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
function grassSystem(scene,solids,random){
  const chunks=[],geometry=grassGeometry();
  const trail=Array.from({length:8},()=>new Vector4(1000,1000,.85,0));
  const uniforms={uWindTime:{value:0},uWind:{value:1},uTrail:{value:trail}};
  const mat=standard({vertexColors:true,side:DoubleSide,roughness:.98});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='attribute float bladeFlex;\nuniform float uWindTime;\nuniform float uWind;\nuniform vec4 uTrail[8];\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',String.raw`#include <begin_vertex>
      vec2 origin=instanceMatrix[3].xz;
      float f=bladeFlex;
      float wave=sin(dot(origin,vec2(.68,.31))-uWindTime*1.65);
      float gust=.55+.32*wave+.13*sin(dot(origin,vec2(-.15,.95))-uWindTime*2.3);
      vec2 push=vec2(.91,.42)*(gust*uWind*.26+sin(uWindTime*3.+origin.x*2.)*.025);
      float flatten=0.;
      for(int k=0;k<8;k++){
        vec2 d=origin-uTrail[k].xy;
        float dis=length(d);
        float hit=(1.-smoothstep(.05,uTrail[k].z,dis))*uTrail[k].w;
        push+=d/max(dis,.04)*hit*.48;
        flatten=max(flatten,hit*.65);
      }
      vec2 axisX=normalize(instanceMatrix[0].xz);
      vec2 axisZ=normalize(instanceMatrix[2].xz);
      transformed.xz+=vec2(dot(push,axisX),dot(push,axisZ))*f*f;
      transformed.y*=1.-flatten*f;
    `);
  };
  const palettes=['#d4e3b4','#eddfac','#d0e2bd','#c5dbab','#bcdac0','#e2e7bd','#d7e5c6'];
  let total=0;
  for(let cz=-HALF;cz<HALF;cz+=CELL)for(let cx=-HALF;cx<HALF;cx+=CELL){
    const items=[];
    for(let i=0;i<590;i++){
      const x=cx+random()*CELL,z=cz+random()*CELL,d=pathDistance(x,z);
      const cluster=.5+.5*Math.sin(x*.6+Math.cos(z*.41)*2);
      if(d<1.12+random()*.37||(random()<.06+(1-cluster)*.15))continue;
      let blocked=false;
      for(const o of solids){const dx=x-o.x,dz=z-o.z;if(dx*dx+dz*dz<(o.r*.8)**2){blocked=true;break}}
      if(blocked)continue;
      const scale=(.63+random()*.85)*(.82+cluster*.28)*(d<1.8?.70:1);
      items.push({x,z,y:heightAt(x,z)-.015,ry:random()*Math.PI*2,sx:scale,sy:scale,sz:scale,c:palettes[Math.floor(random()*palettes.length)]});
    }
    if(items.length===0)continue;
    const mesh=batch(scene,geometry,mat,items,false,true);
    // Wind may extend a blade beyond its static bounding sphere.
    mesh.boundingSphere.radius+=1;
    chunks.push({mesh,count:items.length,x:cx+CELL*.5,z:cz+CELL*.5});total+=items.length;
  }
  let trailAge=0,quality=1;
  const update=(t,dt,x,z,wind,rabbits)=>{
    uniforms.uWindTime.value=t;uniforms.uWind.value=wind;
    trail[0].set(x,z,.82,1);
    trailAge+=dt;
    if(trailAge>=.22){
      trailAge=0;
      for(let i=5;i>1;i--)trail[i].copy(trail[i-1]);
      trail[1].set(x,z,.64,.86);
    }
    for(let i=1;i<=5;i++)trail[i].w*=Math.exp(-dt*.72);
    let a=null,b=null,da=100,db=100;
    if(rabbits)for(const rabbit of rabbits){const r=rabbit.s,d=(r.x-x)**2+(r.z-z)**2;if(d<da){b=a;db=da;a=r;da=d}else if(d<db){b=r;db=d}}
    if(a)trail[6].set(a.x,a.z,.34,.53);else trail[6].w=0;
    if(b)trail[7].set(b.x,b.z,.34,.53);else trail[7].w=0;
    const radius=quality===0?20:27;
    for(const b of chunks){
      const d2=(b.x-x)**2+(b.z-z)**2;
      b.mesh.visible=d2<radius*radius;
      // Limit overdraw, not simulation quality; instances are seeded in random order.
      b.mesh.count=Math.floor(b.count*(quality===0?.48:quality===2?.90:.70));
    }
  };
  return {update,total,setQuality(q){quality=q}};
}
function scenery(scene,trees,rocks,random) {
  const wood=standard({color:'#ffffff'}),foliage=standard({vertexColors:true,color:'#ffffff'}),stone=standard({vertexColors:true,color:'#ffffff'});
  const trunks=[],roots=[],branches=[],crowns=[],bushes=[],stones=[],pebbles=[],flowerStems=[],flowerHeads=[];
  const treeColors=['#54784a','#607d48','#6a894b','#799356','#486e49'];
  for(const t of trees){
    const {x,z,s}=t,y=heightAt(x,z),lean=(random()-.5)*.13;
    trunks.push({x,y:y+1.6*s,z,sx:.22*s,sy:3.2*s,sz:.22*s,rz:lean,c:'#66513b'});
    trunks.push({x,y:y+.29*s,z,sx:.38*s,sy:.58*s,sz:.38*s,c:'#544a36'});
    for(let i=0;i<4;i++){
      const a=i*Math.PI*.5+random()*.4;
      roots.push({x:x+Math.cos(a)*.31*s,z:z+Math.sin(a)*.31*s,y:y+.08*s,sx:.42*s,sy:.13*s,sz:.13*s,ry:-a,c:'#5b5137'});
    }
    for(let i=0;i<5;i++){
      const a=i*2.399+random()*.2,rx=Math.sin(a)*.64,rz=-Math.cos(a)*.64;
      branches.push({x:x+Math.cos(a)*.47*s,y:y+2.25*s,z:z+Math.sin(a)*.47*s,sx:.09*s,sy:1.7*s,sz:.09*s,rx,rz,c:'#6c563b'});
      const r=.85+random()*.35;
      crowns.push({x:x+Math.cos(a)*.90*s,y:y+(2.86+random()*.55)*s,z:z+Math.sin(a)*.90*s,sx:r*s,sy:(.75+random()*.52)*s,sz:r*s,ry:a,rz:(random()-.5)*.4,c:treeColors[(i+t.variant)%treeColors.length]});
    }
    crowns.push({x,y:y+3.88*s,z,sx:1.19*s,sy:1.27*s,sz:1.10*s,ry:random()*6.28,c:treeColors[t.variant%treeColors.length]});
  }
  for(const o of rocks)stones.push({x:o.x,y:heightAt(o.x,o.z)+o.r*.32,z:o.z,sx:o.r,sy:o.r*.76,sz:o.r*.78,ry:random()*6.28,rz:(random()-.5)*.22,c:random()<.55?'#868b77':'#a4a18c'});
  for(let i=0;i<900;i++){
    const x=(random()-.5)*SIZE,z=(random()-.5)*SIZE,d=pathDistance(x,z);
    if(d<1.48&&random()<.8){let r=.03+random()*.065;pebbles.push({x,z,y:heightAt(x,z)+.012,sx:r,sy:r*.37,sz:r*.75,ry:random()*6.28,c:random()<.5?'#b7a38a':'#77755e'})}
    else if(d>2&&random()<.17){
      const s=.22+random()*.30;
      for(let j=0;j<3;j++){const a=j*2.399; bushes.push({x:x+Math.cos(a)*s*.4,z:z+Math.sin(a)*s*.4,y:heightAt(x,z)+s*.42,sx:s*.75,sy:s*.65,sz:s*.75,ry:a,c:random()<.5?'#648447':'#849956'})}
    }
  }
  for(let i=0;i<650;i++){
    const z=(random()-.5)*SIZE,center=2.6*Math.sin(z*.125)+1.1*Math.sin(z*.32),x=center+(random()<.5?-1:1)*(1.7+random()*9);
    if(Math.sin(x*.62+z*.4)<-.25)continue;
    const y=heightAt(x,z),h=.2+random()*.27,s=.045+random()*.032;
    flowerStems.push({x,y:y+h*.5,z,sx:.011,sy:h,sz:.011,c:'#677e42'});
    flowerHeads.push({x,y:y+h,z,sx:s,sy:s*.46,sz:s,ry:random()*6.28,c:random()<.4?'#d5bce4':random()<.6?'#f4dfa0':'#f2eee0'});
  }
  batch(scene,new CylinderGeometry(.46,1,1,9),wood,trunks);
  batch(scene,new IcosahedronGeometry(1,0),wood,roots);
  batch(scene,new CylinderGeometry(.45,1,1,7),wood,branches);
  batch(scene,irregularGeometry(1,.14),foliage,crowns);
  batch(scene,irregularGeometry(1,.13),foliage,bushes,false);
  batch(scene,irregularGeometry(1,.20),stone,stones);
  batch(scene,irregularGeometry(0,.10),stone,pebbles,false);
  batch(scene,new CylinderGeometry(1,1,1,5),wood,flowerStems,false);
  const petalGeo=new SphereGeometry(1,7,4);
  batch(scene,petalGeo,wood,flowerHeads,false);
}
function ancientStones(scene,solids){
  // A small ruined waymarker: the only constructed element in the meadow.
  const rock=standard({color:'#a09f90',roughness:1}),moss=standard({color:'#617c42'}),geo=irregularGeometry(1,.14);
  const centerX=-4.6,centerZ=-5.4;
  const stones=[],mosses=[];
  for(let i=0;i<9;i++){
    const a=i*Math.PI*2/9,x=centerX+Math.cos(a)*1.9,z=centerZ+Math.sin(a)*1.9;
    stones.push({x,y:heightAt(x,z)+.13,z,sx:.36,sy:.27,sz:.26,ry:a,c:'#bbb6a1'});
  }
  for(let sign=-1;sign<=1;sign+=2){
    const x=centerX+sign*.74,z=centerZ;
    for(let i=0;i<4;i++)stones.push({x,y:heightAt(x,z)+.28+i*.38,z,sx:.35,sy:.25,sz:.34,ry:.14*sign*i,c:'#a8a797'});
    mosses.push({x,y:heightAt(x,z)+1.65,z,sx:.37,sy:.13,sz:.32,c:'#6c8b54'});
    solids.push({x,z,r:.35});
  }
  stones.push({x:centerX,y:heightAt(centerX,centerZ)+1.85,z:centerZ,sx:1.03,sy:.28,sz:.34,rz:.08,c:'#a2a193'});
  batch(scene,geo,rock,stones);batch(scene,geo,moss,mosses,false);
}
function motes(scene,random){
  const count=100,p=new Float32Array(count*3),phase=new Float32Array(count);
  for(let i=0;i<count;i++){p[i*3]=(random()-.5)*SIZE;p[i*3+1]=random()*2+.35;p[i*3+2]=(random()-.5)*SIZE;phase[i]=random()*6.28}
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(p,3));geometry.setAttribute('phase',new Float32BufferAttribute(phase,1));
  const mat=new ShaderMaterial({
    uniforms:{uTime:{value:0},uDpr:{value:1}},
    vertexShader:'attribute float phase; uniform float uTime; uniform float uDpr; varying float vAlpha; void main(){vec3 p=position; p.x+=sin(uTime*.42+phase)*.6; p.z+=cos(uTime*.32+phase)*.7; p.y+=sin(uTime*.8+phase)*.24; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=uDpr*(2.+1.5*sin(phase+uTime*.5));vAlpha=.35+.3*sin(phase+uTime*.7);}',
    fragmentShader:'varying float vAlpha; void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.89,.57,(1.-smoothstep(.03,.5,d))*vAlpha);}',
    transparent:true,depthWrite:false,blending:AdditiveBlending
  });
  const mesh=new Points(geometry,mat);scene.add(mesh);
  return {update(t,dpr){mat.uniforms.uTime.value=t;mat.uniforms.uDpr.value=dpr},setQuality(q){mesh.visible=q>0}};
}
export function createWorld(scene){
  const random=seeded(824621),trees=[],rocks=[],solids=[];
  for(let i=0;i<175;i++){
    const x=(random()-.5)*(SIZE-5),z=(random()-.5)*(SIZE-5);
    if(pathDistance(x,z)<2.7||x*x+z*z<36||(x+4.6)**2+(z+5.4)**2<13)continue;
    let near=false;for(const b of trees){if((b.x-x)**2+(b.z-z)**2<9){near=true;break}}
    if(near)continue;
    const s=.75+random()*.55,o={x,z,s,r:.29*s,variant:Math.floor(random()*5)};
    trees.push(o);solids.push(o);
  }
  for(let i=0;i<110;i++){
    const x=(random()-.5)*(SIZE-3),z=(random()-.5)*(SIZE-3);
    if(pathDistance(x,z)<1.8||x*x+z*z<8)continue;
    const r=.17+random()*.45,o={x,z,r};rocks.push(o);solids.push(o);
  }
  terrain(scene,trees);scenery(scene,trees,rocks,random);ancientStones(scene,solids);
  const grass=grassSystem(scene,solids,random),particles=motes(scene,random);
  return {solids,grassCount:grass.total,
    update(time,dt,x,z,wind,dpr,rabbits){grass.update(time,dt,x,z,wind,rabbits);particles.update(time,dpr)},
    setQuality(q){grass.setQuality(q);particles.setQuality(q)}
  };
}

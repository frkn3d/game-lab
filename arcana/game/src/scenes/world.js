import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial, InstancedMesh,
  PlaneGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry, ConeGeometry,
  Object3D, Vector4, Color, DoubleSide, DynamicDrawUsage, Points, ShaderMaterial,
  AdditiveBlending, Group
} from '../../../vendor/three/three.module.min.js';
import { settings, heightAt, pathDistance, seeded, clamp } from '../logic/movement.js';
import {createArtAtlas,createSoilTexture,cardGeometry,canopyGeometry} from './art-atlas.js';

import {createDetailedSoil,createBarkTexture,createCrownTexture,organicCrownGeometry,silverField,bladeTuft} from './cinematic-art.js';
import {WIND_GLSL} from '../logic/wind-field.js';
const SIZE=settings.world, HALF=SIZE*.5, CELL=8;
const color=new Color();
const dummy=new Object3D();
const tints=['#e2efd6','#e9ecc6','#d3e8cc','#f0e7c5','#c9e5cf','#e4edcc'].map(c=>new Color(c));
const terrainPalette={dark:new Color('#345a41'),meadow:new Color('#6d914b'),sun:new Color('#aeb56e'),edge:new Color('#8b8454'),soil:new Color('#bba185'),worn:new Color('#d9c3a0')};
function canopyShade(x,z,trees){
  let shadow=0;
  for(const t of trees){
    const dx=x-t.x-1.25*t.s,dz=z-t.z+.95*t.s;
    if(Math.abs(dx)>3.6*t.s||Math.abs(dz)>3.6*t.s)continue;
    const d2=(dx*dx*.75+dz*dz*1.15)/(t.s*t.s);
    const h=clamp(1-d2/11,0,1);shadow=Math.max(shadow,h*h*.43);
  }
  return 1-shadow;
}
function tuftTint(x,z,trees,i){
  const broad=.5+.5*Math.sin(x*.24+Math.cos(z*.18)*1.8);
  const shade=canopyShade(x,z,trees);
  return color.copy(tints[i%tints.length]).multiplyScalar(shade*(.80+.20*broad)).getHex();
}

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
  geo.computeVertexNormals();return geo;
}
function terrain(scene,trees){
  const geo=new PlaneGeometry(SIZE,SIZE,96,96).rotateX(-Math.PI/2);
  const pos=geo.attributes.position,cs=[];
  const {dark,meadow,sun,edge,soil,worn}=terrainPalette;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=heightAt(x,z);
    pos.setY(i,y);
    const n=clamp(.48+.27*Math.sin(x*.28+Math.cos(z*.24)*1.8)+.17*Math.sin(z*.66-x*.21),0,1);
    color.copy(dark).lerp(meadow,.30+n*.65).lerp(sun,Math.max(0,(n-.55)*.62));
    const d=pathDistance(x,z),width=1.16+.16*Math.sin(z*.7)+.12*Math.sin(z*1.86);
    const w=1-clamp((d-width)/.54,0,1),smooth=w*w*(3-2*w);
    if(w>0){
      color.lerp(edge,Math.min(1,w*2)).lerp(soil,smooth);
      const wear=clamp(1-Math.abs(d-.50)/.48,0,1)*smooth;
      color.lerp(worn,wear*.44);
    }
    color.multiplyScalar(canopyShade(x,z,trees));
    cs.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new Float32BufferAttribute(cs,3));geo.computeVertexNormals();
  const mat=new MeshLambertMaterial({vertexColors:true,map:createDetailedSoil()});
  const mesh=new Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
}
function grassSystem(scene,solids,trees,random,atlas){
  const chunks=[],nearGeometry=bladeTuft(920,true),geometries=[cardGeometry([0,1],.78,1.00),cardGeometry([1,7],.83,1.12),cardGeometry([7,0],.76,.94)];
  const trail=Array.from({length:9},()=>new Vector4(1000,1000,.85,0));
  const uniforms={uWindTime:{value:0},uWind:{value:1},uTrail:{value:trail}};
  const mat=new MeshBasicMaterial({map:atlas,alphaTest:.39,side:DoubleSide,toneMapped:false});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=WIND_GLSL+'\n'+'varying float vBreeze;\nvarying float vBladeHeight;\nattribute float bladeFlex;\nuniform float uWindTime;\nuniform float uWind;\nuniform vec4 uTrail[9];\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',String.raw`#include <begin_vertex>
      vec2 origin=instanceMatrix[3].xz;
      float f=bladeFlex;
      float wave=sin(dot(origin,vec2(.49,.26))-uWindTime*1.30);
      float sweep=smoothstep(-.8,.9,wave);
      float gust=arcanaWind(origin,uWindTime);
      vec2 push=vec2(.91,.42)*(gust*uWind*.43+sin(uWindTime*3.7+origin.x*1.7+f*3.)*.039);
      float flatten=0.;
      for(int k=0;k<9;k++){
        vec2 d=origin-uTrail[k].xy;
        float dis=length(d);
        float hit=(1.-smoothstep(.05,uTrail[k].z,dis))*uTrail[k].w;
        push+=d/max(dis,.04)*hit*.66;
        flatten=max(flatten,hit*.72);
      }
      vec2 axisX=normalize(instanceMatrix[0].xz);
      vec2 axisZ=normalize(instanceMatrix[2].xz);
      transformed.xz+=vec2(dot(push,axisX),dot(push,axisZ))*f*f;
      transformed.y*=1.-flatten*f;
      vBreeze=gust*f;vBladeHeight=f;
    `);
    s.fragmentShader='varying float vBreeze;\nvarying float vBladeHeight;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat tip=smoothstep(.46,1.,vBladeHeight);\n diffuseColor.rgb *= .88 + vBladeHeight*.12 + vBreeze*.13;\n diffuseColor.rgb += vec3(.035,.032,.009)*tip*vBreeze;');
  };
  const nearMat=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false});nearMat.onBeforeCompile=mat.onBeforeCompile;nearMat.customProgramCacheKey=()=> 'silver-near';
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
      const scale=(.66+random()*.76)*(.88+cluster*.23);
      const tall=.71+.40*silverField(x,z)+.32*Math.pow(.5+.5*Math.sin(x*.28-z*.37),2);
      const edge=.46+.54*clamp((d-1.12)/1.0,0,1);
      items.push({x,z,y:heightAt(x,z)-.015,ry:.53+(random()-.5)*1.5,sx:scale,sy:scale*tall*edge,sz:scale,c:tuftTint(x,z,trees,Math.floor(random()*tints.length))});
    }
    if(items.length===0)continue;
    const geometry=geometries[Math.floor(random()*geometries.length)];
    const mesh=batch(scene,geometry,mat,items,false,false);
    const near=batch(scene,nearGeometry,nearMat,items,false,false);near.boundingSphere.radius+=1.7;near.visible=false;
    // Wind may extend a blade beyond its static bounding sphere.
    mesh.boundingSphere.radius+=1.7;
    chunks.push({mesh,near,count:items.length,x:cx+CELL*.5,z:cz+CELL*.5});total+=items.length;
  }
  let trailAge=0,quality=1;
  const update=(t,dt,x,z,wind,rabbits,signals)=>{
    uniforms.uWindTime.value=t;uniforms.uWind.value=wind;
    trail[0].set(x,z,1.10,1);
    trailAge+=dt;
    if(trailAge>=.22){
      trailAge=0;
      for(let i=5;i>1;i--)trail[i].copy(trail[i-1]);
      trail[1].set(x,z,.91,.87);
    }
    for(let i=1;i<=5;i++)trail[i].w*=Math.exp(-dt*.72);
    let a=null,b=null,da=100,db=100;
    if(rabbits)for(const rabbit of rabbits){const r=rabbit.s,d=(r.x-x)**2+(r.z-z)**2;if(d<da){b=a;db=da;a=r;da=d}else if(d<db){b=r;db=d}}
    if(a)trail[6].set(a.x,a.z,.34,.53);else trail[6].w=0;
    if(b)trail[7].set(b.x,b.z,.34,.53);else trail[7].w=0;
    const effect=signals?.find(o=>o.active);if(effect)trail[8].set(effect.x,effect.z,.95,.85);else trail[8].w=0;
    const radius=quality===0?20:27;
    for(const b of chunks){
      const d2=(b.x-x)**2+(b.z-z)**2;
      b.near.visible=quality>0&&d2<25;b.mesh.visible=!b.near.visible&&d2<radius*radius;b.near.count=Math.floor(b.count*.42);
      // Limit overdraw, not simulation quality; instances are seeded in random order.
      b.mesh.count=Math.floor(b.count*(quality===0?.48:quality===2?.91:.70));
    }
  };
  return {update,total,setQuality(q){quality=q}};
}
function scenery(scene,trees,rocks,random,atlas) {
  const wood=new MeshLambertMaterial({color:'#ffffff',map:createBarkTexture()}),foliage=new MeshLambertMaterial({vertexColors:true,color:'#ffffff',map:createCrownTexture()}),stone=new MeshLambertMaterial({vertexColors:true,color:'#ffffff'});
  const leafMat=new MeshBasicMaterial({map:atlas,alphaTest:.42,side:DoubleSide,toneMapped:false});
  const trunks=[],roots=[],branches=[],crowns=[],bushes=[],stones=[],pebbles=[],sprays=[],warmSprays=[],ferns=[],wildflowers=[],daisies=[];
  const treeColors=['#416f4d','#537b50','#648645','#6f914d','#3c694e'];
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
      const cy=y+(2.86+random()*.55)*s,cx=x+Math.cos(a)*.90*s,cz=z+Math.sin(a)*.90*s;
      crowns.push({x:cx,y:cy,z:cz,sx:r*s,sy:(.62+random()*.32)*s,sz:r*s,ry:a,rz:(random()-.5)*.4,c:treeColors[(i+t.variant)%treeColors.length]});
      const list=t.variant===3?warmSprays:sprays;
      for(let j=0;j<3;j++){
        const angle=a+j*2.1,reach=(.38+random()*.52)*r*s;
        list.push({x:cx+Math.cos(angle)*reach,y:cy+(.33+random()*.40)*s,z:cz+Math.sin(angle)*reach,sx:(.60+random()*.35)*s,sy:1,sz:(.60+random()*.30)*s,rx:(random()-.5)*.6,ry:angle,rz:(random()-.5)*.65,c:j===0?'#e4ebcf':'#c2d7b3'});
      }
    }
    crowns.push({x,y:y+3.64*s,z,sx:1.10*s,sy:.91*s,sz:1.05*s,ry:random()*6.28,c:treeColors[t.variant%treeColors.length]});
    const list=t.variant===3?warmSprays:sprays;
    for(let j=0;j<5;j++){const a=j*2.399;list.push({x:x+Math.cos(a)*.56*s,y:y+(4.05+.20*random())*s,z:z+Math.sin(a)*.56*s,sx:.75*s,sy:1,sz:.77*s,rx:(random()-.5)*.4,ry:a,rz:(random()-.5)*.4,c:'#e9efd1'})}
  }
  for(const o of rocks)stones.push({x:o.x,y:heightAt(o.x,o.z)+o.r*.32,z:o.z,sx:o.r,sy:o.r*.76,sz:o.r*.78,ry:random()*6.28,rz:(random()-.5)*.22,c:random()<.55?'#868b77':'#a4a18c'});
  for(let i=0;i<1120;i++){
    const x=(random()-.5)*SIZE,z=(random()-.5)*SIZE,d=pathDistance(x,z);
    if(d<1.48&&random()<.8){let r=.03+random()*.065;pebbles.push({x,z,y:heightAt(x,z)+.012,sx:r,sy:r*.37,sz:r*.75,ry:random()*6.28,c:random()<.5?'#b7a38a':'#77755e'})}
    else if(d>2&&random()<.23){
      const s=.30+random()*.45;
      if(random()<.65)ferns.push({x,z,y:heightAt(x,z),sx:s*2,sy:s*2,sz:s*2,ry:.53+(random()-.5),c:tuftTint(x,z,trees,1)});
      else for(let j=0;j<3;j++){const a=j*2.399; bushes.push({x:x+Math.cos(a)*s*.4,z:z+Math.sin(a)*s*.4,y:heightAt(x,z)+s*.42,sx:s*.75,sy:s*.65,sz:s*.75,ry:a,c:random()<.5?'#648447':'#849956'})}
    }
  }
  // Flower drifts follow irregular patches, not isolated primitive spheres.
  for(let i=0;i<112;i++){
    const z=(random()-.5)*(SIZE-4),center=2.6*Math.sin(z*.125)+1.1*Math.sin(z*.32),x=center+(random()<.5?-1:1)*(2+random()*8);
    const list=random()<.43?wildflowers:daisies;
    for(let j=0;j<8;j++){
      const a=random()*6.28,r=Math.sqrt(random())*1.1,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
      if(pathDistance(xx,zz)<1.6)continue;
      const s=.62+random()*.55;
      list.push({x:xx,y:heightAt(xx,zz),z:zz,sx:s,sy:s,sz:s,ry:.53+(random()-.5)*.9,c:tuftTint(xx,zz,trees,2)});
    }
  }
  // A few deliberately composed silhouettes near the first clearing.
  for(let j=0;j<18;j++){
    const a=j*2.399,r=.65+random()*1.15,x=-3.25+Math.cos(a)*r,z=-3.2+Math.sin(a)*r;
    ferns.push({x,y:heightAt(x,z),z,sx:.8+random()*.4,sy:.85+random()*.3,sz:1,ry:a,c:'#dbe9c7'});
  }
  batch(scene,new CylinderGeometry(.46,1,1,8),wood,trunks,false);
  batch(scene,new IcosahedronGeometry(1,0),wood,roots,false);
  batch(scene,new CylinderGeometry(.45,1,1,6),wood,branches,false);
  batch(scene,organicCrownGeometry(),foliage,crowns,false);
  batch(scene,canopyGeometry(3),leafMat,sprays,false,false);
  batch(scene,canopyGeometry(6),leafMat,warmSprays,false,false);
  batch(scene,irregularGeometry(1,.13),foliage,bushes,false);
  batch(scene,irregularGeometry(1,.20),stone,stones,false);
  batch(scene,irregularGeometry(0,.10),stone,pebbles,false);
  batch(scene,cardGeometry([2],1.05,.92,[-.65,.65],2),leafMat,ferns,false,false);
  batch(scene,cardGeometry([4],.48,.76,[-.52,.52],2),leafMat,wildflowers,false,false);
  batch(scene,cardGeometry([5],.48,.54,[-.52,.52],2),leafMat,daisies,false,false);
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
  batch(scene,geo,rock,stones,false);batch(scene,geo,moss,mosses,false);
}
function motes(scene,random){
  const count=155,p=new Float32Array(count*3),phase=new Float32Array(count);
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
  const atlas=createArtAtlas();
  terrain(scene,trees);scenery(scene,trees,rocks,random,atlas);ancientStones(scene,solids);
  const grass=grassSystem(scene,solids,trees,random,atlas),particles=motes(scene,random);
  return {solids,grassCount:grass.total,
    update(time,dt,x,z,wind,dpr,rabbits,signals){grass.update(time,dt,x,z,wind,rabbits,signals);particles.update(time,dpr)},
    setQuality(q){grass.setQuality(q);particles.setQuality(q)}
  };
}

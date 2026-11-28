import {Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,SphereGeometry,OctahedronGeometry,TorusGeometry,PlaneGeometry,BufferGeometry,Float32BufferAttribute,Points,ShaderMaterial,AdditiveBlending,DoubleSide,DynamicDrawUsage,Vector3} from '../../../vendor/three/three.module.min.js';
import {createBolt,launchBolt,advanceBolt} from '../logic/spell.js';
import {heightAt,seeded} from '../logic/movement.js';

export function createMagic(scene,solids){
  const random=seeded(32811),bolts=[],impacts=[],signals=[];
  const orbGeometry=new OctahedronGeometry(.13,1),trailGeometry=new SphereGeometry(1,7,4);
  const orbMat=new MeshBasicMaterial({color:'#e7fdff',toneMapped:false});
  const trailMat=new MeshBasicMaterial({color:'#74dfff',transparent:true,opacity:.46,depthWrite:false,blending:AdditiveBlending,toneMapped:false});
  for(let i=0;i<4;i++){
    const b=createBolt(),group=new Group(),core=new Mesh(orbGeometry,orbMat),tail=new Mesh(trailGeometry,trailMat);
    tail.scale.set(.075,.075,.60);tail.position.z=-.43;
    group.add(core,tail);group.visible=false;scene.add(group);
    bolts.push({b,group,core,tail});signals.push(b);
  }
  const ringGeo=new TorusGeometry(1,.024,5,28).rotateX(-Math.PI/2);
  for(let i=0;i<5;i++){
    const material=new MeshBasicMaterial({color:'#a7edff',transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false});
    const mesh=new Mesh(ringGeo,material);mesh.visible=false;scene.add(mesh);
    const pos=new Float32Array(16*3),vel=new Float32Array(16*3);
    const geo=new BufferGeometry(),attr=new Float32BufferAttribute(pos,3).setUsage(DynamicDrawUsage);
    geo.setAttribute('position',attr);
    const pm=new ShaderMaterial({uniforms:{fade:{value:0}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=4.;}',fragmentShader:'uniform float fade;void main(){float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.64,.91,1.,a*fade);}',transparent:true,depthWrite:false,blending:AdditiveBlending});
    const points=new Points(geo,pm);points.frustumCulled=false;points.visible=false;scene.add(points);
    const effect={active:false,x:0,y:0,z:0,age:0,mesh,points,attr,vel};impacts.push(effect);signals.push(effect);
  }
  const aim=new Group(),arrow=new Mesh(new BufferGeometry(),new MeshBasicMaterial({color:'#b8e9ed',transparent:true,opacity:.75,depthWrite:false,side:DoubleSide,toneMapped:false}));
  arrow.geometry.setAttribute('position',new Float32BufferAttribute([-.025,0,.4,.025,0,.4,-.025,0,1.6,.025,0,1.6,-.13,0,1.48,.13,0,1.48,0,0,1.82],3));
  arrow.geometry.setIndex([0,1,2,1,3,2,4,5,6]);aim.add(arrow);aim.visible=false;scene.add(aim);
  const charge=new Mesh(new SphereGeometry(.16,10,6),new MeshBasicMaterial({color:'#c1f7ff',transparent:true,opacity:.30,depthWrite:false,blending:AdditiveBlending,toneMapped:false}));charge.visible=false;scene.add(charge);
  let launches=0,hits=0;
  function impact(x,y,z){
    const e=impacts.find(v=>!v.active)||impacts.reduce((a,b)=>a.age>b.age?a:b);
    Object.assign(e,{active:true,x,y,z,age:0});e.mesh.visible=e.points.visible=true;e.mesh.position.set(x,heightAt(x,z)+.05,z);e.mesh.scale.setScalar(.15);
    for(let j=0;j<16;j++){const k=j*3,a=random()*6.28,r=.7+random()*2.5;e.attr.array[k]=x;e.attr.array[k+1]=y;e.attr.array[k+2]=z;e.vel[k]=Math.cos(a)*r;e.vel[k+1]=.3+random()*2;e.vel[k+2]=Math.sin(a)*r}
    e.attr.needsUpdate=true;
  }
  function launch(tip,yaw){
    const o=bolts.find(o=>!o.b.active)||bolts[0];
    launchBolt(o.b,tip.x,tip.y,tip.z,yaw);o.group.visible=true;launches++;
  }
  function update(dt,player,cast,muzzle,aimYaw){
    aim.visible=Number.isFinite(aimYaw);
    if(aim.visible){aim.position.set(player.x,heightAt(player.x,player.z)+.12,player.z);aim.rotation.y=aimYaw}
    charge.visible=cast.active&&cast.charge>.02;
    if(charge.visible){charge.position.copy(muzzle);charge.scale.setScalar(.65+cast.charge*1.7);charge.material.opacity=.13+.35*cast.charge}
    for(const o of bolts){
      if(!o.b.active){o.group.visible=false;continue}
      if(advanceBolt(o.b,dt,solids)){hits++;impact(o.b.x,o.b.y,o.b.z);o.group.visible=false;continue}
      o.group.position.set(o.b.x,o.b.y,o.b.z);o.group.rotation.y=Math.atan2(o.b.dx,o.b.dz);o.core.rotation.z+=dt*7;
    }
    for(const e of impacts){
      if(!e.active)continue;e.age+=dt;
      if(e.age>.55){e.active=false;e.mesh.visible=e.points.visible=false;continue}
      const f=e.age/.55;e.mesh.scale.setScalar(.15+f*1.35);e.mesh.material.opacity=(1-f)*.65;
      for(let j=0;j<16;j++){const k=j*3;e.vel[k+1]-=dt*5;for(let n=0;n<3;n++)e.attr.array[k+n]+=e.vel[k+n]*dt}
      e.attr.needsUpdate=true;e.points.material.uniforms.fade.value=1-f;
    }
  }
  function reset(){for(const o of bolts){o.b.active=false;o.group.visible=false}for(const e of impacts){e.active=false;e.mesh.visible=e.points.visible=false}aim.visible=charge.visible=false}
  return {launch,update,reset,signals,stats(){return {launches,hits,activeBolts:bolts.filter(o=>o.b.active).length}}};
}

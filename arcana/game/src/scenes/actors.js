import {
  Group, Mesh, MeshStandardMaterial, BufferGeometry, Float32BufferAttribute,
  SphereGeometry, CylinderGeometry, LatheGeometry, TorusGeometry, BoxGeometry,
  IcosahedronGeometry, OctahedronGeometry, Vector2, Vector3, Euler, Quaternion,
  Matrix4, Color, DoubleSide, DynamicDrawUsage, MeshBasicMaterial
} from '../../../vendor/three/three.module.min.js';
import {heightAt,damp,clamp,createMotion,collide,angleDelta,seeded} from '../logic/movement.js';
import {createFeet,updateFeet,footHeight} from '../logic/footwork.js';

const material=new MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.04});
const clothMat=new MeshStandardMaterial({vertexColors:true,roughness:.99,side:DoubleSide});
const C={robe:'#666b70',robeDark:'#353a40',robeLight:'#a0a5a7',gold:'#c2c2b8',goldDark:'#777b79',leather:'#45474a',boot:'#343639',skin:'#cbb094',beard:'#d4d0bb',hair:'#aaa89b',staff:'#694c36'};
const matrix=new Matrix4(),q=new Quaternion(),v=new Vector3(),scale=new Vector3(),euler=new Euler(),col=new Color();
function sphere(x,y,z,sx,sy,sz,c,detail=12){return {g:new SphereGeometry(1,detail,8),x,y,z,sx,sy,sz,c}}
function cyl(x,y,z,top,bottom,height,c,segments=12,rx=0,ry=0,rz=0){return {g:new CylinderGeometry(top,bottom,height,segments),x,y,z,c,rx,ry,rz}}
function box(x,y,z,sx,sy,sz,c,rx=0,ry=0,rz=0){return {g:new BoxGeometry(1,1,1),x,y,z,sx,sy,sz,c,rx,ry,rz}}
function ring(x,y,z,r,thickness,c,rx=0,ry=0,rz=0){return {g:new TorusGeometry(r,thickness,6,22),x,y,z,c,rx,ry,rz}}
function lathe(x,y,z,profile,c,sx=1,sy=1,sz=1){
  return {g:new LatheGeometry(profile.map(p=>new Vector2(p[0],p[1])),24),x,y,z,c,sx,sy,sz};
}
function pivot(parent,x=0,y=0,z=0){const g=new Group();g.position.set(x,y,z);parent.add(g);return g}
function part(parent,pieces,mat=material){
  // Bake the pieces of each rigid body part into one colored mesh.
  const positions=[],normals=[],colors=[];
  for(const p of pieces){
    const g=p.g;
    v.set(p.x||0,p.y||0,p.z||0);scale.set(p.sx||1,p.sy||1,p.sz||1);
    euler.set(p.rx||0,p.ry||0,p.rz||0);q.setFromEuler(euler);matrix.compose(v,q,scale);g.applyMatrix4(matrix);
    const non=g.index?g.toNonIndexed():g,ps=non.attributes.position,ns=non.attributes.normal;
    col.set(p.c);
    for(let i=0;i<ps.count;i++){
      positions.push(ps.getX(i),ps.getY(i),ps.getZ(i));normals.push(ns.getX(i),ns.getY(i),ns.getZ(i));
      // Baked form shading emphasizes folds and edges without extra polygons.
      const n=.82+.15*Math.max(0,ns.getY(i))+.07*Math.max(0,-ns.getX(i));
      colors.push(col.r*n,col.g*n,col.b*n);
    }
    if(non!==g)non.dispose();g.dispose();
  }
  const merged=new BufferGeometry();
  merged.setAttribute('position',new Float32BufferAttribute(positions,3));
  merged.setAttribute('normal',new Float32BufferAttribute(normals,3));
  merged.setAttribute('color',new Float32BufferAttribute(colors,3));
  const mesh=new Mesh(merged,mat);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function cape(parent){
  // Full shoulder-wrap cloak with an ankle-length hem.
  const rows=16,cols=16,colors=[],indices=[];
  const dark=new Color('#42464a'),trim=new Color('#b8bab8'),light=new Color('#93999b');
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    const u=c/cols*2-1,f=r/rows,fold=.5+.5*Math.cos(u*12.5+f*1.4);
    col.copy(dark).lerp(light,.27+.39*fold+.13*(1-f));
    if(c===0||c===cols||r===rows)col.copy(trim).multiplyScalar(.83);
    else if(r===rows-2||((c===1||c===cols-1)&&r>=2))col.lerp(trim,.62);
    else if(r>=rows-5&&r<=rows-3&&(c%4===0||c%4===1))col.lerp(trim,.42);
    colors.push(col.r,col.g,col.b);
    if(r<rows&&c<cols){const a=r*(cols+1)+c,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1)}
  }
  const geo=new BufferGeometry();
  const attribute=new Float32BufferAttribute((rows+1)*(cols+1)*3,3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position',attribute);
  const positions=attribute.array;
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));geo.setIndex(indices);
  const mesh=new Mesh(geo,clothMat);mesh.name='grey-cloak';mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  let drag=0,sway=0,twist=0;
  function update(t,dt,s,wind){
    const w=s.blend,turn=clamp(s.turn/8,-1,1);
    drag=damp(drag,w*.36,4.5,dt);sway=damp(sway,-turn*.23,3.8,dt);twist=damp(twist,-turn*.25,5,dt);
    const lateral=Math.sin(s.yaw-.8)*wind*.055;
    let i=0;
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
      const u=c/cols*2-1,f=r/rows,ff=f*f,theta=u*(1.62-.40*f)+twist*ff;
      const fold=Math.sin(u*12.5+f*1.4),radius=.255+.025*Math.sin(Math.PI*f)+.31*Math.pow(f,.82)+.024*fold*f;
      const wave=Math.sin(t*2.3-f*5.0+u*2.8)*.034*wind+Math.sin(t*4.7-f*6.4-u*4.2)*.013*wind;
      positions[i++]=Math.sin(theta)*radius+sway*ff+(lateral+wave)*ff;
      positions[i++]=.535-1.18*f+.04*Math.abs(u)*f+drag*.16*ff+wave*ff*.43;
      positions[i++]=-.055-Math.cos(theta)*(.20+.25*f)-.045*fold*f-drag*ff+wave*ff;
    }
    attribute.needsUpdate=true;geo.computeVertexNormals();
  }
  return {update};
}
function makeLeg(hips,side){
  const hip=pivot(hips,side*.145,0,0);
  part(hip,[cyl(0,-.19,0,.105,.073,.39,C.robeDark),cyl(0,-.06,0,.12,.11,.12,C.robeLight)]);
  const knee=pivot(hip,0,-.39,0);
  part(knee,[cyl(0,-.17,0,.074,.055,.33,C.boot),cyl(0,-.075,0,.087,.076,.12,C.leather),cyl(0,-.045,0,.09,.09,.025,C.goldDark)]);
  const ankle=pivot(knee,0,-.37,0);
  part(ankle,[sphere(0,.011,.064,.081,.065,.158,C.boot),box(0,-.033,.054,.145,.045,.235,C.leather),sphere(0,.025,.106,.079,.049,.085,C.leather)]);
  return {hip,knee,ankle,side,gait:{z:0,lift:0,pitch:0},ik:{hip:0,knee:0}};
}
function makeArm(torso,side){
  const shoulder=pivot(torso,side*.24,.47,0);
  part(shoulder,[sphere(0,-.025,0,.133,.13,.13,C.robeLight),cyl(0,-.15,0,.107,.079,.29,C.robe),cyl(0,-.26,0,.087,.087,.04,C.goldDark)]);
  const elbow=pivot(shoulder,0,-.28,0);
  part(elbow,[cyl(0,-.10,0,.078,.057,.22,C.robeDark),cyl(0,-.205,0,.078,.071,.075,C.gold),cyl(0,-.21,0,.079,.079,.022,C.goldDark)]);
  const hand=pivot(elbow,0,-.255,0);
  part(hand,[sphere(0,0,0,.064,.083,.067,C.skin),sphere(side*.05,-.009,.034,.035,.044,.035,C.skin)]);
  return {shoulder,elbow,hand};
}
function staff(parent){
  const g=pivot(parent,0,-.03,.025);
  part(g,[
    cyl(0,.02,0,.033,.023,1.53,C.staff,10),
    cyl(0,-.68,0,.035,.024,.12,C.goldDark,10),
    cyl(0,.62,0,.05,.036,.13,C.gold,12),
    cyl(0,.36,0,.044,.044,.075,C.leather),
    cyl(0,.27,0,.041,.041,.028,C.goldDark),
    ring(0,.81,0,.145,.022,C.gold,0,0,0),
    ring(0,.81,0,.145,.015,C.goldDark,0,Math.PI/2,0),
    sphere(0,.965,0,.036,.038,.036,C.gold)
  ]);
  const crystal=new Mesh(new OctahedronGeometry(.119),new MeshStandardMaterial({color:'#c9e5e6',emissive:'#8db9c7',emissiveIntensity:1.15,roughness:.3,metalness:.12}));
  crystal.scale.y=1.39;crystal.position.y=.81;g.add(crystal);
  return {root:g,crystal};
}
export function createWizard(scene){
  const root=pivot(scene),hips=pivot(root,0,.74,0),torso=pivot(hips);
  part(torso,[
    lathe(0,0,0,[[.20,-.17],[.21,-.04],[.17,.10],[.19,.31],[.23,.48],[.14,.55],[.09,.57]],C.robe,1,1,.72),
    lathe(0,0,0,[[.25,-.27],[.21,-.13],[.18,.04],[.17,.11]],C.robeDark,1,1,.74),
    cyl(0,.04,0,.179,.20,.085,C.leather,24),
    box(0,.043,.147,.12,.076,.033,C.gold),box(0,.043,.169,.065,.04,.02,C.goldDark),
    box(0,.25,.145,.021,.34,.023,C.goldDark,0,0,-.12),
    sphere(0,.48,.156,.043,.043,.022,C.gold),
    ring(0,.55,0,.105,.022,C.robeLight,Math.PI/2),
    lathe(0,0,0,[[.29,.43],[.255,.49],[.16,.56],[.115,.585]],C.robeLight,1,1,.76),
    sphere(-.145,.48,.136,.045,.047,.021,C.gold),sphere(.145,.48,.136,.045,.047,.021,C.gold),
    box(-.115,.025,.17,.081,.13,.075,C.leather,0,0,.15),
    box(.13,-.03,.10,.082,.14,.085,C.leather,0,0,-.14)
  ]);
  const head=pivot(torso,0,.68,.018);
  const hat=lathe(0,.17,0,[[.26,0],[.225,.08],[.17,.22],[.105,.36],[.056,.49],[.005,.60]],C.robeDark);
  const hp=hat.g.attributes.position;
  for(let i=0;i<hp.count;i++){
    const y=hp.getY(i);hp.setX(i,hp.getX(i)+Math.pow(y/.6,2)*.14);hp.setZ(i,hp.getZ(i)-Math.pow(y/.6,2)*.10);
  }
  hat.g.computeVertexNormals();
  part(head,[
    sphere(0,.04,0,.135,.178,.128,C.skin,18),
    sphere(-.135,.04,0,.033,.064,.034,C.skin),sphere(.135,.04,0,.033,.064,.034,C.skin),
    sphere(0,.013,.122,.044,.044,.049,C.skin),
    sphere(-.049,.063,.115,.015,.012,.015,'#34424a'),
    sphere(.049,.063,.115,.015,.012,.015,'#34424a'),
    box(-.050,.085,.116,.05,.017,.017,C.hair,0,0,-.13),
    box(.050,.085,.116,.05,.017,.017,C.hair,0,0,.13),
    sphere(0,-.064,.085,.123,.126,.079,C.beard,14),
    sphere(0,-.145,.075,.082,.116,.060,C.beard,14),
    sphere(-.056,-.018,.139,.066,.031,.030,C.beard),
    sphere(.056,-.018,.139,.066,.031,.030,C.beard),
    sphere(0,.035,-.060,.134,.162,.083,C.hair),
    cyl(0,.173,0,.335,.352,.045,C.robeDark,32),
    ring(0,.166,0,.325,.012,C.goldDark,Math.PI/2),
    hat,
    cyl(.006,.226,0,.224,.245,.07,C.goldDark,24),
    box(.005,.235,.237,.066,.049,.022,C.gold)
  ]);
  const legs=[makeLeg(hips,-1),makeLeg(hips,1)],left=makeArm(torso,-1),right=makeArm(torso,1),wand=staff(right.hand),cloth=cape(torso);
  let lean=0,bodyTurn=0,breath=0,weightShift=0;
  const feet=createFeet(),down=new Vector3(0,-1,0),target=new Vector3(),axis=new Vector3(),
    knee=new Vector3(),shin=new Vector3(),bend=new Vector3(),worldTip=new Vector3(),
    endRot=new Quaternion(),inverse=new Quaternion(),hipWorld=new Quaternion();
  function legIK(l,f,s,hipY){
    const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw),dx=f.x-s.x,dz=f.z-s.z;
    target.set(cs*dx-sn*dz-l.side*.145,footHeight(f)-root.position.y-hipY,sn*dx+cs*dz);
    const d=clamp(target.length(),.10,.755),upper=.39,lower=.37;
    axis.copy(target).normalize();if(axis.lengthSq()<.1)axis.copy(down);
    // Choose the forward knee plane, then solve the 3D two-link triangle.
    bend.set(0,0,1).addScaledVector(axis,-axis.z).normalize();
    if(bend.lengthSq()<.1)bend.set(1,0,0).addScaledVector(axis,-axis.x).normalize();
    const along=(upper*upper-lower*lower+d*d)/(2*d);
    const side=Math.sqrt(Math.max(0,upper*upper-along*along));
    knee.copy(axis).multiplyScalar(along).addScaledVector(bend,side);
    shin.copy(axis).multiplyScalar(d).sub(knee);
    l.hip.quaternion.setFromUnitVectors(down,knee.normalize());
    inverse.copy(l.hip.quaternion).invert();
    l.knee.quaternion.setFromUnitVectors(down,shin.normalize().applyQuaternion(inverse));
    hipWorld.copy(l.hip.quaternion).multiply(l.knee.quaternion);
    endRot.setFromAxisAngle(v.set(1,0,0),f.pitch);
    l.ankle.quaternion.copy(hipWorld).invert().multiply(endRot);
  }
  function update(s,t,dt,wind,cast){
    root.position.set(s.x,heightAt(s.x,s.z),s.z);root.rotation.y=s.yaw;
    const w=s.blend,p=s.phase*Math.PI*2,charge=cast?.charge||0,thrust=cast?.thrust||0,cw=cast?.weight||0;
    updateFeet(feet,s,dt,cw);
    const lift=feet.feet[0].lift+feet.feet[1].lift;
    breath=damp(breath,Math.sin(t*1.65)*.012,3,dt);
    weightShift=damp(weightShift,(feet.feet[0].lift-feet.feet[1].lift)*.14,9,dt);
    const hipY=.685-.019*w-.022*charge-.042*thrust+lift*.065+breath*(1-w);
    hips.position.y=hipY;
    lean=damp(lean,-s.turn*.035+weightShift,7,dt);
    bodyTurn=damp(bodyTurn,clamp(s.turn*.055,-.34,.34),8,dt);
    const stride=Math.sin(p)*w,gesture=(1-w)*(1-cw)*Math.pow(.5+.5*Math.sin(t*.37),6);
    torso.rotation.set(.035+.115*w-.08*charge+.16*thrust+breath,bodyTurn+stride*.11-.32*charge+.16*thrust,lean+stride*.035+.07*charge);
    head.rotation.y=clamp(bodyTurn*1.25,-.38,.38)-torso.rotation.y*.48;
    head.rotation.x=-torso.rotation.x*.45+.022*Math.sin(t*1.2)-.065*thrust;
    for(let i=0;i<legs.length;i++)legIK(legs[i],feet.feet[i],s,hipY);
    // Staff arm and free hand deliberately have different motion arcs.
    left.shoulder.rotation.set(stride*.48-.08-.47*charge-.36*thrust-.14*gesture,-.16*thrust,-.17-.14*charge-.32*thrust);
    left.elbow.rotation.x=-.25-.16*Math.max(0,stride)-.85*charge-.45*thrust-.28*gesture;
    right.shoulder.rotation.set(-.32-.14*stride+.56*charge-1.00*thrust,.13*charge-.18*thrust,.18+.38*charge+.13*thrust);
    right.elbow.rotation.x=-.75-.10*Math.cos(p)*w-.68*charge+.48*thrust;
    right.hand.rotation.x=-.12*charge+.26*thrust;
    wand.root.rotation.x=-(right.shoulder.rotation.x+right.elbow.rotation.x+right.hand.rotation.x+torso.rotation.x)+.12+.12*stride-.54*charge+1.10*thrust;
    wand.root.rotation.z=-right.shoulder.rotation.z+.06+lean*.7+.38*charge-.14*thrust;
    wand.crystal.rotation.y=t*.8+charge*.5;
    wand.crystal.material.emissiveIntensity=1.15+2.7*charge+2.4*thrust;
    cloth.update(t,dt,s,wind+.4*thrust);
    root.updateMatrixWorld(true);
  }
  function muzzle(){return wand.crystal.getWorldPosition(worldTip)}
  return {root,update,muzzle,feet};
}

function rabbitPrototype(){
  const root=new Group();
  part(root,[
    sphere(0,.21,-.045,.15,.16,.23,'#a99478',12),
    sphere(0,.16,.01,.128,.103,.19,'#c5b49b'),
    sphere(0,.22,-.265,.081,.081,.085,'#e0d6c4'),
    sphere(-.11,.09,-.11,.088,.095,.14,'#9e8971'),
    sphere(.11,.09,-.11,.088,.095,.14,'#9e8971'),
    sphere(-.09,.045,.13,.043,.044,.092,'#c5b49b'),
    sphere(.09,.045,.13,.043,.044,.092,'#c5b49b')
  ]);
  const head=pivot(root,0,.29,.14);head.name='head';
  part(head,[
    sphere(0,0,0,.112,.116,.122,'#b5a084'),
    sphere(0,-.048,.066,.089,.059,.079,'#d3c0a8'),
    sphere(0,-.026,.129,.026,.02,.023,'#604c43'),
    sphere(-.083,.025,.078,.017,.019,.013,'#2e3535'),
    sphere(.083,.025,.078,.017,.019,.013,'#2e3535')
  ]);
  for(const side of [-1,1]){
    const ear=pivot(head,side*.057,.074,-.022);ear.name=side===-1?'left-ear':'right-ear';
    part(ear,[sphere(0,.108,0,.040,.13,.034,'#b8a084'),sphere(0,.108,.022,.024,.099,.014,'#c99e99')]);
    ear.rotation.z=-side*.19;
  }
  return root;
}
export function createAnimals(scene,solids){
  const rand=seeded(186),proto=rabbitPrototype(),rabbits=[];
  for(let i=0;i<6;i++){
    const x=(rand()-.5)*12,z=(rand()-.5)*17;
    const root=i===0?proto:proto.clone(true),s=createMotion(x,z,rand()*6.28);
    collide(s,solids,.18,39);scene.add(root);
    rabbits.push({root,s,head:root.getObjectByName('head'),earL:root.getObjectByName('left-ear'),earR:root.getObjectByName('right-ear'),offset:rand()*6.28,heading:rand()*6.28,hop:0,alarm:0});
  }
  function update(t,dt,player,magic){
    for(const b of rabbits){
      const s=b.s,dx=s.x-player.x,dz=s.z-player.z,d=Math.hypot(dx,dz);let threatX=player.x,threatZ=player.z,flee=d<4.7;
      if(magic)for(const m of magic){if(m.active&&Math.hypot(m.x-s.x,m.z-s.z)<3.0){flee=true;threatX=m.x;threatZ=m.z;break}}
      b.alarm=damp(b.alarm,flee?1:0,4,dt);
      if(flee)b.heading=Math.atan2(s.x-threatX,s.z-threatZ);
      else b.heading+=Math.sin(t*.57+b.offset)*dt*.34;
      const speed=flee?4.5:.23+.27*(.5+.5*Math.sin(t*.48+b.offset));
      s.yaw+=clamp(angleDelta(b.heading,s.yaw)*5,-6,6)*dt;
      s.vx=damp(s.vx,Math.sin(s.yaw)*speed,5,dt);s.vz=damp(s.vz,Math.cos(s.yaw)*speed,5,dt);
      s.x+=s.vx*dt;s.z+=s.vz*dt;collide(s,solids,.16,39);
      b.hop=(b.hop+dt*(1.1+b.alarm*2.4))%1;
      const jump=Math.pow(Math.max(0,Math.sin(b.hop*Math.PI)),1.9)*(.04+b.alarm*.25);
      b.root.position.set(s.x,heightAt(s.x,s.z)+jump,s.z);b.root.rotation.y=s.yaw;
      b.root.rotation.x=Math.sin(b.hop*Math.PI*2)*(.025+b.alarm*.15);
      b.head.rotation.x=-b.root.rotation.x*.6-.08*b.alarm;
      b.earL.rotation.x=.16*Math.sin(t*3+b.offset)+b.alarm*.38;b.earR.rotation.x=.12*Math.sin(t*3+b.offset+.8)+b.alarm*.34;
      b.root.visible=d<25;
    }
  }
  return {update,rabbits};
}

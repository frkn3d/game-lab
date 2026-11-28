import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,OrthographicCamera,Frustum,Matrix4} from '../../../vendor/three/three.core.min.js';
import {createWorld} from '../../src/scenes/world.js';
import {createArtAtlas,createSoilTexture,cardGeometry} from '../../src/scenes/art-atlas.js';
import {createWizard,createAnimals} from '../../src/scenes/actors.js';
import {createMotion,stepMotion,settings} from '../../src/logic/movement.js';

test('the seeded meadow, rig and wildlife update without non-finite geometry',()=>{
  const scene=new Scene(),world=createWorld(scene),wizard=createWizard(scene),animals=createAnimals(scene,world.solids),s=createMotion();
  assert.ok(world.grassCount>20000);
  assert.equal(animals.rabbits.length,6);
  for(let i=0;i<360;i++){
    const t=i/60;stepMotion(s,Math.cos(t*1.5),Math.sin(t*1.5),1/60,world.solids);
    wizard.update(s,t,1/60,1);animals.update(t,1/60,s);world.update(t,1/60,s.x,s.z,1,1,animals.rabbits);
  }
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{if(o.geometry){for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v))}});
  assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.yaw));
});
test('balanced quality stays within the estimated 350k visible triangle budget at spawn',()=>{
  const scene=new Scene(),world=createWorld(scene),wizard=createWizard(scene),animals=createAnimals(scene,world.solids),s=createMotion();
  wizard.update(s,0,1/60,1);animals.update(0,1/60,s);
  world.setQuality(1);world.update(0,1/60,0,0,1,1,animals.rabbits);scene.updateMatrixWorld(true);
  const half=6.15,aspect=2.17,cam=new OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,100);
  cam.position.set(settings.camX*19,16.5,settings.camZ*19);cam.lookAt(0,.4,0);cam.updateMatrixWorld();
  const fr=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  let calls=0,triangles=0;
  scene.traverseVisible(o=>{if(o.geometry&&(!o.frustumCulled||fr.intersectsObject(o))){calls++;triangles+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)}});
  // Camera-visible geometry only, excludes shadow and other GPU passes.
  assert.ok(calls<100,'visible draw calls: '+calls);
  assert.ok(triangles<350000,'visible triangles: '+triangles);
});

test('painted atlas has eight populated tiles and a twelve-triangle grass tuft',()=>{
  const atlas=createArtAtlas(),soil=createSoilTexture(),g=cardGeometry([0,1]);
  assert.equal(atlas.image.width,1024);assert.equal(atlas.image.height,512);
  assert.equal(soil.image.width,256);assert.equal(g.index.count/3,12);
  for(let tile=0;tile<8;tile++){
    let count=0;for(let y=0;y<192;y++)for(let x=0;x<192;x++){
      const k=(((Math.floor(tile/4)*256+32+y)*1024+(tile%4)*256+32+x)*4)+3;
      if(atlas.image.data[k])count++;
    }
    assert.ok(count>1800,'empty atlas tile '+tile);
  }
  atlas.dispose();soil.dispose();g.dispose();
});

test('the grey cloak extends below the hips and deforms its actual geometry with motion',()=>{
  const scene=new Scene(),wizard=createWizard(scene),s=createMotion();
  wizard.update(s,0,1/60,1);
  const cloak=wizard.root.getObjectByName('grey-cloak');assert.ok(cloak);
  const a=cloak.geometry.attributes.position.array.slice();
  assert.ok(Math.min(...Array.from(a).filter((_,i)=>i%3===1))<-.58);
  s.blend=1;s.turn=5;for(let i=1;i<=60;i++)wizard.update(s,i/60,1/60,1.8);
  const b=cloak.geometry.attributes.position.array;assert.ok(b.every(Number.isFinite));
  assert.ok(b.some((x,i)=>Math.abs(x-a[i])>.1));
});

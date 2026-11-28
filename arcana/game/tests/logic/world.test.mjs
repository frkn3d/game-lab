import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,OrthographicCamera,Frustum,Matrix4} from '../../../vendor/three/three.core.min.js';
import {createWorld} from '../../src/scenes/world.js';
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
test('balanced quality stays within the estimated 500k visible triangle budget at spawn',()=>{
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
  assert.ok(triangles<500000,'visible triangles: '+triangles);
});

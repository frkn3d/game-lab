import {Raycaster,Vector2,Vector3,Plane} from '../../../vendor/three/three.module.min.js';
import {settings,clamp} from '../logic/movement.js';

export function createInput(canvas,camera,signal){
  const joy=document.querySelector('#joystick'),knob=document.querySelector('#knob');
  const keys=new Set(),raycaster=new Raycaster(),ndc=new Vector2(),point=new Vector3(),plane=new Plane(new Vector3(0,1,0),0);
  const direction={x:0,y:0};
  let jx=0,jy=0,pointer=null,target=false,tx=0,tz=0;
  const movementKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
  function clear(){keys.clear();jx=jy=0;target=false;pointer=null;knob.style.transform='translate(0px,0px)'}
  function joystick(e){
    const r=joy.getBoundingClientRect(),x=e.clientX-r.left-r.width*.5,y=e.clientY-r.top-r.height*.5;
    const max=r.width*.31,d=Math.hypot(x,y),a=d<5?0:Math.min(1,(d-5)/(max-5));
    jx=d>0?x/d*a:0;jy=d>0?y/d*a:0;target=false;
    knob.style.transform='translate('+jx*max+'px,'+jy*max+'px)';
  }
  function stop(e){if(pointer!==e.pointerId)return;pointer=null;jx=jy=0;knob.style.transform='translate(0px,0px)'}
  joy.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer=e.pointerId;joy.setPointerCapture(pointer);joystick(e);e.preventDefault()},{signal});
  joy.addEventListener('pointermove',e=>{if(pointer===e.pointerId)joystick(e)},{signal});
  joy.addEventListener('pointerup',stop,{signal});joy.addEventListener('pointercancel',stop,{signal});joy.addEventListener('lostpointercapture',stop,{signal});
  document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(movementKeys.has(k)){e.preventDefault();keys.add(k);target=false}},{signal});
  document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),{signal});
  window.addEventListener('blur',clear,{signal});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer!==null)return;
    const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    raycaster.setFromCamera(ndc,camera);
    if(raycaster.ray.intersectPlane(plane,point)){
      tx=clamp(point.x,-39,39);tz=clamp(point.z,-39,39);target=true;
    }
  },{signal});
  function sample(x,z){
    let dx=jx+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    let dy=jy+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
    if(dx||dy)target=false;
    else if(target){
      const wx=tx-x,wz=tz-z,d=Math.hypot(wx,wz);
      if(d<.22)target=false;
      else {const a=clamp(d/.8,.18,1);dx=(wx*settings.camZ-wz*settings.camX)/d*a;dy=(wx*settings.camX+wz*settings.camZ)/d*a}
    }
    const n=Math.max(1,Math.hypot(dx,dy));direction.x=dx/n;direction.y=dy/n;return direction;
  }
  return {clear,sample};
}

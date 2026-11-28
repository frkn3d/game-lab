import {clamp,heightAt,smoothstep} from './movement.js';

// Alternating world-space foot contacts. A stance foot remains in place until
// its reach is exhausted; a swing foot follows an eased arc, not a sine slide.
function rest(s,side,lead=0){
  const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
  return {x:s.x+cs*side*.155+s.vx*lead,z:s.z-sn*side*.155+s.vz*lead};
}
function foot(side){return {side,x:0,z:0,lift:0,progress:1,duration:.22,sx:0,sz:0,tx:0,tz:0,pitch:0}}
export function createFeet(){return {ready:false,next:-1,feet:[foot(-1),foot(1)],steps:0}}
export function updateFeet(rig,s,dt,cast=0){
  if(!rig.ready){for(const f of rig.feet){const p=rest(s,f.side);f.x=p.x;f.z=p.z}rig.ready=true}
  let swinging=0;
  for(const f of rig.feet){
    if(f.progress<1){
      f.progress=Math.min(1,f.progress+dt/f.duration);
      const u=f.progress,e=smoothstep(u);
      f.x=f.sx+(f.tx-f.sx)*e;f.z=f.sz+(f.tz-f.sz)*e;
      f.lift=(.105+.075*clamp(s.speed/3.15,0,1))*Math.pow(Math.max(0,Math.sin(Math.PI*u)),1.25);
      f.pitch=.20*Math.sin(u*Math.PI*2);
      if(u<1)swinging++;else{f.lift=0;f.pitch=0;rig.next=-f.side}
    }
  }
  if(cast>.70)return rig;
  let best=null,score=-1;
  for(const f of rig.feet){
    if(f.progress<1)continue;
    const p=rest(s,f.side),d=Math.hypot(f.x-p.x,f.z-p.z);
    const trigger=s.speed>.12?.17:Math.abs(s.turn)>.3?.095:.11;
    if(d>trigger&&(swinging===0||d>.40)){
      const priority=d+(f.side===rig.next?.07:0);
      if(priority>score){score=priority;best=f}
    }
  }
  if(best){
    const f=best,fast=clamp(s.speed/3.15,0,1);
    const p=rest(s,f.side,.105+.025*fast);
    f.sx=f.x;f.sz=f.z;f.tx=p.x;f.tz=p.z;f.progress=0;f.duration=.255-.085*fast;rig.steps++;
  }
  return rig;
}
export function footHeight(f){return heightAt(f.x,f.z)+.074+f.lift}

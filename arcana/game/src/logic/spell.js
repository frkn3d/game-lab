import {angleDelta,clamp,smoothstep,heightAt} from './movement.js';

export const SPELL={windup:.30,release:.13,recovery:.42,cooldown:.85,speed:10.5,range:12.5};
export function createCast(){return {active:false,age:0,yaw:0,charge:0,thrust:0,recover:0,weight:0,released:false,cooldown:0,count:0}}
export function beginCast(c,yaw){if(c.active||c.cooldown>0||!Number.isFinite(yaw))return false;Object.assign(c,{active:true,age:0,yaw,charge:0,thrust:0,recover:0,weight:0,released:false,cooldown:SPELL.cooldown});return true}
export function stepCast(c,dt,facing){
  c.cooldown=Math.max(0,c.cooldown-dt);
  if(!c.active)return false;
  // Wait for the body to face the aimed direction before releasing.
  const turnReady=Math.abs(angleDelta(c.yaw,facing))<.22;
  c.age+=dt;
  if(!turnReady&&!c.released)c.age=Math.min(c.age,SPELL.windup-.001);
  const t=c.age,a=SPELL.windup,b=a+SPELL.release,end=b+SPELL.recovery;
  c.charge=t<a?smoothstep(t/a):1-smoothstep((t-a)/SPELL.release);
  c.thrust=t<a?0:t<b?smoothstep((t-a)/SPELL.release):1-smoothstep((t-b)/SPELL.recovery);
  c.recover=t>b?smoothstep((t-b)/SPELL.recovery):0;
  c.weight=t<a?smoothstep(t/.13):1-smoothstep((t-b)/SPELL.recovery);
  c.weight=clamp(c.weight,0,1);
  let fire=false;
  // Release at the peak of the forward staff gesture.
  if(!c.released&&t>=a+SPELL.release*.68){c.released=true;c.count++;fire=true}
  if(t>=end){c.active=false;c.weight=c.thrust=c.charge=0}
  return fire;
}
export function createBolt(){return {active:false,x:0,y:0,z:0,dx:0,dz:0,age:0,travel:0}}
export function launchBolt(b,x,y,z,yaw){
  Object.assign(b,{active:true,x,y,z,dx:Math.sin(yaw),dz:Math.cos(yaw),age:0,travel:0});return b;
}
export function advanceBolt(b,dt,solids){
  if(!b.active)return false;
  const d=SPELL.speed*dt,x0=b.x,z0=b.z;
  let hit=1;
  for(const s of solids){
    const x=x0-s.x,z=z0-s.z,r=s.r+.10;
    const q=x*b.dx+z*b.dz,h=q*q-(x*x+z*z-r*r);
    if(h<0)continue;
    const t=-q-Math.sqrt(h);
    if(t>=0&&t<=d)hit=Math.min(hit,t/d);
    else if(x*x+z*z<r*r)hit=0;
  }
  const remaining=SPELL.range-b.travel;
  if(remaining<=d)hit=Math.min(hit,Math.max(0,remaining/d));
  const travel=d*hit;b.x+=b.dx*travel;b.z+=b.dz*travel;b.travel+=travel;b.age+=dt;
  b.y=Math.max(heightAt(b.x,b.z)+.18,b.y-dt*.13);
  if(hit<1||b.travel>=SPELL.range||Math.abs(b.x)>39||Math.abs(b.z)>39){b.active=false;return true}
  return false;
}

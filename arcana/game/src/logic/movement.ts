export const settings = {
  "world": 80,
  "speed": 3.15,
  "acceleration": 8.2,
  "deceleration": 12,
  "turnRate": 7.5,
  "turnResponse": 10,
  "bodyRadius": 0.26,
  "cycleDistance": 1.45,
  "camX": 0.5070201266,
  "camZ": 0.8619342152
};
export type Motion = ReturnType<typeof createMotion>;
export interface Solid { x: number; z: number; r: number }
export interface GaitPose { z: number; lift: number; pitch: number }
export interface LegPose { hip: number; knee: number }
export function clamp(v: number, lo: number, hi: number){return Math.max(lo,Math.min(hi,v))}

export function damp(v: number, target: number, rate: number, dt: number){return target+(v-target)*Math.exp(-rate*dt)}

export function angleDelta(target: number, current: number){return Math.atan2(Math.sin(target-current),Math.cos(target-current))}

export function smoothstep(t: number){t=clamp(t,0,1);return t*t*(3-2*t)}

export function createMotion(x = 0, z = 0, yaw = 0){return {x,z,vx:0,vz:0,yaw,turn:0,speed:0,blend:0,phase:0,travel:0}}

export function collide(s: Motion, solids: readonly Solid[], radius: number, bound: number){
  s.x=clamp(s.x,-bound,bound);s.z=clamp(s.z,-bound,bound);
  for(let pass=0;pass<2;pass++)for(const b of solids){
    const dx=s.x-b.x,dz=s.z-b.z,r=b.r+radius,d2=dx*dx+dz*dz;
    if(d2>=r*r)continue;
    const d=Math.sqrt(d2),nx=d>.00001?dx/d:1,nz=d>.00001?dz/d:0;
    s.x=b.x+nx*r;s.z=b.z+nz*r;
    const v=s.vx*nx+s.vz*nz;if(v<0){s.vx-=v*nx;s.vz-=v*nz}
  }
  s.x=clamp(s.x,-bound,bound);s.z=clamp(s.z,-bound,bound);
}

export function stepMotion(s: Motion, inputX: number, inputY: number, dt: number, solids: readonly Solid[]){
  dt=clamp(dt,0,.05);
  const n=Math.max(1,Math.hypot(inputX,inputY)),ix=inputX/n,iy=inputY/n,amount=Math.min(1,Math.hypot(ix,iy));
  const tx=(ix*settings.camZ+iy*settings.camX)*settings.speed,tz=(-ix*settings.camX+iy*settings.camZ)*settings.speed;
  if(amount>.035){const delta=angleDelta(Math.atan2(tx,tz),s.yaw);s.turn=damp(s.turn,clamp(delta*settings.turnResponse,-settings.turnRate,settings.turnRate),16,dt);s.yaw+=s.turn*dt}
  else{s.turn=damp(s.turn,0,15,dt);s.yaw+=s.turn*dt}
  const rate=amount>.035?settings.acceleration:settings.deceleration;
  const alignment=amount>.035?(.12+.88*Math.pow(Math.max(0,Math.cos(angleDelta(Math.atan2(tx,tz),s.yaw))),.65)):1;
  s.vx=damp(s.vx,tx*alignment,rate,dt);s.vz=damp(s.vz,tz*alignment,rate,dt);
  const oldX=s.x,oldZ=s.z;s.x+=s.vx*dt;s.z+=s.vz*dt;collide(s,solids,settings.bodyRadius,settings.world*.5-1);
  const dist=Math.hypot(s.x-oldX,s.z-oldZ);s.speed=dt>0?dist/dt:0;s.travel+=dist;
  const stride=clamp(s.speed/settings.speed,0,1),turnStep=clamp(Math.abs(s.turn)/6,0,.75);
  s.blend=damp(s.blend,Math.max(stride,turnStep),9,dt);
  s.phase=(s.phase+dist/settings.cycleDistance+Math.abs(s.turn)*dt*.11)%1;
  return s;
}

export function gaitPose(phase: number, weight: number, side: number, out: GaitPose){
  const q=((phase+(side<0?.5:0))%1+1)%1,stance=.62;
  if(q<stance){const u=q/stance;out.z=(.29-.58*u)*weight;out.lift=0;out.pitch=-.10*Math.sin(Math.PI*u)*weight}
  else{const u=(q-stance)/(1-stance),e=smoothstep(u);out.z=(-.29+.58*e)*weight;out.lift=.19*Math.pow(Math.max(0,Math.sin(Math.PI*u)),1.5)*weight;out.pitch=.32*Math.sin(2*Math.PI*u)*weight}
  return out;
}

export function solveLeg(hipY: number, footY: number, z: number, out: LegPose){
  const a=.39,b=.37,dy=footY-hipY,d=clamp(Math.hypot(dy,z),.08,a+b-.001);
  const k=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
  out.knee=k;out.hip=Math.atan2(-z,-dy)-Math.atan2(b*Math.sin(k),a+b*Math.cos(k));return out;
}

export function seeded(seed: number){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}

export function heightAt(x: number, z: number){return .12*Math.sin(x*.22+z*.09)+.19*Math.sin(z*.16-x*.08)+.09*Math.cos(x*.48-z*.24)+.035*Math.sin(x*.85+z*.62)}

export function pathDistance(x: number, z: number){const center=2.6*Math.sin(z*.125)+1.1*Math.sin(z*.32);return Math.abs(x-center)}

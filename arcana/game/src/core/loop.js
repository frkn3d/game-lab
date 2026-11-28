export function createLoop(renderer,frame){
  let last=0,running=false;
  function tick(now){const raw=last?Math.max(0,(now-last)/1000):1/60;const dt=Math.min(.05,raw);last=now;frame(dt,now,raw)}
  return {
    start(){if(running)return;running=true;last=0;renderer.setAnimationLoop(tick)},
    pause(){if(!running)return;running=false;last=0;renderer.setAnimationLoop(null)},
    get running(){return running}
  };
}

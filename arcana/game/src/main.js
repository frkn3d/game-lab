import {createRenderer} from './core/renderer.js';
import {createLoop} from './core/loop.js';
import {createBridge} from './bridge.js';
import {createInput} from './ui/input.js';
import {getStrings} from './i18n/strings.js';
import {createMotion,stepMotion,heightAt,clamp} from './logic/movement.js';
import {createWorld} from './scenes/world.js';
import {createWizard,createAnimals} from './scenes/actors.js';

import {createMagic} from './scenes/magic.js';
import {createCast,beginCast,stepCast} from './logic/spell.js';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
let strings=getStrings(query.get('lang')||navigator.language||'tr');
const canvas=$('game'),loading=$('loading'),status=$('status'),legacy=$('legacy');
let engine=null,loop=null,bridge=null,abort=null;
function fail(error){
  console.error(error);loop?.pause();loading.hidden=false;status.textContent=strings.error;legacy.hidden=false;
}
function setLanguage(locale){
  strings=getStrings(locale);$('subtitle').textContent=strings.subtitle;$('help').textContent=strings.help;
  $('status').textContent=strings.loading;legacy.textContent=strings.legacy;
}
async function init(){
  setLanguage(query.get('lang')||navigator.language||'tr');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  try {
    engine=createRenderer(canvas);
    abort=new AbortController();const {signal}=abort;
    const {renderer,scene,camera}=engine;
    const world=createWorld(scene),wizard=createWizard(scene),animals=createAnimals(scene,world.solids);
    const magic=createMagic(scene,world.solids),cast=createCast();let aimYaw=NaN;
    const s=createMotion(0,0,.51),input=createInput(canvas,camera,signal);
    const windValues=[.48,1,1.8];
    let wind=1,quality=engine.quality,time=0,frames=0,elapsed=0,fps=0,lastWind=1;
    let showStats=query.get('debug')==='1'||query.get('e2e')==='1',sampleCount=0,slowSamples=0,manualQuality=false;
    const perf=$('performance');
    function refreshLabels(){
      $('wind').textContent=strings.windLabel+' · '+strings.wind[wind];
      $('quality').textContent=strings.qualityLabel+' · '+strings.quality[quality];
      $('stats-toggle').setAttribute('aria-label',strings.stats);perf.hidden=!showStats;
    }
    function applyQuality(q){
      quality=q;engine.setQuality(q);world.setQuality(q);refreshLabels();
    }
    function pause(){loop?.pause();input.clear()}
    function resume(){if(!document.hidden)loop?.start()}
    function stats(){
      return {fps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,grass:world.grassCount,magic:magic.stats(),quality,position:{x:s.x,z:s.z},yaw:s.yaw,blend:s.blend};
    }
    function render(dt,now=0,realDt=dt){
      time+=dt;
      const direction=input.sample(s.x,s.z);
      stepMotion(s,direction.x*(cast.active?.15:1),direction.y*(cast.active?.15:1),dt,world.solids);
      if(cast.active){const d=Math.atan2(Math.sin(cast.yaw-s.yaw),Math.cos(cast.yaw-s.yaw));s.yaw+=d*(1-Math.exp(-dt*15));}
      const fire=stepCast(cast,dt,s.yaw);
      lastWind+=(windValues[wind]-lastWind)*(1-Math.exp(-dt*2.5));
      wizard.update(s,time,dt,lastWind,cast);
      if(fire)magic.launch(wizard.muzzle(),cast.yaw);
      magic.update(dt,s,cast,wizard.muzzle(),aimYaw);
      $('cast').classList.toggle('busy',cast.active);
      animals.update(time,dt,s,magic.signals);
      world.update(time,dt,s.x,s.z,lastWind,engine.ratio,animals.rabbits,magic.signals);
      engine.follow(s.x,heightAt(s.x,s.z),s.z,dt);
      renderer.render(scene,camera);
      frames++;elapsed+=realDt;
      if(elapsed>=.9){
        fps=Math.round(frames/elapsed);frames=0;elapsed=0;
        if(showStats)perf.textContent=fps+' FPS  ·  '+renderer.info.render.calls+' DC  ·  '+Math.round(renderer.info.render.triangles/1000)+'K TRI';
        sampleCount++;
        // Performance adapts only after repeated samples, never from a single slow frame.
        if(sampleCount>3&&!manualQuality&&quality>0){
          slowSamples=fps<42?slowSamples+1:Math.max(0,slowSamples-1);
          if(slowSamples>=4){slowSamples=0;applyQuality(quality-1)}
        }
      }
    }
    applyQuality(quality);refreshLabels();
    wizard.update(s,0,1/60,lastWind);animals.update(0,1/60,s);world.update(0,1/60,s.x,s.z,lastWind,engine.ratio,animals.rabbits);
    engine.follow(s.x,heightAt(s.x,s.z),s.z,1/60);
    await renderer.compileAsync(scene,camera);
    render(1/60);loading.hidden=true;
    loop=createLoop(renderer,render);
    const button=$('cast');let aimStart=null;
    function aim(e){if(!aimStart)return;const dx=e.clientX-aimStart.x,dy=e.clientY-aimStart.y;aimYaw=Math.hypot(dx,dy)>14?Math.atan2(dx*.861934+dy*.50702,-dx*.50702+dy*.861934):s.yaw;}
    button.addEventListener('pointerdown',e=>{aimStart={x:e.clientX,y:e.clientY};button.setPointerCapture(e.pointerId);aimYaw=s.yaw},{signal});
    button.addEventListener('pointermove',aim,{signal});
    button.addEventListener('pointerup',e=>{aim(e);beginCast(cast,Number.isFinite(aimYaw)?aimYaw:s.yaw);aimStart=null;aimYaw=NaN},{signal});
    button.addEventListener('pointercancel',()=>{aimStart=null;aimYaw=NaN},{signal});
    document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();beginCast(cast,s.yaw)}},{signal});
    $('wind').addEventListener('click',()=>{wind=(wind+1)%3;refreshLabels()},{signal});
    $('quality').addEventListener('click',()=>{manualQuality=true;applyQuality((quality+1)%3)},{signal});
    $('stats-toggle').addEventListener('click',()=>{showStats=!showStats;refreshLabels()},{signal});
    document.addEventListener('visibilitychange',()=>document.hidden?pause():resume(),{signal});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();fail(new Error('WebGL context lost'))},{signal});
    canvas.addEventListener('webglcontextrestored',()=>location.reload(),{signal});
    bridge=createBridge(pause,resume,locale=>{setLanguage(locale);refreshLabels()});bridge.ready();
    if(query.get('e2e')==='1'){
      window.__test={stats,pause,resume,reset(){input.clear();magic.reset();Object.assign(cast,createCast());wizard.feet.ready=false;Object.assign(s,createMotion(0,0,.51))}};
    }
    window.addEventListener('pagehide',e=>{pause();if(!e.persisted){abort.abort();bridge.dispose();engine.dispose()}},{signal});
    window.addEventListener('pageshow',e=>{if(e.persisted)resume()},{signal});
    resume();
  }catch(e){fail(e)}
}
init();

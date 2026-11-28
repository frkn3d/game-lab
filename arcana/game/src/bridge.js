export function createBridge(onPause,onResume,onLocale){
  const bridge={receive(message){
    let m;
    try{m=typeof message==='string'?JSON.parse(message):message}catch{return}
    if(m?.type==='pause')onPause();
    else if(m?.type==='resume')onResume();
    else if(m?.type==='setLocale'&&typeof m.locale==='string')onLocale(m.locale);
  }};
  window.logspaceBridge=bridge;
  return {ready(){window.logspace?.postMessage(JSON.stringify({type:'ready'}))},dispose(){if(window.logspaceBridge===bridge)delete window.logspaceBridge}};
}

'use strict';
const CACHE='strogs-shell-v0.0.11',ASSETS='strogs-libraries-v1',ROOT=new URL(self.registration.scope),HOME=new URL('index.html',ROOT).href,SHELL=['./index.html','./upgrade.js?v=0.0.11','./upgrade.css?v=0.0.11','./catalog-data.js?v=0.0.11','./catalog.js?v=0.0.11','./simple.js?v=0.0.11','./simple.css?v=0.0.11','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(x=>new Request(new URL(x,ROOT).href,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('strogs-')&&k!==CACHE&&k!==ASSETS).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')e.waitUntil(self.skipWaiting())});
self.addEventListener('fetch',e=>{let r=e.request,u=new URL(r.url);if(r.method!=='GET')return;const own=u.origin===ROOT.origin&&u.pathname.startsWith(ROOT.pathname),lib=u.hostname==='cdn.jsdelivr.net'||(u.hostname==='storage.googleapis.com'&&u.pathname.startsWith('/mediapipe-models/'));
if(own&&r.mode==='navigate'){e.respondWith((async()=>{let c=await caches.open(CACHE),hit=await c.match(HOME);if(hit)return hit;let res=await fetch(r);if(res.ok)await c.put(HOME,res.clone()).catch(()=>{});return res})());return}
if(own||lib)e.respondWith((async()=>{let c=await caches.open(lib?ASSETS:CACHE),hit=await c.match(r);if(hit)return hit;let res=await fetch(r);if(res.ok||res.type==='opaque')await c.put(r,res.clone()).catch(()=>{});return res})());
});
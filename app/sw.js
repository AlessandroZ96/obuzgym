/* ObuzGym Offline - service worker: conserva l'app sul telefono per usarla senza rete.
   I dati NON passano di qui: restano nel database del telefono. */
const CACHE="obuzgym-4.0.0";
const FILES=["./","css/app.css","icon-180.png","icon-512.png","index.html","js/analysis.js","js/body.js","js/boot.js","js/core.js","js/editor.js","js/engine.js","js/exercises.js","js/pages.js","js/plans.js","js/profile.js","js/records.js","js/rest.js","js/schema.js","js/share.js","js/sql-wasm-bin.js","js/sql-wasm.js","js/store.js","js/v31.js","js/versions.js","js/workout.js","manifest.json"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});

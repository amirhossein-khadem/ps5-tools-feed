const version='payload-hub-v2',shell=['./','./index.html','./studio.js','./studio.css','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(shell)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>(x.startsWith('orbit-studio-')||x.startsWith('payload-hub-'))&&x!==version).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
self.onfetch=e=>{
 const u=new URL(e.request.url);
 if(!shell.some(path=>new URL(path,self.registration.scope).href===u.href))return;
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok){const c=await caches.open(version);await c.put(e.request,r.clone())}return r}).catch(()=>caches.match(e.request)))
};

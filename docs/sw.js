self.oninstall=e=>e.waitUntil(self.skipWaiting());
self.onactivate=e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k==='payload-hub-v2'||k==='orbit-studio-v1')await caches.delete(k);
 await self.registration.unregister();
})());

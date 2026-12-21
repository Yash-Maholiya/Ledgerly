const cacheName='ledgerly-'+self.registration.scope+'-10'
const files=['./','./index.html','./style.css','./app.mjs','./core.mjs','./mark.svg','./manifest.webmanifest','./192.png','./512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'}))))))
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ledgerly-'+self.registration.scope+'-')&&k!==cacheName).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request)))
})

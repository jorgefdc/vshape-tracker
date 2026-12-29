const version = "__BUILD__";
const cacheName = "vshape-app-pwa-" + version;
const files = [/* FILES */].map(path => "/" + path);

async function prepare() {
  const page = await fetch("/", {cache:"no-store"});
  if (!page.ok || !(await page.clone().text()).includes('name="ns-build" content="'+version+'"'))
    throw Error("Versão da página incompatível");
  const cache = await caches.open(cacheName);
  // A failed download must never replace the previous working shell.
  await cache.addAll(files.map(path => new Request(path,{cache:"reload"})));
  await cache.put("/",page);
  await self.skipWaiting();
}
self.addEventListener("install", e=>e.waitUntil(prepare()));
self.addEventListener("activate", e=>e.waitUntil((async()=>{
  await self.clients.claim();
  for(const key of await caches.keys())
    if(key.startsWith("vshape-") && key!==cacheName) await caches.delete(key);
})()));
self.addEventListener("message",e=>{
  if(e.data==="ns-version") e.ports[0]?.postMessage(version);
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=="GET" || url.origin!==self.location.origin) return;
  const home=request.mode==="navigate" && ["/","/index.html"].includes(url.pathname);
  if(!home && !files.includes(url.pathname)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if(url.pathname==="/manifest.webmanifest" || url.pathname.startsWith("/d1-mark-")){
      try {
        const live=await fetch(request,{cache:"no-store"});
        if(live.ok)return live;
      } catch { /* Use the verified offline version below. */ }
    }
    const cached=await cache.match(home?"/":url.pathname);
    return cached || fetch(request);
  })());
});

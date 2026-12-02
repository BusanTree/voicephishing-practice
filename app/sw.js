// 오프라인용 서비스 워커 (https로 올렸을 때만 등록됨)
const V = 'vp-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(['./', 'index.html', 'css/app.css', 'js/lines.js', 'js/audio.js', 'js/ui.js', 'js/engine.js', 'js/scenarios.js', 'js/app.js', 'icon.svg', 'manifest.webmanifest']))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok && new URL(e.request.url).origin === location.origin) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return res; }))); });

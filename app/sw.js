// 오프라인용 서비스 워커 (https로 올렸을 때만 등록됨)
// 화면·코드는 "최신 먼저"(인터넷이 되면 항상 새 버전), 음성·그림은 "저장본 먼저"(빠르고 데이터 절약).
// 고친 내용을 올릴 때마다 V를 바꾼다.
const V = 'vp-2026-12-03a';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/lines.js', 'js/audio.js', 'js/ui.js', 'js/engine.js', 'js/scenarios.js', 'js/app.js', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png', 'manifest.webmanifest'];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(SHELL);
    // 음성 80줄을 미리 받아 둔다(약 2MB). 복지관처럼 인터넷이 약한 곳에서도 끊기지 않게.
    try {
      const m = await (await fetch('audio/manifest.json', { cache: 'no-cache' })).json();
      await Promise.all(Object.keys(m.lines || {}).map(id => c.add('audio/' + id + '.mp3').catch(() => {})));
    } catch (err) { }
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  const media = /\.(mp3|png|svg)$/.test(url.pathname);
  if (media) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(req, cp)); } return res; }))); return; }
  e.respondWith(fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(req, cp)); } return res; }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});

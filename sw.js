// FAISAR SA · service worker: la app abre sin señal y envía lo pendiente cuando vuelve la conexión.
const CACHE = 'faisar-v1';
const BASE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.url.includes('script.google.com') || r.url.includes('googleusercontent.com')) return;
  e.respondWith(fetch(r).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || caches.match('index.html'))));
});
function idb() { return new Promise((ok, ko) => { const q = indexedDB.open('faisar', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); }); }
async function enviar() {
  const db = await idb();
  const item = await new Promise(ok => { const g = db.transaction('kv').objectStore('kv').get('outbox'); g.onsuccess = () => ok(g.result); g.onerror = () => ok(null); });
  if (!item) return;
  const res = await fetch(item.api, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(item.body)});
  const j = await res.json();
  if (!j.ok) throw new Error(j.err || 'error');
  await new Promise(ok => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete('outbox'); t.oncomplete = ok; t.onerror = ok; });
}
self.addEventListener('sync', e => { if (e.tag === 'faisar-envio') e.waitUntil(enviar()); });

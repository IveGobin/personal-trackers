// Povećaj broj kod svake izmjene bilo koje datoteke s popisa (vidi CLAUDE.md).
const CACHE = 'dnevnik-v10';
const ASSETS = [
  './dnevnik-prehrane-i-tezine.html',
  './manifest.json',
  './dnevnik-sah-i-engleski.html',
  './manifest-sah-engleski.json',
  './dnevnik-potrosnje.html',
  './manifest-potrosnja.json',
  './icons/novac-apple-touch-icon.png',
  './icons/novac-192.png',
  './icons/novac-512.png',
  './icons/sah-apple-touch-icon.png',
  './icons/sah-192.png',
  './icons/sah-512.png',
  './vendor/chart.umd.min.js',
  './vendor/fonts.css',
  ...Array.from({ length: 10 }, (_, i) => `./vendor/fonts/f${String(i).padStart(2, '0')}.woff2`),
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Koliko čekamo mrežu prije nego što stranicu prikažemo iz cachea.
const NETWORK_TIMEOUT = 3000;

// Stranice: prvo mreža (nova verzija se vidi odmah), a cache kad smo offline ili je veza spora.
// Ostalo (Chart.js, fontovi, ikone): prvo cache, uz osvježavanje u pozadini.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const isPage = e.request.mode === 'navigate';
  const cached = caches.match(e.request, { ignoreSearch: true });
  // 'no-cache': provjeri na serveru i kad HTTP cache još smatra kopiju svježom.
  const network = isPage ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request);

  // waitUntil: preglednik ne smije ugasiti worker prije nego što se nova kopija spremi.
  e.waitUntil(network.then(res => {
    if (!res.ok) return;
    const copy = res.clone();
    return caches.open(CACHE).then(c => c.put(e.request, copy));
  }).catch(() => {}));

  e.respondWith(cached.then(hit => {
    if (!hit) return network;
    if (!isPage) return hit;
    const timeout = new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT, hit));
    return Promise.race([network.then(res => res.ok ? res : hit, () => hit), timeout]);
  }));
});

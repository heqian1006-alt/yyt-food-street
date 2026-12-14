/* 袁岳庭美食街 · 全量离线缓存 Service Worker */
const CACHE_NAME = 'yyt-food-street-v2';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/data.js',
  './js/audio.js',
  './js/game.js',
  './assets/icon-180.png',
  './assets/icon-512.png',
  './assets/bg/street_scene.jpg',
  './assets/cats/cat_chef_orange.png',
  './assets/cats/cat_guest_calico.png',
  './assets/cats/cat_guest_white.png',
  './assets/cats/cat_guest_tuxedo.png',
  './assets/shops/shop_dimsum.png',
  './assets/shops/shop_bbq.png',
  './assets/shops/shop_drink.png',
  './assets/shops/shop_dessert.png',
  './assets/items/gen_dimsum.png',
  './assets/items/dimsum_1.png',
  './assets/items/dimsum_2.png',
  './assets/items/dimsum_3.png',
  './assets/items/dimsum_4.png',
  './assets/items/dimsum_5.png',
  './assets/items/dimsum_6.png',
  './assets/items/cook_steamer.png',
  './assets/items/sig_dimsum.png',
  './assets/items/gen_bbq.png',
  './assets/items/bbq_1.png',
  './assets/items/bbq_2.png',
  './assets/items/bbq_3.png',
  './assets/items/bbq_4.png',
  './assets/items/bbq_5.png',
  './assets/items/bbq_6.png',
  './assets/items/cook_skillet.png',
  './assets/items/sig_bbq.png',
  './assets/items/gen_drink.png',
  './assets/items/drink_1.png',
  './assets/items/drink_2.png',
  './assets/items/drink_3.png',
  './assets/items/drink_4.png',
  './assets/items/drink_5.png',
  './assets/items/drink_6.png',
  './assets/items/cook_blender.png',
  './assets/items/sig_drink.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});

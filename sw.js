const CACHE_NAME = 'karteikarten-v1';

const APP_SHELL = [
    './',
    './index.html',
    './style.css',
    './manifest.webmanifest',
    './js/storage.js',
    './js/state.js',
    './js/utils.js',
    './js/markdown.js',
    './js/modal.js',
    './js/sets.js',
    './js/flashcards.js',
    './js/quiz.js',
    './js/sidebar.js',
    './js/theme.js',
    './js/main.js',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-512-maskable.png',
    './icons/apple-touch-icon.png'
];


self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

// Network-first: online immer die neueste Version, offline aus dem Cache
self.addEventListener('fetch', event => {
    const request = event.request;

    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request, { ignoreSearch: true }))
    );
});

// Service worker: guarda o app e o banco de linhas no celular para abrir rápido e funcionar com internet fraca.
// Dados ao vivo (/api/...) nunca são guardados.
const VERSAO = 'v1';
const CACHE_APP = `app-${VERSAO}`;
const CACHE_DADOS = 'dados-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_APP).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icones/icone.svg'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== CACHE_APP && k !== CACHE_DADOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // mapas e busca de endereços: direto da rede
  if (url.pathname.startsWith('/api/')) return; // ao vivo: sempre da rede

  // Banco de linhas: do celular; vai à rede só quando o app pede atualização (cache: 'reload') ou não tem cópia.
  if (url.pathname === '/data/rede.json' || url.pathname === '/data/trajetos.json') {
    e.respondWith(
      caches.open(CACHE_DADOS).then(async (cache) => {
        if (req.cache !== 'reload') {
          const guardado = await cache.match(url.pathname);
          if (guardado) return guardado;
        }
        const r = await fetch(req);
        if (r.ok) cache.put(url.pathname, r.clone());
        return r;
      }),
    );
    return;
  }
  if (url.pathname === '/data/versao.json') return; // sempre da rede

  // Páginas: rede primeiro, com cópia de reserva para abrir sem internet.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const copia = r.clone();
          caches.open(CACHE_APP).then((c) => c.put('/', copia));
          return r;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // Arquivos do app (nomes com hash): do celular primeiro.
  e.respondWith(
    caches.match(req).then(
      (guardado) =>
        guardado ||
        fetch(req).then((r) => {
          if (r.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icones/'))) {
            const copia = r.clone();
            caches.open(CACHE_APP).then((c) => c.put(req, copia));
          }
          return r;
        }),
    ),
  );
});

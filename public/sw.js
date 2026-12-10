/* Service worker do Meunier (PWA).
 * Regra de privacidade: nunca guarda em cache páginas ou respostas autenticadas
 * (/admin, /portal, /entrar, /api). Só guarda o shell público, os arquivos estáticos
 * e uma página de aviso sem conexão. */
const VERSAO = 'meunier-v1';
const ESTATICOS = [
  '/offline',
  '/marca/golden-park-ecolazer.png',
  '/marca/icone-192.png',
  '/marca/icone-512.png',
  '/manifest.webmanifest',
];
const PRIVADOS = ['/admin', '/portal', '/entrar', '/api'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESTATICOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Conteúdo autenticado e dados dinâmicos: sempre da rede, nunca em cache.
  if (PRIVADOS.some((p) => url.pathname === p || url.pathname.startsWith(p + '/'))) return;

  // Arquivos estáticos com nome fixo: cache primeiro.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/marca/')) {
    evento.respondWith(
      caches.match(pedido).then((achado) =>
        achado ||
        fetch(pedido).then((resposta) => {
          const copia = resposta.clone();
          caches.open(VERSAO).then((c) => c.put(pedido, copia));
          return resposta;
        }),
      ),
    );
    return;
  }

  // Páginas públicas: rede primeiro; sem conexão, mostra o aviso.
  if (pedido.mode === 'navigate') {
    evento.respondWith(fetch(pedido).catch(() => caches.match('/offline')));
  }
});

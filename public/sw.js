// public/sw.js
// Service worker de NutriApp: guarda las páginas y archivos de la app en el
// dispositivo para que abra sin internet. Los datos (pacientes, planes...)
// los guarda Firebase por su cuenta, no este archivo.

const VERSION = 'nutriapp-v3';
const CACHE_PAGINAS = `${VERSION}-paginas`;
const CACHE_ARCHIVOS = `${VERSION}-archivos`;

// Con barra final: así las sirve el hosting sin redirigir
const PAGINAS = [
  '/',
  '/dietas/',
  '/calculadora/',
  '/pacientes/',
  '/gestionar-planes/',
  '/gestionar-preparaciones/',
  '/respaldo/'
];

// Quita la barra final para que /calculadora y /calculadora/ sean la misma página
const rutaPagina = (url) => (url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/');

const ARCHIVOS_FIJOS = [
  '/manifest.webmanifest',
  '/nutriapp.svg',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png'
];

// El navegador no acepta mostrar una página guardada que vino de una
// redirección (p. ej. /calculadora -> /calculadora/). Se guarda una copia limpia.
async function copiaLimpia(respuesta) {
  if (!respuesta.redirected) return respuesta;
  return new Response(await respuesta.blob(), {
    status: respuesta.status,
    statusText: respuesta.statusText,
    headers: respuesta.headers
  });
}

// Busca los archivos /_astro/ que usa un HTML o un JS
const RUTA_ASTRO = /\/_astro\/[A-Za-z0-9_.\-]+\.(?:js|css|mjs)/g;
const IMPORT_RELATIVO = /["'](\.\/[A-Za-z0-9_.\-]+\.(?:js|mjs))["']/g;

async function guardarTodo() {
  const paginas = await caches.open(CACHE_PAGINAS);
  const archivos = await caches.open(CACHE_ARCHIVOS);
  const pendientes = new Set();

  for (const ruta of PAGINAS) {
    try {
      const respuesta = await fetch(ruta, { cache: 'no-cache' });
      if (!respuesta.ok) continue;
      const html = await respuesta.clone().text();
      await paginas.put(rutaPagina(new URL(ruta, self.location.origin)), await copiaLimpia(respuesta));
      (html.match(RUTA_ASTRO) || []).forEach(a => pendientes.add(a));
    } catch (e) {
      // Sin conexión durante la instalación: se guardará al visitarla
    }
  }

  // Recorre los JS para encontrar los archivos que importan
  const vistos = new Set();
  while (pendientes.size) {
    const [ruta] = pendientes;
    pendientes.delete(ruta);
    if (vistos.has(ruta)) continue;
    vistos.add(ruta);
    try {
      const respuesta = await fetch(ruta);
      if (!respuesta.ok) continue;
      if (/\.m?js$/.test(ruta)) {
        const codigo = await respuesta.clone().text();
        for (const m of codigo.matchAll(IMPORT_RELATIVO)) {
          pendientes.add(new URL(m[1], self.location.origin + ruta).pathname);
        }
      }
      await archivos.put(ruta, respuesta);
    } catch (e) {
      // Se intentará al usarlo
    }
  }

  await Promise.all(ARCHIVOS_FIJOS.map(async ruta => {
    try {
      const respuesta = await fetch(ruta);
      if (respuesta.ok) await archivos.put(ruta, respuesta);
    } catch (e) { /* ignorar */ }
  }));
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(guardarTodo().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter(n => !n.startsWith(VERSION)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});


self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Firebase, Google y demás servicios externos van directo a internet
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__/')) return;

  // Páginas: primero internet (para tener la última versión); sin conexión, la copia guardada
  if (request.mode === 'navigate') {
    evento.respondWith((async () => {
      const paginas = await caches.open(CACHE_PAGINAS);
      try {
        const respuesta = await fetch(request);
        if (respuesta.ok) copiaLimpia(respuesta.clone()).then(r => paginas.put(rutaPagina(url), r));
        return respuesta;
      } catch (e) {
        return (await paginas.match(rutaPagina(url)))
          || (await paginas.match('/'))
          || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // Archivos de la app: la copia guardada si existe; si no, internet y se guarda
  evento.respondWith((async () => {
    const archivos = await caches.open(CACHE_ARCHIVOS);
    const guardado = await archivos.match(request, { ignoreSearch: true });
    if (guardado) return guardado;
    const respuesta = await fetch(request);
    if (respuesta.ok && (url.pathname.startsWith('/_astro/') || /\.(png|svg|jpg|jpeg|webp|ico|webmanifest)$/.test(url.pathname))) {
      archivos.put(request, respuesta.clone());
    }
    return respuesta;
  })());
});

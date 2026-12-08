const GRUPOS = [{"almacen":"gasolinera-app-d70b503e0e2f","ficheros":["assets/index-9J4NwvlI.js","assets/index-DpevyZzX.css","iconos/icono-180.png","iconos/icono-192.png","iconos/icono-512.png","index.html","manifest.webmanifest"]},{"almacen":"gasolinera-lectores-17d23280bd7a","ficheros":["vendor/tesseract/eng.traineddata.gz","vendor/tesseract/tesseract-core-lstm.wasm.js","vendor/tesseract/tesseract-core-relaxedsimd-lstm.wasm.js","vendor/tesseract/tesseract-core-simd-lstm.wasm.js","vendor/tesseract/worker.min.js","vendor/zxing_reader.wasm"]}]
// La lista GRUPOS la añade generar-sw.mjs encima de este código.

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    (async () => {
      for (const { almacen, ficheros } of GRUPOS) {
        const cache = await caches.open(almacen)
        const faltan = []
        for (const f of ficheros) if (!(await cache.match(f))) faltan.push(f)
        await cache.addAll(faltan.map((f) => new Request(f, { cache: 'reload' })))
      }
    })(),
  )
})

// Sin skipWaiting: la versión nueva releva a la anterior al cerrar la app,
// nunca con una pantalla a medias.
self.addEventListener('activate', (evento) => {
  const vigentes = GRUPOS.map((g) => g.almacen)
  evento.waitUntil(
    (async () => {
      for (const nombre of await caches.keys()) {
        if (nombre.startsWith('gasolinera-') && !vigentes.includes(nombre)) await caches.delete(nombre)
      }
      await self.clients.claim()
    })(),
  )
})

async function guardado(peticion) {
  for (const { almacen } of GRUPOS) {
    // ignoreVary: la página pide el código con una cabecera (Origin) que no se
    // usó al guardarlo; sin esto la app se queda en blanco sin conexión.
    const respuesta = await (await caches.open(almacen)).match(peticion, { ignoreSearch: true, ignoreVary: true })
    if (respuesta) return respuesta
  }
}

self.addEventListener('fetch', (evento) => {
  const { request } = evento
  // Lo externo (Open Food Facts) va siempre a internet.
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return

  if (request.mode === 'navigate') {
    // La página se pide primero a internet para ver las novedades enseguida;
    // sin cobertura, o si tarda, se abre la guardada.
    evento.respondWith(
      (async () => {
        try {
          const respuesta = await fetch(request, { signal: AbortSignal.timeout(3000) })
          if (respuesta.ok) return respuesta
        } catch {
          // Sin conexión.
        }
        return (await guardado('index.html')) ?? fetch(request)
      })(),
    )
    return
  }

  evento.respondWith((async () => (await guardado(request)) ?? fetch(request))())
})

# REST vs. GraphQL — Cafetería Origen

Comparativa de una página con lo que se ganó y lo que se perdió al migrar la API de **Cafetería Origen** desde REST (TP4) hacia **GraphQL con Apollo Server 4** (`POST /graphql`).

---

## 1. Peticiones en DevTools (`Network → Fetch/XHR`)

### Carga inicial del sitio público (`/`)

| Escenario | Requests | Detalle | Tamaño transferido | Latencia observada |
|---|---:|---|---:|---|
| REST (baseline TP4) | 3 | `csrf-token`, `productos`, `comentarios` | ~8,6 kB | — |
| GraphQL (etapa intermedia con `csrf-token`) | 3 | `csrf-token`, `Catalogo`, `Resenas` | 3,0 kB (`1,1` + `1,0` + `0,9` kB) | `csrf-token`: 25 ms · `Catalogo`: 14 ms · `Resenas`: 13 ms |
| GraphQL (final, sin `/api/csrf-token` en `app.js`) | 2 | `POST /graphql` (`Catalogo`, `Resenas`) | *[completar medición exacta en DevTools]* | *[completar]* |

> En la versión final se eliminó la llamada a `GET /api/csrf-token` de `src/public/js/app.js` y `src/public/js/admin.js` (Apollo usa `csrfPrevention: true` + cookie `SameSite`), reduciendo la carga inicial pública a **2 requests `POST /graphql`**. Además, `Query.productos` volvió a filtrar en servidor mediante `FiltroProductos` (`tipo`, `origen`, `texto`, `precioMax`), `variedad` devuelve `{ nombre descripcion }` y `Resena` expone `puntaje`.

### Pantalla de pedidos / cola de barra (`/barra.html`)

| Métrica | Antes (REST sin agrupar) | Después (GraphQL + DataLoader) |
|---|---|---|
| **Peticiones para mostrar pedidos con ítems y mesa** | `1` por lista de pedidos + llamadas adicionales por producto/mesa según la pantalla | **1 única petición `POST /graphql`** trayendo `pedidos` + `mesa` + `items.producto` |
| **Consultas SQL (problema N+1)** | Una consulta por relación si se resolvía sin agrupar | Agrupadas en lote con **DataLoader** (`src/graphql/loaders.ts`) |
| **Medición exacta en DevTools** | *[completar capturas/kB del baseline si se conservan]* | *[completar cantidad, kB y ms reales abriendo `/barra.html` logueado como `barista`]* |

---

## 2. Comparativa técnica

### Caché HTTP
- **REST (ventaja):** las lecturas (`GET /api/productos`, `GET /api/comentarios`) tienen URLs únicas, por lo que navegadores, CDNs y proxies aprovechan directamente `Cache-Control`, `ETag` y `304 Not Modified`.
- **GraphQL (costo):** todas las operaciones viajan por `POST /graphql` a la misma URL, por lo que la caché HTTP tradicional **no aplica de forma automática**. Para cachear lecturas se requiere caché del lado del cliente (ej. Apollo Client normalizado), caché en servidor/Redis o *persisted queries* enviadas por `GET` solo para consultas.

### Códigos de estado HTTP
- **REST:** expresa el resultado en el status HTTP (`200`, `400`, `401`, `403`, `404`, `429`, `500`).
- **GraphQL:** casi toda operación válida devuelve **`200 OK`** incluso cuando hay errores de negocio o permisos; los errores viajan en `errors[]` con `extensions.code` (`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`). Las excepciones de capa HTTP aparecen ante errores de transporte/validación previa (por ejemplo `400` en batching rechazado o sintaxis inválida y `429` en rate limit HTTP). Esto obliga al cliente (`src/public/js/graphql.js`) a inspeccionar `body.errors` aunque `res.ok` sea `true`.

### Subida de archivos
- **REST:** resuelve `multipart/form-data` y archivos binarios de forma nativa (`POST /api/admin/imagenes` como excepción arquitectónica sugerida por la consigna, aprovechando las validaciones de extensión, tipo MIME real y tamaño de `src/imagenes.ts`).
- **GraphQL:** no está pensado para transportar binarios; meter archivos en el esquema agranda la superficie de ataque y encarece el parseo. En el estado actual del repo, las rutas REST heredadas no se montan en `src/app.ts` (`GQL-07`) y el formulario de subida en `admin.html` informa explícitamente que la operación no está disponible en la API GraphQL actual.

---

## 3. Qué ganamos y qué perdimos

| Ganamos con GraphQL | Perdimos / pagamos como costo |
|---|---|
| Un único contrato tipado de punta a punta (`schema.graphql` → Codegen → TypeScript estricto) y cliente centralizado (`graphql.js`). | Mayor complejidad de seguridad en el servidor: hay que defender introspección, profundidad, alias, complejidad, batching, sugerencias de esquema y autorización por campo (fallas 25–32). |
| Cada pantalla pide solo los campos que necesita (sin *overfetching* ni un endpoint nuevo por vista) y agrupa relaciones en una sola petición (`barra.html`). | Pérdida de caché HTTP estándar por URL y de semántica inmediata en los status HTTP para herramientas de monitoreo simples. |
| Resolución eficiente de relaciones (`Pedido.mesa`, `Mesa.pedidos`, `ItemPedido.producto`) evitando N+1 gracias a **DataLoader**. | Manejo de archivos binarios fuera del esquema y ausencia en la API actual de operaciones CRUD legadas del panel (alta/edición/borrado de productos, cambio de contraseña y diagnóstico). |
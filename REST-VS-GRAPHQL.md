# REST vs. GraphQL — Cafetería Origen

Documento de cierre de la migración del frontend público (`index.html` + `public/js/app.js` + `public/js/graphql.js`) desde endpoints REST hacia Apollo Server / GraphQL en el proyecto **Cafetería Origen** (`origen_app` / `origen_db`).

---

## 1. Medición en DevTools (`Network -> Fetch/XHR`)

### Carga inicial del sitio público

| Métrica | REST (baseline) | GraphQL (post-migración) | Diferencia |
| :--- | :---: | :---: | :---: |
| **Requests totales (`Fetch/XHR`)** | 3 | 3 | 0 |
| **Rutas / operaciones** | `csrf-token`, `productos`, `comentarios` | `csrf-token`, `Catalogo`, `Resenas` | Reemplazo de REST de lectura por `POST /graphql` |
| **Tamaño transferido (`graphql`)** | — | 1.9 kB (`1.0 kB` + `0.9 kB`) | — |
| **Tamaño total (`Fetch/XHR`)** | ~8.6 kB | 3.0 kB (`1.1 kB` + `1.0 kB` + `0.9 kB`) | -5.6 kB aprox. |
| **Latencia de operaciones** | — | `csrf-token`: 25 ms · `Catalogo`: 14 ms · `Resenas`: 13 ms | Respuestas `200 OK` |

---

## 2. Diferencias clave observadas en el proyecto

### Contrato y tipado
* **REST:** múltiples rutas con payloads fijos definidos por controlador (por ejemplo `/api/productos` con filtros por query string y `/api/comentarios`).
* **GraphQL:** un único endpoint (`POST /graphql`) validado contra el esquema del servidor, donde el cliente declara exactamente qué campos necesita.

### Filtrado y acoplamiento al schema
* En la versión migrada de `app.js`, `Query.productos` no expuso argumentos de filtrado (`tipo`, `variedad`, `q`) en el esquema actual, por lo que el filtrado por chip, origen y búsqueda se resolvió en el cliente sobre la lista devuelta.
* `Producto.variedad` se resolvió como objeto anidado (`variedad { nombre }`) sin campo `id` en `Variedad`, y el campo de tamaño resultó ser `tamanio`.
* `Resena` no expuso `calificacion` en el schema consultado (`id`, `autor`, `texto`), requiriendo lectura defensiva de campos de puntaje en el frontend.

### Códigos de estado HTTP y manejo de errores
* **REST:** los errores de rutas inexistentes tras la migración se manifestaron como `404 Not Found` (`productos`, `comentarios`).
* **GraphQL:** los errores de sintaxis, argumentos desconocidos o campos inexistentes devolvieron `400 Bad Request` con cuerpo JSON `errors[].extensions.code = "BAD_USER_INPUT"`.

### Seguridad y convivencia
* Se conservó `csrf-token` (`200`) y la carga modular ES (`<script type="module" src="/js/app.js">`) en `index.html`.
* En `app.js`, las mutaciones (`CrearPedido`, `CrearResena`) se canalizaron por `consultar(mutation, variables, operationName)` manteniendo el carrito intacto ante fallos y renderizando textos con `textContent`.

---


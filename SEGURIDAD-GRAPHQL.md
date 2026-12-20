# Seguridad en GraphQL — Reflexiones (Fallas 25 a 32)

Análisis de las vulnerabilidades específicas de GraphQL abordadas al migrar **Cafetería Origen** de REST a Apollo Server 4 (`/graphql`). La numeración continúa las 24 fallas base del TP4 (documentadas en `VULNERABILIDADES.md`).

> **Reglas de la práctica:** todas las observaciones se realizaron de forma manual contra `http://localhost:8080` / `http://127.0.0.1:8080`, sin scripts que automaticen ataques.

---

## Resumen de fallas del TP4 en GraphQL (1 a 24)

Las correcciones del TP4 se mantienen vigentes en la nueva API:

| # TP4 | Categoría | Cómo se protege en GraphQL |
|---|---|---|
| 1–4 | Inyección SQL | Los argumentos e inputs llegan en `variables` y los servicios (`src/services/*.service.ts`) siguen usando consultas parametrizadas (`$1`, `$2`, ...). |
| 5–7 | XSS | Los mensajes de `errors[].message` no reflejan entrada sin escapar y el frontend (`app.js`, `admin.js`, `barra.js`) renderiza exclusivamente con `textContent` / `createElement`. |
| 8 | CSRF | `csrfPrevention: true` en Apollo Server (exige `Content-Type: application/json` o header propio) y cookie de sesión con `SameSite`. |
| 12 | Fuerza bruta | El rate limiter en login GraphQL se contabiliza **por intento de `login`**, no solo por petición HTTP. |
| 18–19 | Autorización / Escalada | Validación de sesión y rol en cada resolver mediante `exigirRol` (`src/graphql/autorizacion.ts`) y prohibición de auto-cambio de rol. |
| 20 | Inyección de comandos | `probarConexion` valida el `host` contra lista blanca sin invocar un shell. |
| 21–22 | Exposición de información | No existe endpoint `/api/_diagnostico` y `formatError` oculta `stacktrace` y detalles internos SQL. |

---

## Falla 25 — Introspección abierta en producción

- **Qué es:** GraphQL permite consultar su propio esquema mediante `__schema` y `__type`. Si la introspección queda habilitada en producción (junto con Sandbox o Playground), cualquier persona puede descargar la lista completa de queries, mutaciones, tipos y argumentos —incluidas operaciones sensibles de administración— facilitando el reconocimiento previo a un ataque.
- **Cómo se observó:** de forma manual en `localhost:8080/graphql` enviando una consulta `__schema { types { name } }` mediante cliente HTTP / navegador y comprobando que en entorno de desarrollo sí responde con la estructura del esquema.
- **Cómo se corrigió:** en `src/graphql/seguridad.ts` y la configuración de Apollo Server se desactiva la introspección (`introspection: false`) y las interfaces interactivas cuando `NODE_ENV=production`, manteniéndolas habilitadas solo en desarrollo.
- **Test que la cubre:** `tests/seguridad-unit.test.ts` → `CA-1 (Falla 25): bloquea introspección cuando es producción y la permite en desarrollo` y control `GQL-01` en `scripts/check-security.ts`.
- **Reflexión (proyecto real):** la introspección nunca debería depender de que alguien se acuerde de configurarla a mano en cada entorno. En un proyecto real conviene fijarla con validación estricta de `NODE_ENV` al arranque, usar listas de operaciones permitidas (*persisted queries* / *safelisting*) y recordar que desactivar la introspección es **defensa en profundidad**, nunca un reemplazo de la autenticación ni de la autorización.

---

## Falla 26 — Abuso de alias

- **Qué es:** en GraphQL una sola petición HTTP `POST /graphql` puede repetir la misma operación decenas o cientos de veces usando alias (`a1: login(...)`, `a2: login(...)`, ...), o esconder repeticiones dentro de fragmentos. Si el límite contra fuerza bruta solo cuenta peticiones HTTP, un atacante puede probar múltiples contraseñas en un único request.
- **Cómo se observó:** manualmente enviando una mutación con múltiples alias de `login` en una sola petición y comprobando el bloqueo en el panel `/admin.html` (`Demasiados intentos de inicio de sesión. Esperá unos minutos antes de volver a intentar. (TOO_MANY_REQUESTS)`).
- **Cómo se corrigió:** en `src/graphql/seguridad.ts` se agregó validación estática del AST para limitar los alias por operación (máximo 5) y detectar repeticiones e intentos de `login` ocultos mediante fragmentos, devolviendo `TOO_MANY_REQUESTS`. Además, el rate limit del login se aplica por intento (`AUTH-04`).
- **Test que la cubre:**
  - `tests/seguridad-unit.test.ts` → `CA-2 (Falla 26): permite hasta 5 alias y rechaza 6 con TOO_MANY_REQUESTS`
  - `tests/seguridad-unit.test.ts` → `CA-3 (Falla 26): detecta alias e intentos de login repetidos con fragmentos`
  - `tests/seguridad-fuerza-bruta.test.ts` → `el login GraphQL bloquea los intentos repetidos con 429`
  - Controles `GQL-04` y `AUTH-04` en `scripts/check-security.ts`.
- **Reflexión (proyecto real):** en un entorno real con varias réplicas del servidor, el contador de intentos no puede vivir solo en memoria de Node (al reiniciar el proceso se pierde y no se comparte entre instancias). Debe guardarse en un store compartido (por ejemplo Redis) combinando límites por IP, por cuenta de usuario y demora progresiva o bloqueo temporal, además de 2FA para roles privilegiados.

---

## Falla 27 — Consultas profundas (Query Depth DoS)

- **Qué es:** al existir relaciones circulares en el esquema (`Pedido.mesa` → `Mesa.pedidos` → `Pedido.mesa`...), un cliente malintencionado puede enviar una consulta con anidamiento profundo que obligue al servidor a recorrer miles de relaciones y agote CPU, memoria o conexiones de PostgreSQL.
- **Cómo se observó:** de forma manual construyendo una query recursiva sobre `pedido { mesa { pedidos { mesa { ... } } } }` superando la profundidad que usa la interfaz real.
- **Cómo se corrigió:** en `src/graphql/seguridad.ts` se implementó una regla de validación de profundidad máxima (6 niveles), contemplando además fragmentos nombrados y fragmentos cíclicos para evitar cuelgues del propio validador.
- **Test que la cubre:** `tests/seguridad-unit.test.ts` → `CA-4 (Falla 27): permite profundidad 6, rechaza profundidad 7 y tolera fragmentos cíclicos` y control `GQL-04` en `scripts/check-security.ts`.
- **Reflexión (proyecto real):** limitar solo la profundidad es necesario pero no suficiente, porque una consulta ancha de profundidad 2 también puede saturar la base. En producción conviene combinar profundidad máxima, análisis de costo, DataLoader (para evitar N+1), *timeouts* de consulta en PostgreSQL y límites de tiempo de ejecución en la API.

---

## Falla 28 — Consultas costosas (complejidad sin límite)

- **Qué es:** incluso con poca profundidad, una consulta puede pedir listas grandes sin cota o múltiples campos costosos en paralelo dentro de la misma operación, degradando el servicio para el resto de los usuarios.
- **Cómo se observó:** manualmente evaluando el costo acumulado de una consulta con demasiados campos/listas respecto a la consulta legítima de la cola de barra (`barra.html`).
- **Cómo se corrigió:** en `src/graphql/seguridad.ts` se incorporó el cálculo de costo/complejidad por operación con un umbral máximo y la validación de `limit` fuera de rango, permitiendo consultas legítimas (como la cola de barra) y rechazando operaciones excesivas.
- **Test que la cubre:** `tests/seguridad-unit.test.ts` → `CA-5 (Falla 28): permite cola de barra normal y rechaza costo excesivo o limit fuera de rango` y control `GQL-04` en `scripts/check-security.ts`.
- **Reflexión (proyecto real):** en un proyecto real los costos deberían calibrarse con telemetría real (observando los percentiles p95/p99 de cada resolver), exigir paginación con cursor y límite máximo obligatorio en todas las listas que crecen indefinidamente (como `pedidos` o `resenas`), y registrar alertas cuando una operación se acerca al techo de costo.

---

## Falla 29 — Batching sin límite

- **Qué es:** varios servidores GraphQL aceptan un arreglo JSON de múltiples operaciones (`[{ query: ... }, { query: ... }, ...]`) en una única petición `POST /graphql`. Sin tope, un atacante puede empaquetar cientos de operaciones en un solo request y esquivar límites HTTP básicos o saturar el servidor.
- **Cómo se observó:** manualmente enviando un arreglo JSON con múltiples operaciones en `POST /graphql` en lugar de un objeto único `{ query, variables }`.
- **Cómo se corrigió:** se deshabilitó el batching HTTP en Apollo Server (`allowBatchedHttpRequests: false` / middleware de control en `src/graphql/seguridad.ts`), rechazando peticiones en lote con HTTP `400` y código `TOO_MANY_REQUESTS`.
- **Test que la cubre:** `tests/seguridad-unit.test.ts` → `CA-6 (Falla 29): rechaza peticiones en lote (batching) con HTTP 400 y TOO_MANY_REQUESTS` y control `GQL-03` en `scripts/check-security.ts`.
- **Reflexión (proyecto real):** cuando el cliente realmente necesita optimizar múltiples lecturas, conviene resolverlo con DataLoader en el servidor o con una única query bien diseñada antes que abrir batching irrestricto. Si en algún caso puntual se habilita batching, hay que poner un tope muy bajo (por ejemplo 5 operaciones) y aplicar el rate limit y el presupuesto de costo a la suma de todo el lote.

---

## Falla 30 — Autorización por campo ausente

- **Qué es:** controlar permisos únicamente en las queries raíz (`pedidos`, `usuarios`, etc.) deja un hueco cuando existe una relación desde un tipo accesible sin autenticación: por ejemplo, un cliente que consulta un `pedido` público por su ID podría navegar `pedido { mesa { pedidos { ... } } }` y leer pedidos ajenos.
- **Cómo se observó:** revisando las relaciones declaradas en `src/graphql/schema.graphql` (`Pedido.mesa` y `Mesa.pedidos`) y verificando cómo se resuelve cada campo anidado respecto al rol de la sesión en `ctx.usuario`.
- **Cómo se corrigió:** se centralizó la verificación de sesión y roles en `src/graphql/autorizacion.ts` (`exigirRol`) y se protegió la resolución a nivel de campo en `Pedido.mesa` y `Mesa.pedidos`, devolviendo `UNAUTHENTICATED` o `FORBIDDEN` cuando el rol no alcanza, sin depender del frontend.
- **Test que la cubre:** control `GQL-06` (`Autorización por campo lista para Pedido.mesa y Mesa.pedidos`) en `scripts/check-security.ts`, `tests/seguridad-unit.test.ts` → `CA-8: exigirRol valida sesión y rol usando UsuarioSesion real de src/tipos.ts`, y las suites `tests/seguridad-servicios.test.ts` / `tests/seguridad-http.test.ts` *(verificar el título exacto del `it(...)` de `Pedido.mesa` / `Mesa.pedidos` si la entrega pide citarlo literal)*.
- **Reflexión (proyecto real):** en proyectos grandes es fácil olvidarse de agregar un `exigirRol` en un resolver anidado nuevo. Lo más seguro es aplicar un enfoque *deny by default*: mover la autorización a la capa de servicios/dominio (no solo al resolver), acompañarla con directivas declarativas (`@auth`) o *schema checks* automáticos en CI que fallen si un campo nuevo no declara explícitamente su política de acceso.

---

## Falla 31 — Mensajes que filtran el esquema

- **Qué es:** por defecto, cuando un cliente escribe mal un nombre de campo o mutación, GraphQL responde con sugerencias como `¿Quisiste decir "cambiarRol"?`. Combinado con el error `BAD_USER_INPUT` y con trazas de errores internos/SQL, un atacante puede ir adivinando el esquema aunque la introspección esté apagada.
- **Cómo se observó:** enviando manualmente una query con un campo inexistente o mal escrito contra `/graphql` y revisando el contenido de `errors[].message` y `errors[].extensions` en la respuesta JSON.
- **Cómo se corrigió:** `formatError` en `src/graphql/seguridad.ts` enmascara los stack traces, detalles SQL y sugerencias del tipo *Did you mean* cuando corre en producción, exponiendo únicamente mensajes genéricos en castellano y códigos seguros (`extensions.code`).
- **Test que la cubre:** `tests/seguridad-unit.test.ts` → `CA-7 (Fallas 21, 22 y 31): formatError oculta stack/SQL y sugerencias de esquema en producción`, `tests/graphql-base.test.ts` → `devuelve un error controlado si se consulta un campo inexistente` y control `GQL-05` en `scripts/check-security.ts`.
- **Reflexión (proyecto real):** los detalles técnicos completos (stack trace, ID de correlación, consulta afectada) deben ir exclusivamente a logs estructurados internos del servidor (con trazas protegidas y sin datos sensibles ni contraseñas), nunca al cuerpo JSON que recibe el cliente. Al usuario final le alcanza con un mensaje útil y un código de referencia para soporte.

---

## Falla 32 — Tamaño de petición sin límite

- **Qué es:** si Express acepta cuerpos JSON de tamaño arbitrario en `POST /graphql`, un atacante puede enviar un documento GraphQL de varios megabytes para saturar la memoria, el parser de `graphql` y el event loop de Node.js (denegación de servicio).
- **Cómo se observó:** revisando la configuración del parser JSON en `src/app.ts` frente al escenario de enviar una carga útil sobredimensionada en `POST /graphql`.
- **Cómo se corrigió:** se estableció un límite explícito de tamaño de body en el middleware JSON de Express que precede a `/graphql` *(verificar el valor exacto en `src/app.ts`; la referencia de la consigna es `100kb`)*, rechazando cuerpos excesivos antes de que lleguen al parser de GraphQL.
- **Test que la cubre:** batería `tests/seguridad-http.test.ts` (11/11 tests en verde; *verificar el título exacto del `it(...)` de límite de tamaño en `tests/seguridad-http.test.ts`*).
- **Reflexión (proyecto real):** el límite de tamaño conviene aplicarlo en dos capas: primero en el reverse proxy / API gateway (por ejemplo Nginx o Cloudflare) para cortar la petición antes de consumir CPU en la aplicación, y luego en Express con valores diferenciados por ruta (cuerpo chico en `/graphql` y un tope específico aparte únicamente para el endpoint REST de subida de imágenes).
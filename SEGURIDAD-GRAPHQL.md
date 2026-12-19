# Seguridad en GraphQL — Reflexiones (Fallas 25 a 32)

Registro de las fallas específicas de seguridad detectadas y corregidas al migrar la API de **Cafetería Origen** hacia GraphQL (`/graphql`).

> **Nota:** Completar los campos entre corchetes (`[...]`) con el nombre exacto del archivo/test y la evidencia observada en la rama final si algún identificador difiere en tu repositorio.

---

## Falla 25 — [Nombre de la falla 25, ej.: Introspección habilitada en producción]
- **Qué es:** [Explicación breve del riesgo: exposición del esquema completo a atacantes mediante `__schema` / `__type`.]
- **Cómo se observó:** [Evidencia manual en DevTools / Postman / Apollo Sandbox ejecutando una query de introspección.]
- **Cómo se corrigió:** [Cambio aplicado en el servidor GraphQL, ej.: deshabilitar `introspection` según `NODE_ENV`.]
- **Test que la cubre:** [Ej.: `tests/seguridad-graphql.test.ts` — caso correspondiente.]

## Falla 26 — [Nombre de la falla 26, ej.: Profundidad de consulta sin límite (Query Depth DoS)]
- **Qué es:** [Riesgo de denegación de servicio mediante consultas anidadas profundas.]
- **Cómo se observó:** [Query anidada que el servidor aceptó y procesó sin rechazar.]
- **Cómo se corrigió:** [Validación de profundidad máxima en Apollo Server.]
- **Test que la cubre:** [Archivo y nombre del test.]

## Falla 27 — [Nombre de la falla 27, ej.: Costo / complejidad sin límite o batching abusivo]
- **Qué es:** [Riesgo de saturar el servidor con demasiadas operaciones o campos costosos en un solo `POST /graphql`.]
- **Cómo se observó:** [Envío de múltiples operaciones o campos repetidos en una misma petición.]
- **Cómo se corrigió:** [Límite de complejidad / alias / operaciones por request.]
- **Test que la cubre:** [Archivo y nombre del test.]

## Falla 28 — [Nombre de la falla 28, ej.: Ausencia de autorización en resolvers]
- **Qué es:** [Un usuario no autenticado o sin rol suficiente podía ejecutar queries/mutations protegidas.]
- **Cómo se observó:** [Petición a `/graphql` sin cookie de sesión o con rol `cliente` recibiendo datos/acciones de barra o admin.]
- **Cómo se corrigió:** [Verificación de sesión y rol dentro de cada resolver o directiva/helper de autorización.]
- **Test que la cubre:** [Archivo y nombre del test.]

## Falla 29 — [Nombre de la falla 29, ej.: Falta de validación de inputs en GraphQL]
- **Qué es:** [Inputs malformados, cantidades negativas o strings sin límites enviados en variables de mutaciones.]
- **Cómo se observó:** [Mutación `crearPedido` o `crearResena` aceptando valores inválidos o devolviendo errores no controlados.]
- **Cómo se corrigió:** [Validación de esquema y reglas de negocio en los resolvers, devolviendo `BAD_USER_INPUT` sin limpiar el carrito en el cliente.]
- **Test que la cubre:** [Archivo y nombre del test.]

## Falla 30 — [Nombre de la falla 30, ej.: Exposición de stack traces / errores internos en `errors[]`]
- **Qué es:** [Filtración de trazas o detalles internos de PostgreSQL/Node en la respuesta JSON de GraphQL.]
- **Cómo se observó:** [Respuesta `400`/`500` de `/graphql` incluyendo `exception.stacktrace` o mensajes internos.]
- **Cómo se corrigió:** [Uso de `formatError` para enmascarar errores internos y exponer solo mensajes y códigos seguros (`BAD_USER_INPUT`, `UNAUTHENTICATED`, etc.).]
- **Test que la cubre:** [Archivo y nombre del test.]

## Falla 31 — [Nombre de la falla 31, ej.: CSRF en `POST /graphql`]
- **Qué es:** [Mutaciones ejecutadas desde otro origen aprovechando la cookie de sesión si no se valida token anti-CSRF / `Origin`.]
- **Cómo se observó:** [Envío de `POST /graphql` con cookie de sesión y sin cabecera `X-CSRF-Token`.]
- **Cómo se corrigió:** [Se conservó `GET /api/csrf-token` fuera de GraphQL y el cliente envía la cabecera anti-CSRF y `credentials: 'same-origin'`.]
- **Test que la cubre:** [Archivo y nombre del test.]

## Falla 32 — [Nombre de la falla 32, ej.: XSS / manejo inseguro de errores o datos renderizados desde GraphQL]
- **Qué es:** [Inyección de HTML/JS si el frontend inserta con `innerHTML` datos provenientes de `productos`, `resenas` o mensajes de error de `errors[]`.]
- **Cómo se observó:** [Reseña o error con payload HTML/JS.]
- **Cómo se corrigió:** [Renderizado exclusivo con `textContent` y `document.createElement` en `public/js/app.js`, tanto para catálogo/reseñas como para `pedido-feedback` y `resena-feedback`.]
- **Test que la cubre:** [Archivo y nombre del test.]

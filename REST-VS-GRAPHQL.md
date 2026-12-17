# Comparativa REST vs GraphQL — Cafetería Origen

## 1. Entorno y metodología de medición
- **Aplicación:** Cafetería Origen (`Practico-4-progIV` migrado a endpoint único `POST /graphql`).
- **Herramienta:** DevTools del navegador -> pestaña **Red (Network)** con **Preserve log** y **Disable cache** activados.
- **Métricas comparadas:**
  - **Requests:** cantidad de peticiones HTTP disparadas para completar el flujo.
  - **Payload:** volumen transferido (`Transferred` / tamaño de respuesta JSON) en el flujo.
  - **Manejo de errores y estado:** cómo se interpretan los fallos (`errors[].extensions.code` con HTTP `200` vs códigos HTTP REST) y cómo se conserva el estado de la interfaz (por ejemplo, el carrito ante un fallo en `crearPedido`).

## 2. Tabla de mediciones en DevTools (Antes vs. Después)

| Flujo | Requests (REST) | Payload (REST) | Requests (GraphQL) | Payload (GraphQL) | Observaciones |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Carga de catálogo (`productos`) | _(ej. 1)_ | _(ej. X KB)_ | 1 | _(ej. Y KB)_ | Se solicitan solo los campos requeridos por la vista |
| Cola de barra (`PENDIENTE` + `EN_PREPARACION`) | _(ej. 2+)_ | _(ej. X KB)_ | 2 | _(ej. Y KB)_ | Incluye datos de mesa e ítems en la consulta sin over-fetching |
| Panel admin (`yo` + `usuarios` + `reportePorOrigen`) | _(ej. 3)_ | _(ej. X KB)_ | _(ej. 1–3)_ | _(ej. Y KB)_ | Operaciones nombradas y variables parametrizadas vía `consultar()` |
| Creación de pedido con error (`crearPedido`) | _(ej. 1)_ | _(ej. X KB)_ | 1 | _(ej. Y KB)_ | HTTP `200` con `errors[].extensions.code`; el carrito se conserva intacto |

## 3. Análisis técnico y trade-offs

### Ventajas de GraphQL en este proyecto
- **Cliente único (`src/public/js/graphql.js`):** Centraliza `fetch('/graphql')`, `credentials: 'same-origin'`, envío de `{ query, variables }` y lanzamiento de `GraphQLError` cuando llega `errors` en la respuesta.
- **Selección exacta de campos:** Cada pantalla (`index.html`, `barra.html`, `admin.html`) pide únicamente los campos que renderiza con `textContent`, evitando traer propiedades sobrantes o hacer múltiples llamadas por relaciones.
- **Trazabilidad de errores de dominio/seguridad:** Permite reaccionar de forma uniforme a códigos como `BAD_USER_INPUT`, `UNAUTHENTICATED` y `FORBIDDEN` sin vaciar estados en curso (como el carrito del cliente).

### Trade-offs y cuidados necesarios
- **Códigos HTTP vs. `errors` en JSON:** A diferencia de REST, donde el código de estado HTTP suele reflejar directamente el resultado de la operación, en GraphQL hay que inspeccionar `errors[].extensions.code` incluso cuando el transporte responde HTTP `200`.
- **Nuevos vectores de abuso y rendimiento:** Exponer un grafo flexible exige controles específicos (profundidad máxima, límite de alias, complejidad/costo, tamaño de body, control de introspección/sugerencias y **DataLoader** para evitar consultas $N+1$).
- **Convivencia con endpoints específicos:** Se conservan fuera del grafo los elementos indicados por el trabajo (como el healthcheck, la subida de imágenes y la infraestructura de sesión/Docker).

## 4. Checklist para cerrar la medición antes del PR
- [ ] Completar los valores reales de `Requests (REST)`, `Payload (REST)` y `Payload (GraphQL)` capturados en DevTools.
- [ ] Verificar que todas las operaciones enviadas desde `src/public/js/*.js` estén nombradas y usen variables parametrizadas.
- [ ] Confirmar que `REST-VS-GRAPHQL.md` esté committeado en la rama `docs/rest-vs-graphql`.

# ☕ Cafetería Origen — proyecto didáctico de Ciberseguridad

> Sitio web + API (migrada a **GraphQL** con Apollo Server) de una cafetería de especialidad **deliberadamente vulnerable**,
> para el práctico de **Redes y Seguridad (Programación IV)**.
>
> La historia es la de **Valentina**, que abrió una cafetería de especialidad y
> necesita ordenar los pedidos que hoy anota en un cuaderno.

El proyecto **funciona**: la web anda, la API responde, los pedidos se calculan
y los tests pasan. Sobre esa base hay **fallas de seguridad reales** (OWASP Top 10
y fallas específicas de GraphQL) que los alumnos tienen que encontrar, observar,
explicar y corregir.

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2).

```bash
cd cafeteria-origen
docker compose up -d --build
```

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Vista de barra | http://localhost:8080/barra.html |
| Panel de administración | http://localhost:8080/admin.html |
| Endpoint GraphQL | http://localhost:8080/graphql |
| Token CSRF (REST auxiliar) | http://localhost:8080/api/csrf-token |
| Healthcheck | http://localhost:8080/api/salud |

> **Si el puerto 8080 está ocupado**: `export APP_PORT=8090` (Linux/macOS) o
> `$env:APP_PORT=8090` (PowerShell) antes de `docker compose up -d`.

Otros comandos:

```bash
docker compose ps              # estado de los contenedores
docker compose logs -f app     # logs de la aplicación
docker compose restart app     # reiniciar tras editar código
docker compose down            # bajar los contenedores
docker compose down -v         # bajar TODO y borrar la base (volumen)
```

### Editar código

El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
se edita con el IDE y el contenedor toma los cambios al reiniciar:

```bash
docker compose restart app
```

*(Si se modifican archivos estáticos copiados en la imagen sin bind mount, usar `docker compose up --build -d`.)*

### Correr los tests

Hay **dos baterías** (más el análisis estático), y conviene entender la diferencia:

| Comando | Qué mide | Al empezar | Al terminar |
|---|---|---|---|
| `npm test` | **Funcional**: el negocio (catálogo, pedidos, login, reportes) | ✔ en verde | ✔ en verde |
| `npm run test:seguridad` | **Seguridad**: comprueba que las fallas estén corregidas | ✘ en rojo | ✔ en verde |
| `npm run test:todo` | Las dos juntas | — | — |

```bash
docker compose exec app npm test               # tests funcionales
docker compose exec app npm run test:seguridad # batería de seguridad
docker compose exec app npm run test:todo      # todo junto
```

> **La batería funcional** describe el comportamiento del negocio. Debe quedar
> **en verde antes de las correcciones y en verde después** (los helpers ya
> buscan el token anti-CSRF si existe, así que el token no los rompe).
>
> **La batería de seguridad** (`tests/seguridad*.test.ts`) es la que comprueba que
> las vulnerabilidades estén **solucionadas**: al principio falla casi entera,
> porque el proyecto es vulnerable a propósito. Cada test que falla dice **qué
> corregir y en qué archivo**. Es la **rúbrica automática** del práctico.

### Correr la checklist de seguridad

```bash
docker compose exec app npm run check:security
```

Devuelve **1** mientras queden controles críticos sin cubrir. Es el **análisis
estático** que complementa a la batería: mira el código, no ejecuta ataques.
El objetivo es que termine en `✔` sin que se rompan los tests.

---

## 2. Usuarios de prueba

| Usuario | Contraseña | Rol | Qué sirve para |
|---|---|---|---|
| `admin` | `admin` | admin | Credencial **por defecto** (falla de configuración) |
| `valentina` | `origen2024` | admin | La dueña del negocio |
| `barista` | `cafe123` | barista | Usuario legítimo no administrador |
| `mozo` | `mozo123` | mozo | Personal de sala |
| `cliente` | `cliente` | cliente | Para probar la **escalada de privilegios** |

Las contraseñas están en **texto plano** en la base en la versión inicial (falla intencional).

---

## 3. Estructura

```text
cafeteria-origen/
├── docker-compose.yml          # app + base de datos, red propia (10.89.0.0/24)
├── Dockerfile
├── tsconfig.json               # configuración de TypeScript
├── docker/initdb/              # esquema SQL + usuario de mínimos privilegios
├── src/
│   ├── server.ts               # arranque
│   ├── app.ts                  # Express, middlewares, rutas y Apollo Server
│   ├── config.ts               # configuración  ← secretos hardcodeados (falla)
│   ├── db.ts                   # pool de PostgreSQL
│   ├── catalogo.ts             # catálogo y cálculo de precios
│   ├── inicializar.ts          # carga inicial de datos
│   ├── tipos.ts                # tipos compartidos (filas de la base, sesión)
│   ├── middleware/             # sesión, auth, errores
│   ├── services/               # lógica de negocio  ← inyecciones SQL
│   ├── routes/                 # endpoints REST (incluye /api/csrf-token)
│   └── public/                 # el sitio web (HTML + CSS + JS modular)
│       └── js/
│           ├── graphql.js      # cliente fetch POST /graphql
│           └── app.js          # catálogo, carrito, pedidos y reseñas
├── tests/                      # tests funcionales (npm test)
│   ├── productos.test.ts
│   ├── pedidos.test.ts
│   ├── auth.test.ts
│   ├── reportes.test.ts
│   ├── seguridad.test.ts            # batería de seguridad (npm run test:seguridad)
│   ├── seguridad-login.test.ts      # (aislada: usa el rate limiter)
│   └── seguridad-fuerza-bruta.test.ts
├── scripts/check-security.ts   # checklist de seguridad (npm run check:security)
├── REST-VS-GRAPHQL.md          # comparativa y mediciones DevTools
└── SEGURIDAD-GRAPHQL.md        # reflexiones sobre fallas 25 a 32
```

---

## 4. API GraphQL y esquema final

El frontend público consume `POST /graphql` mediante `consultar(query, variables, operationName)` en `src/public/js/graphql.js`, conservando `GET /api/csrf-token` fuera de GraphQL.

### Esquema principal utilizado por el cliente

```graphql
type Variedad {
  nombre: String!
}

type Producto {
  id: ID!
  nombre: String!
  precio: Float!
  tipo: String!
  tamanio: String
  variedad: Variedad
}

type Resena {
  id: ID!
  autor: String!
  texto: String!
}

type PedidoCreado {
  id: ID!
  total: Float!
  mesa: String!
}

input ItemPedidoInput {
  productoId: ID!
  cantidad: Int!
}

input CrearPedidoInput {
  mesa: String!
  cliente: String!
  items: [ItemPedidoInput!]!
}

input CrearResenaInput {
  autor: String!
  texto: String!
  calificacion: Int
}

type Query {
  productos: [Producto!]!
  resenas: [Resena!]!
}

type Mutation {
  crearPedido(input: CrearPedidoInput!): PedidoCreado!
  crearResena(input: CrearResenaInput!): Resena!
}
```

### Ejemplos de operaciones

**1. Obtener catálogo (`Query.productos`)**

```graphql
query Catalogo {
  productos {
    id
    nombre
    precio
    tipo
    tamanio
    variedad {
      nombre
    }
  }
}
```

**2. Obtener reseñas (`Query.resenas`)**

```graphql
query Resenas {
  resenas {
    id
    autor
    texto
  }
}
```

**3. Crear pedido (`Mutation.crearPedido`)**

```graphql
mutation CrearPedido($input: CrearPedidoInput!) {
  crearPedido(input: $input) {
    id
    total
    mesa
  }
}
```

Variables:

```json
{
  "input": {
    "mesa": "4",
    "cliente": "Ana",
    "items": [{ "productoId": "1", "cantidad": 2 }]
  }
}
```

**4. Publicar reseña (`Mutation.crearResena`)**

```graphql
mutation CrearResena($input: CrearResenaInput!) {
  crearResena(input: $input) {
    id
  }
}
```

Variables:

```json
{
  "input": {
    "autor": "Tiago",
    "texto": "Excelente espresso",
    "calificacion": 5
  }
}
```

### Endpoints REST heredados / auxiliares

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/csrf-token` | Token anti-CSRF para formularios y mutaciones |
| GET | `/api/productos?tipo=&variedad=&q=` | Catálogo con filtros (REST legacy) |
| GET | `/api/productos/variedades` | Orígenes disponibles |
| GET | `/api/productos/:id` | Un producto |
| POST | `/api/pedidos` | Crear pedido (devuelve el total) |
| GET | `/api/pedidos?mesa=` | Pedidos de todas las mesas |
| GET | `/api/pedidos/:id` | Pedido con sus items |
| PATCH | `/api/pedidos/:id/estado` | Cambiar estado |
| GET | `/api/reportes/facturacion` | Total facturado |
| GET | `/api/reportes/cantidad-vendida` | Unidades por tipo |
| GET | `/api/reportes/mas-vendido` | Producto más vendido |
| GET | `/api/reportes/ticket-promedio` | Ticket promedio |
| GET | `/api/reportes/ventas-por-variedad?variedad=` | Ventas por origen |
| GET | `/api/comentarios` · POST `/api/comentarios` | Reseñas (REST legacy) |
| POST | `/api/auth/login` · `/api/auth/logout` · GET `/api/auth/yo` | Sesión |
| — | `/api/admin/*` | Panel (usuarios, productos, conexión, subida de archivos) |
| GET | `/api/_diagnostico` | Diagnóstico del servidor |

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Las fallas que hay que encontrar

Están alineadas con las planillas de seguridad del apunte y con OWASP Top 10.
La tabla es un resumen; el **inventario detallado con archivo y línea** está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md).

| # | Falla | Dónde | Control del checklist |
|---|---|---|---|
| 1 | **Inyección SQL** en el login | `services/usuarios.service.ts` | SQLI-01/02 |
| 2 | **Inyección SQL** en los filtros del catálogo | `services/catalogo.service.ts` | SQLI-01/02 |
| 3 | **Inyección SQL** en el filtro por mesa | `services/pedidos.service.ts` | SQLI-01/02 |
| 4 | **Inyección SQL** en el reporte por origen | `services/reportes.service.ts` | SQLI-01/02 |
| 5 | **XSS reflejado** en el buscador y en los mensajes de error | `public/js/app.js`, `routes/` | XSS-01/02 |
| 6 | **XSS almacenado** en las reseñas | `public/js/app.js` | XSS-01/02 |
| 7 | **XSS de DOM** en el panel | `public/js/admin.js` | XSS-01 |
| 8 | **CSRF** en todos los formularios que cambian estado | `routes/` | CSRF-01/02 |
| 9 | **Validación débil**: cantidades negativas, sin límites | `services/pedidos.service.ts` | VAL-01/02/03 |
| 10 | **Subida de archivos sin restricciones** (ni extensión, ni MIME, ni tamaño) | `routes/admin.routes.ts` | VAL-04/05 |
| 11 | **Contraseñas en texto plano** | `services/usuarios.service.ts`, `inicializar.ts` | AUTH-01/02/03 |
| 12 | **Sin protección contra fuerza bruta** | `routes/auth.routes.ts` | AUTH-04 |
| 13 | **Cookie de sesión sin HttpOnly/Secure/SameSite** | `middleware/sesion.ts` | AUTH-05/06 |
| 14 | **ID de sesión predecible** (contador) | `middleware/sesion.ts` | AUTH-07/08 |
| 15 | **Sesiones que nunca expiran** | `middleware/sesion.ts` | AUTH-09/10 |
| 16 | **Logout que no invalida la sesión en el servidor** | `routes/auth.routes.ts` | AUTH-11 |
| 17 | **Enumeración de usuarios** en el login | `routes/auth.routes.ts` | AUTH-12 |
| 18 | **Autorización ausente**: cualquier usuario entra al panel | `routes/admin.routes.ts` | AUTH-14 |
| 19 | **Escalada de privilegios**: cualquiera se cambia el rol a admin | `routes/admin.routes.ts` | AUTH-15 |
| 20 | **Inyección de comandos** en "probar conexión" | `routes/admin.routes.ts` | CMD-01/02/03 |
| 21 | **Exposición de secretos** por `/api/_diagnostico` | `routes/debug.routes.ts` | CFG-03/04 |
| 22 | **Stack traces al cliente** | `middleware/errores.ts` | VAL-06 |
| 23 | **Sin cabeceras de seguridad** (helmet, CSP) | `app.ts` | XSS-03 / CFG-01 |
| 24 | **Base de datos sin contraseña y con el superusuario** | `docker-compose.yml` | SQLI-03/05 |

Los detalles de cada falla, cómo observarlas **sin automatizar** y cómo
corregirlas están en:

- **[`VULNERABILIDADES.md`](VULNERABILIDADES.md)** — **catálogo completo** con la
  ubicación exacta (archivo y línea) de las fallas base, por qué ocurre cada una,
  cómo se observa a mano y qué control del checklist cubre.
- **[`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md)** — reflexiones, observación,
  corrección y tests de las fallas nuevas de GraphQL (25 a 32).
- **[`REST-VS-GRAPHQL.md`](REST-VS-GRAPHQL.md)** — comparativa y mediciones en DevTools.
- **[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md)** — para los alumnos.

Cada falla de la tabla tiene además **un test que la detecta** en
`npm run test:seguridad`. El mapeo falla → test está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) (columna *Test que la detecta*).

---

## 6. Reglas de la práctica


- Todo se hace **contra la instalación local** (`localhost`). Nunca contra sistemas ajenos.
- **No se escriben scripts que automatiquen ataques** (ni de fuerza bruta, ni de CSRF).
  La observación es manual, desde la interfaz.
- Cada práctica va acompañada de una **reflexión**: ¿qué habría que cambiar en un
  proyecto real para que esto no pasara?


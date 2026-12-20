# ☕ Cafetería Origen — API GraphQL y Seguridad (Programación IV)

> Sitio web y API migrada de REST a **GraphQL (Apollo Server 4 + TypeScript)** sobre PostgreSQL 16 y Docker, conservando las 24 correcciones de seguridad del TP4 y sumando las protecciones propias de GraphQL (fallas 25 a 32).

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2) y Node.js `>= 20`.

```powershell
docker compose up -d --build
docker compose ps
```

| Servicio / Vista | URL |
|---|---|
| Sitio público (catálogo, pedido y reseñas) | http://127.0.0.1:8080 |
| Cola de barra (`BARISTA` / `ADMIN`) | http://127.0.0.1:8080/barra.html |
| Panel de administración | http://127.0.0.1:8080/admin.html |
| Endpoint GraphQL | http://127.0.0.1:8080/graphql |
| Healthcheck | http://127.0.0.1:8080/api/salud |

> Usá siempre el mismo host (`127.0.0.1:8080` o `localhost:8080`) en todas las pestañas para conservar la cookie de sesión. Si el puerto `8080` está ocupado, definí `APP_PORT=8090` antes de levantar Compose.

Comandos útiles de Docker:

```powershell
docker compose ps                        # estado de origen_db y origen_app
docker compose logs -f app               # logs del servidor
docker compose restart app               # reinicia tras editar código en ./src
docker compose down                      # detiene los contenedores
docker compose down -v --remove-orphans  # baja todo y recrea la base desde cero
```

Para habilitar las mutaciones de test (`resetear` y `sembrar`) solo en pruebas locales:

```powershell
$env:NODE_ENV="test"; docker compose up -d --no-deps --force-recreate app
# Al terminar:
Remove-Item Env:NODE_ENV; docker compose up -d --no-deps --force-recreate app
```

> El código en `./src`, `./tests` y `./scripts` está montado como volumen en el contenedor `origen_app`, así que los cambios se aplican con `docker compose restart app`.

---

## 2. Cómo correr cada nivel de tests

| Nivel / Chequeo | Comando | Cobertura actual |
|---|---|---|
| Chequeo de tipos (TS estricto) | `npm run typecheck` | `tsc --noEmit` sin errores |
| Unitarios de seguridad GraphQL | `npm run test:unit` | `tests/seguridad-unit.test.ts` (12 tests, CA-1 a CA-12) |
| Integración base GraphQL + DataLoader | `npm run test:graphql` | `tests/graphql-base.test.ts` (4 tests) |
| Frontend (Vitest + jsdom) | `npm run test:frontend` | `tests/frontend/` (4 archivos, 11 tests) |
| Funcionales migrados del TP4 | `npm run test:tp4-migrados` | `productos`, `pedidos`, `auth`, `reportes` (4 archivos, 18 tests) |
| Batería de seguridad | `npm run test:seguridad` | `seguridad`, `seguridad-login`, `seguridad-fuerza-bruta` (3 archivos, 12 tests) |
| Suite completa de Vitest | `npx vitest run` | Todas las suites juntas (15 archivos, **75 tests** en verde, incluye `seguridad-http` y `seguridad-servicios`) |
| Checklist estático de seguridad | `npm run check:security` | `scripts/check-security.ts` (**44/44** controles críticos) |
| Combo estándar | `npm run test:todo` | Ejecuta `npm test && npm run test:seguridad && npm run check:security` |
| End-to-End (Playwright) | `npm run test:e2e` | `tests/e2e/pedidos-barista.spec.ts` (**2 tests**) |
| Regenerar tipos desde SDL | `npm run codegen` | `graphql-codegen --config codegen.ts` → `src/graphql/generated/types.ts` |

### Correr los E2E contra Docker

```powershell
$env:E2E_BASE_URL = 'http://127.0.0.1:8080'
$env:E2E_REUSE_SERVER = 'true'
$env:E2E_SKIP_DB_RESET = 'true'
$env:E2E_CLIENTE_CONTRASENA = '<password_cliente>'
$env:E2E_BARISTA_CONTRASENA = '<password_barista>'
npm run test:e2e
```

---

## 3. Usuarios y roles

Las contraseñas se almacenan hasheadas con **bcrypt** (sin credenciales triviales de fábrica, `AUTH-01`/`AUTH-02`/`AUTH-13`).

| Usuario | Rol | Acceso principal |
|---|---|---|
| `admin` / `valentina` | `ADMIN` | Panel completo, `usuarios`, `cambiarRol`, `reportePorOrigen`, `probarConexion`, cola de barra |
| `barista` | `BARISTA` | Cola de barra (`/barra.html`), `pedidos`, `cambiarEstadoPedido` |
| `mozo` | `MOZO` | Gestión de pedidos (`pedidos`) |
| `cliente` | `CLIENTE` | Catálogo, creación de pedidos y reseñas |

> Las contraseñas de los usuarios de prueba de E2E se configuran mediante variables de entorno (`E2E_CLIENTE_CONTRASENA`, `E2E_BARISTA_CONTRASENA`).

---

## 4. Estructura del proyecto

```text
Practico-4-progIV/
├── docker-compose.yml              # origen_db (PostgreSQL 16) + origen_app (Node/TS)
├── Dockerfile
├── codegen.ts                      # GraphQL Code Generator
├── playwright.config.ts
├── tsconfig.json
├── vitest.config.ts
├── docker/initdb/                  # 01-esquema.sql + 02-usuario-aplicacion.sql
├── src/
│   ├── server.ts · app.ts · config.ts · db.ts · catalogo.ts · imagenes.ts
│   ├── inicializar.ts · tipos.ts · validacion.ts
│   ├── middleware/                 # auth.ts, errores.ts, sesion.ts
│   ├── services/                   # catálogo, comentarios, pedidos, reportes, usuarios
│   ├── graphql/
│   │   ├── schema.graphql          # única fuente de verdad (SDL)
│   │   ├── autorizacion.ts         # exigirRol y helpers de permisos
│   │   ├── contexto.ts             # usuario de sesión + DataLoaders
│   │   ├── loaders.ts              # DataLoaders (sin N+1)
│   │   ├── seguridad.ts            # profundidad, alias, complejidad, batching, formatError
│   │   ├── generated/types.ts      # tipos generados por Codegen
│   │   └── resolvers/              # resolvers modulares por tipo
│   └── public/
│       ├── index.html · barra.html · admin.html
│       ├── css/styles.css
│       └── js/
│           ├── graphql.js          # único módulo que ejecuta fetch('/graphql')
│           ├── app.js              # catálogo, carrito, pedidos y reseñas
│           ├── barra.js            # cola de pedidos (actualiza cada 10s)
│           ├── admin.js            # panel de administración
│           └── catalogo-cliente.js · admin-cliente.js
├── tests/
│   ├── auth.test.ts · graphql-base.test.ts · pedidos.test.ts · productos.test.ts · reportes.test.ts
│   ├── seguridad*.test.ts          # baterías HTTP, servicios, unitarios, login y fuerza bruta
│   ├── frontend/                   # admin-cliente, barra, catalogo-carrito, graphql
│   └── e2e/                        # pedidos-barista.spec.ts + helpers/db-reset.ts
├── scripts/check-security.ts       # checklist automático (44/44)
├── README.md
├── REST-VS-GRAPHQL.md
├── SEGURIDAD-GRAPHQL.md
├── VULNERABILIDADES.md
└── GUIA-PRACTICA.md
```

---

## 5. Esquema final (`src/graphql/schema.graphql`)

```graphql
enum TipoProducto {
  EXPRESO
  FILTRADO
  PASTELERIA
}

enum EstadoPedido {
  PENDIENTE
  EN_PREPARACION
  LISTO
  ENTREGADO
  CANCELADO
}

enum Rol {
  ADMIN
  BARISTA
  MOZO
  CLIENTE
}

type Variedad {
  nombre: String!
  descripcion: String!
}

type Producto {
  id: ID!
  tipo: TipoProducto!
  nombre: String!
  tamanio: String
  gramosCafe: Int
  variedad: Variedad
  precio: Int!
}

type ItemPedido {
  producto: Producto!
  cantidad: Int!
  subtotal: Int!
}

type Mesa {
  id: ID!
  numero: Int!
  pedidos(estado: EstadoPedido): [Pedido!]!
}

type Pedido {
  id: ID!
  mesa: Mesa
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String!
}

type Resena {
  id: ID!
  autor: String!
  texto: String!
  puntaje: Int!
  creadaEn: String!
}

type Usuario {
  id: ID!
  usuario: String!
  rol: Rol!
}

type ReporteOrigen {
  origen: String!
  unidades: Int!
  facturado: Int!
}

input FiltroProductos {
  tipo: TipoProducto
  origen: String
  texto: String
  precioMax: Int
}

input ItemPedidoInput {
  productoId: ID!
  cantidad: Int!
}

input NuevoPedidoInput {
  mesaId: Int
  items: [ItemPedidoInput!]!
}

type Query {
  productos(filtro: FiltroProductos): [Producto!]!
  producto(id: ID!): Producto
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido): [Pedido!]!
  resenas: [Resena!]!
  reportePorOrigen(desde: String, hasta: String): [ReporteOrigen!]!
  usuarios: [Usuario!]!
  yo: Usuario
}

type Mutation {
  login(usuario: String!, contrasena: String!): Usuario!
  logout: Boolean!
  crearPedido(input: NuevoPedidoInput!): Pedido!
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido!
  crearResena(texto: String!, puntaje: Int!): Resena!
  cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!
  probarConexion(host: String!): Boolean!
  resetear: Boolean!
  sembrar: Boolean!
}
```

### Códigos de error (`errors[].extensions.code`)

| Código | Cuándo se usa | Equivalente REST |
|---|---|---|
| `BAD_USER_INPUT` | Entrada inválida (cantidad fuera de rango, mesa inexistente, transición no permitida) | `400` |
| `NOT_FOUND` | Recurso no encontrado por ID | `404` |
| `UNAUTHENTICATED` | Falta sesión activa | `401` |
| `FORBIDDEN` | Sesión válida sin el rol requerido | `403` |
| `TOO_MANY_REQUESTS` | Límite de intentos, alias, profundidad, costo o batching excedido | `429` |
| `INTERNAL_SERVER_ERROR` | Error no previsto (mensaje genérico, sin stack trace ni SQL) | `500` |

### Arquitectura GraphQL y resolvers

El servidor monta Apollo Server 4 sobre Express en `POST /graphql`, usando `src/graphql/schema.graphql` como única fuente de verdad y `npm run codegen` para generar los tipos en `src/graphql/generated/types.ts`.

* **Resolvers delgados (`src/graphql/resolvers/`):** cada archivo agrupa los resolvers de su dominio/tipo. Su responsabilidad es validar entradas (por ejemplo con Zod en mutaciones), verificar autenticación/autorización y delegar la lógica de negocio y el acceso a datos en `src/services/`.
* **Resolvers de campo y relaciones:** campos relacionales como `Pedido.mesa`, `Mesa.pedidos` e `ItemPedido.producto` tienen su propio resolver para resolver datos anidados solo cuando se piden, aplicando controles de rol también a nivel de campo (evitando fugas por relaciones).
* **Contexto y DataLoader (`contexto.ts` y `loaders.ts`):** en cada request se construye el contexto con el usuario de la sesión y las instancias de DataLoader por petición, agrupando lecturas por lote para evitar consultas N+1.
* **Seguridad en el pipeline (`seguridad.ts`):** concentra las validaciones y el formateo de errores (profundidad, alias, costo/complejidad, rechazo de batching y enmascaramiento en `formatError` sin filtrar stack traces, SQL ni sugerencias de esquema).

---

## 6. Ejemplos de todas las operaciones

Todas se envían por **`POST /graphql`** con `Content-Type: application/json`.

### Queries

**1. `productos(filtro)`** *(pública)*
```graphql
query Catalogo($filtro: FiltroProductos) {
  productos(filtro: $filtro) {
    id
    tipo
    nombre
    tamanio
    gramosCafe
    precio
    variedad { nombre descripcion }
  }
}
```
```json
{ "filtro": { "tipo": "EXPRESO", "origen": "Colombia", "texto": "Mediano", "precioMax": 10000 } }
```

**2. `producto(id)`** *(pública)*
```graphql
query Producto($id: ID!) {
  producto(id: $id) {
    id
    nombre
    tipo
    precio
    variedad { nombre descripcion }
  }
}
```
```json
{ "id": "5" }
```

**3. `pedido(id)`** *(pública conociendo el ID)*
```graphql
query Pedido($id: ID!) {
  pedido(id: $id) {
    id
    estado
    total
    creadoEn
    mesa { numero }
    items { cantidad subtotal producto { id nombre } }
  }
}
```
```json
{ "id": "31" }
```

**4. `pedidos(mesaId, estado)`** *(requiere `BARISTA`, `MOZO` o `ADMIN`)*
```graphql
query Pedidos($mesaId: Int, $estado: EstadoPedido) {
  pedidos(mesaId: $mesaId, estado: $estado) {
    id
    estado
    total
    creadoEn
    mesa { numero }
    items { cantidad subtotal producto { id nombre tipo } }
  }
}
```
```json
{ "estado": "PENDIENTE" }
```

**5. `resenas`** *(pública)*
```graphql
query Resenas {
  resenas {
    id
    autor
    texto
    puntaje
    creadaEn
  }
}
```

**6. `reportePorOrigen(desde, hasta)`** *(requiere `ADMIN`)*
```graphql
query ReportePorOrigen($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) {
    origen
    unidades
    facturado
  }
}
```
```json
{ "desde": "2026-12-01", "hasta": "2026-12-31" }
```

**7. `usuarios`** *(requiere `ADMIN`)*
```graphql
query Usuarios {
  usuarios {
    id
    usuario
    rol
  }
}
```

**8. `yo`** *(pública; devuelve `null` si no hay sesión)*
```graphql
query Yo {
  yo {
    id
    usuario
    rol
  }
}
```

### Mutations

**1. `login(usuario, contrasena)`**
```graphql
mutation Login($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) {
    id
    usuario
    rol
  }
}
```
```json
{ "usuario": "barista", "contrasena": "<password>" }
```

**2. `logout`**
```graphql
mutation Logout {
  logout
}
```

**3. `crearPedido(input)`**
```graphql
mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id
    estado
    total
    mesa { numero }
  }
}
```
```json
{
  "input": {
    "mesaId": 4,
    "items": [
      { "productoId": "5", "cantidad": 2 },
      { "productoId": "19", "cantidad": 1 }
    ]
  }
}
```
Respuesta esperada: `total: 17220` (`2 × 7360 + 2500`), `estado: "PENDIENTE"`.

**4. `cambiarEstadoPedido(id, estado)`** *(requiere `BARISTA` o `ADMIN`)*
```graphql
mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) {
    id
    estado
  }
}
```
```json
{ "id": "31", "estado": "EN_PREPARACION" }
```

**5. `crearResena(texto, puntaje)`** *(requiere sesión)*
```graphql
mutation CrearResena($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) {
    id
    autor
    texto
    puntaje
    creadaEn
  }
}
```
```json
{ "texto": "Excelente espresso", "puntaje": 5 }
```

**6. `cambiarRol(usuarioId, rol)`** *(requiere `ADMIN`; no permite cambiarse el propio rol)*
```graphql
mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
  cambiarRol(usuarioId: $usuarioId, rol: $rol) {
    id
    usuario
    rol
  }
}
```
```json
{ "usuarioId": "5", "rol": "MOZO" }
```

**7. `probarConexion(host)`** *(requiere `ADMIN`; lista blanca de hosts sin shell)*
```graphql
mutation ProbarConexion($host: String!) {
  probarConexion(host: $host)
}
```
```json
{ "host": "proveedor.origen.com" }
```

**8. `resetear`** *(solo con `NODE_ENV=test`)*
```graphql
mutation Resetear {
  resetear
}
```

**9. `sembrar`** *(solo con `NODE_ENV=test`)*
```graphql
mutation Sembrar {
  sembrar
}
```

---

## 7. Reglas de negocio

- `total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
- `calcularPrecio = gramos × precioPorGramo + precioBase`
  - **Precio por gramo:** Brasil `140` · Colombia `180` · Etiopía `240`
  - **Precio base:** espresso `2500` · filtrado `3200` · muffin `2500` · torta `4200`
- **Catálogo:** 20 productos (9 espressos + 9 filtrados + 2 de pastelería).
- **Transiciones válidas de pedido:** `PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO`; `CANCELADO` únicamente desde `PENDIENTE`.
- **Operaciones legadas no expuestas en GraphQL:** alta/edición/borrado de productos, subida de archivos, cambio de contraseña y `/api/_diagnostico` (`GQL-07`).

---

## 8. Documentación complementaria

- [`VULNERABILIDADES.md`](VULNERABILIDADES.md): catálogo completo de las 24 fallas base (TP4).
- [`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md): reflexiones, observación, corrección y tests de las fallas nuevas (25 a 32).
- [`REST-VS-GRAPHQL.md`](REST-VS-GRAPHQL.md): comparativa de caché HTTP, códigos de estado, subida de archivos y mediciones DevTools.
- [`GUIA-PRACTICA.md`](GUIA-PRACTICA.md): guía para la práctica.

## 9. Reglas de la práctica

- Todas las pruebas se ejecutan únicamente contra el entorno local (`127.0.0.1` / `localhost`).
- No se escriben scripts para automatizar ataques.
- Cada vulnerabilidad incluye su reflexión sobre qué cambiar en un proyecto real.

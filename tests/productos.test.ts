import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { crearApp } from '../src/app';

interface MockProducto {
  id: number;
  tipo: 'espresso' | 'filtrado' | 'pasteleria';
  nombre: string;
  tamano: string | null;
  gramos: number | null;
  variedad: string | null;
  precio_base: number;
  precio_por_gramo: number;
  descripcion: string;
  activo: boolean;
  precio: number;
}

const CATALOGO_MOCK: MockProducto[] = [
  // Espressos (9)
  { id: 1, tipo: 'espresso', nombre: 'Espresso Pocillo Brasil', tamano: 'Pocillo', gramos: 18, variedad: 'Brasil', precio_base: 2500, precio_por_gramo: 140, descripcion: '', activo: true, precio: 5020 },
  { id: 2, tipo: 'espresso', nombre: 'Espresso Jarrito Brasil', tamano: 'Jarrito', gramos: 24, variedad: 'Brasil', precio_base: 2500, precio_por_gramo: 140, descripcion: '', activo: true, precio: 5860 },
  { id: 3, tipo: 'espresso', nombre: 'Espresso Taza grande Brasil', tamano: 'Taza grande', gramos: 36, variedad: 'Brasil', precio_base: 2500, precio_por_gramo: 140, descripcion: '', activo: true, precio: 7540 },
  { id: 4, tipo: 'espresso', nombre: 'Espresso Pocillo Colombia', tamano: 'Pocillo', gramos: 18, variedad: 'Colombia', precio_base: 2500, precio_por_gramo: 180, descripcion: '', activo: true, precio: 5740 },
  { id: 5, tipo: 'espresso', nombre: 'Espresso Jarrito Colombia', tamano: 'Jarrito', gramos: 24, variedad: 'Colombia', precio_base: 2500, precio_por_gramo: 180, descripcion: '', activo: true, precio: 6820 },
  { id: 6, tipo: 'espresso', nombre: 'Espresso Taza grande Colombia', tamano: 'Taza grande', gramos: 36, variedad: 'Colombia', precio_base: 2500, precio_por_gramo: 180, descripcion: '', activo: true, precio: 8980 },
  { id: 7, tipo: 'espresso', nombre: 'Espresso Pocillo Etiopía', tamano: 'Pocillo', gramos: 18, variedad: 'Etiopía', precio_base: 2500, precio_por_gramo: 240, descripcion: '', activo: true, precio: 6820 },
  { id: 8, tipo: 'espresso', nombre: 'Espresso Jarrito Etiopía', tamano: 'Jarrito', gramos: 24, variedad: 'Etiopía', precio_base: 2500, precio_por_gramo: 240, descripcion: '', activo: true, precio: 8260 },
  { id: 9, tipo: 'espresso', nombre: 'Espresso Taza grande Etiopía', tamano: 'Taza grande', gramos: 36, variedad: 'Etiopía', precio_base: 2500, precio_por_gramo: 240, descripcion: '', activo: true, precio: 11140 },
  // Filtrados (9)
  { id: 10, tipo: 'filtrado', nombre: 'Filtrado Pocillo Brasil', tamano: 'Pocillo', gramos: 11, variedad: 'Brasil', precio_base: 2500, precio_por_gramo: 140, descripcion: '', activo: true, precio: 4040 },
  { id: 11, tipo: 'filtrado', nombre: 'Filtrado Jarrito Brasil', tamano: 'Jarrito', gramos: 18, variedad: 'Brasil', precio_base: 2500, precio_por_gramo: 140, descripcion: '', activo: true, precio: 5020 },
  { id: 12, tipo: 'filtrado', nombre: 'Filtrado Taza grande Brasil', tamano: 'Taza grande', gramos: 30, variedad: 'Brasil', precio_base: 2500, precio_por_gramo: 140, descripcion: '', activo: true, precio: 6700 },
  { id: 13, tipo: 'filtrado', nombre: 'Filtrado Pocillo Colombia', tamano: 'Pocillo', gramos: 11, variedad: 'Colombia', precio_base: 2500, precio_por_gramo: 180, descripcion: '', activo: true, precio: 4480 },
  { id: 14, tipo: 'filtrado', nombre: 'Filtrado Jarrito Colombia', tamano: 'Jarrito', gramos: 18, variedad: 'Colombia', precio_base: 2500, precio_por_gramo: 180, descripcion: '', activo: true, precio: 5740 },
  { id: 15, tipo: 'filtrado', nombre: 'Filtrado Taza grande Colombia', tamano: 'Taza grande', gramos: 30, variedad: 'Colombia', precio_base: 2500, precio_por_gramo: 180, descripcion: '', activo: true, precio: 7900 },
  { id: 16, tipo: 'filtrado', nombre: 'Filtrado Pocillo Etiopía', tamano: 'Pocillo', gramos: 11, variedad: 'Etiopía', precio_base: 2500, precio_por_gramo: 240, descripcion: '', activo: true, precio: 5140 },
  { id: 17, tipo: 'filtrado', nombre: 'Filtrado Jarrito Etiopía', tamano: 'Jarrito', gramos: 18, variedad: 'Etiopía', precio_base: 2500, precio_por_gramo: 240, descripcion: '', activo: true, precio: 6820 },
  { id: 18, tipo: 'filtrado', nombre: 'Filtrado Taza grande Etiopía', tamano: 'Taza grande', gramos: 30, variedad: 'Etiopía', precio_base: 2500, precio_por_gramo: 240, descripcion: '', activo: true, precio: 9200 },
  // Pastelería (2)
  { id: 19, tipo: 'pasteleria', nombre: 'Muffin de chocolate', tamano: null, gramos: null, variedad: null, precio_base: 2500, precio_por_gramo: 0, descripcion: '', activo: true, precio: 2500 },
  { id: 20, tipo: 'pasteleria', nombre: 'Porción de torta selva negra', tamano: null, gramos: null, variedad: null, precio_base: 4200, precio_por_gramo: 0, descripcion: '', activo: true, precio: 4200 },
];

const { listarMock, obtenerMock } = vi.hoisted(() => ({
  listarMock: vi.fn(),
  obtenerMock: vi.fn(),
}));

vi.mock('../src/services/catalogo.service', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    catalogoService: {
      listar: listarMock,
      obtener: obtenerMock,
    },
    listar: listarMock,
    obtener: obtenerMock,
  };
});

const PRODUCTOS_QUERY = `
  query Productos($filtro: FiltroProductos) {
    productos(filtro: $filtro) {
      id
      tipo
      nombre
      precio
      variedad {
        nombre
        descripcion
      }
    }
  }
`;

const PRODUCTO_QUERY = `
  query Producto($id: ID!) {
    producto(id: $id) {
      id
      tipo
      nombre
      precio
    }
  }
`;

interface ProductoGql {
  id: string;
  tipo: 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';
  nombre: string;
  precio: number;
  variedad: { nombre: string; descripcion: string } | null;
}

describe('Catálogo de productos (GraphQL)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarMock.mockImplementation(
      async (filtro?: { tipo?: string; variedad?: string; q?: string }) => {
        let resultado = CATALOGO_MOCK.map((p) => ({ ...p }));
        if (filtro?.tipo) {
          resultado = resultado.filter((p) => p.tipo === filtro.tipo);
        }
        if (filtro?.variedad) {
          resultado = resultado.filter((p) => p.variedad === filtro.variedad);
        }
        if (filtro?.q) {
          const texto = filtro.q.toLowerCase();
          resultado = resultado.filter(
            (p) =>
              p.nombre.toLowerCase().includes(texto) ||
              p.descripcion.toLowerCase().includes(texto),
          );
        }
        return resultado;
      },
    );
    obtenerMock.mockImplementation(async (id: number | string) => {
      const encontrado = CATALOGO_MOCK.find((p) => p.id === Number(id));
      return encontrado ?? null;
    });
  });

  it('query productos devuelve el catálogo completo', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: PRODUCTOS_QUERY });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    const productos: ProductoGql[] = res.body.data?.productos ?? [];
    expect(Array.isArray(productos)).toBe(true);
    expect(productos.length).toBe(20);
  });

  it('el catálogo incluye café de los tres orígenes y pastelería', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: PRODUCTOS_QUERY });

    const productos: ProductoGql[] = res.body.data?.productos ?? [];
    const nombres = productos.map((p) => p.nombre);

    expect(nombres).toContain('Espresso Pocillo Colombia');
    expect(nombres).toContain('Filtrado Taza grande Etiopía');
    expect(nombres).toContain('Muffin de chocolate');
    expect(nombres).toContain('Porción de torta selva negra');
  });

  it('filtro tipo EXPRESO devuelve los 9 espressos', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: PRODUCTOS_QUERY,
        variables: { filtro: { tipo: 'EXPRESO' } },
      });

    expect(res.status).toBe(200);
    const productos: ProductoGql[] = res.body.data?.productos ?? [];
    expect(productos.length).toBe(9);
    expect(productos.every((p) => p.tipo === 'EXPRESO')).toBe(true);
  });

  it('filtro tipo PASTELERIA devuelve 2 productos', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: PRODUCTOS_QUERY,
        variables: { filtro: { tipo: 'PASTELERIA' } },
      });

    expect(res.status).toBe(200);
    const productos: ProductoGql[] = res.body.data?.productos ?? [];
    expect(productos.length).toBe(2);
  });

  it('filtro origen Colombia devuelve 6 productos', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: PRODUCTOS_QUERY,
        variables: { filtro: { origen: 'Colombia' } },
      });

    expect(res.status).toBe(200);
    const productos: ProductoGql[] = res.body.data?.productos ?? [];
    expect(productos.length).toBe(6);
    expect(productos.every((p) => p.variedad?.nombre === 'Colombia')).toBe(true);
  });

  it('los precios del catálogo respetan el cálculo esperado', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: PRODUCTOS_QUERY });

    const productos: ProductoGql[] = res.body.data?.productos ?? [];
    const porNombre: Record<string, number> = {};
    for (const p of productos) {
      porNombre[p.nombre] = Number(p.precio);
    }

    expect(porNombre['Espresso Pocillo Brasil']).toBe(5020);
    expect(porNombre['Espresso Taza grande Etiopía']).toBe(11140);
    expect(porNombre['Filtrado Pocillo Brasil']).toBe(4040);
    expect(porNombre['Filtrado Taza grande Etiopía']).toBe(9200);
    expect(porNombre['Muffin de chocolate']).toBe(2500);
    expect(porNombre['Porción de torta selva negra']).toBe(4200);
  });

  it('query producto por id inexistente devuelve null', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: PRODUCTO_QUERY,
        variables: { id: '99999' },
      });

    expect(res.status).toBe(200);
    expect(res.body.data?.producto).toBeNull();
  });
});
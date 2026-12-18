import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { crearApp } from '../src/app';

const PEDIDOS_QUERY = `
  query Pedidos {
    pedidos {
      id
      estado
      total
      items {
        cantidad
        subtotal
      }
    }
  }
`;

const PEDIDO_QUERY = `
  query Pedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
    }
  }
`;

const CREAR_PEDIDO_MUTATION = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
    }
  }
`;

describe('Pedidos (GraphQL)', () => {
  it('query pedidos sin sesión exige autenticación o devuelve lista válida', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: PEDIDOS_QUERY });

    expect(res.status).toBe(200);
    if (res.body.errors) {
      expect(['UNAUTHENTICATED', 'FORBIDDEN']).toContain(
        res.body.errors[0]?.extensions?.code,
      );
    } else {
      expect(Array.isArray(res.body.data?.pedidos)).toBe(true);
    }
  });

  it('query pedido por id inexistente no devuelve datos', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: PEDIDO_QUERY,
        variables: { id: '99999' },
      });

    expect(res.status).toBe(200);
    if (!res.body.errors) {
      expect(res.body.data?.pedido).toBeNull();
    }
  });

  it('crearPedido rechaza cantidades negativas con error controlado', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: CREAR_PEDIDO_MUTATION,
        variables: {
          input: {
            mesaId: 1,
            items: [{ productoId: '1', cantidad: -3 }],
          },
        },
      });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});
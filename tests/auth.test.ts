import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { crearApp } from '../src/app';

const LOGIN_MUTATION = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) {
      id
      usuario
      rol
    }
  }
`;

const YO_QUERY = `
  query Yo {
    yo {
      id
      usuario
      rol
    }
  }
`;

const LOGOUT_MUTATION = `
  mutation Logout {
    logout
  }
`;

describe('Autenticación (GraphQL)', () => {
  it('sin sesión, query yo devuelve null', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: YO_QUERY });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data).toEqual({ yo: null });
  });

  it('un password incorrecto es rechazado con UNAUTHENTICATED', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: 'admin', contrasena: 'contraseña-equivocada' },
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(res.body.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
  });

  it('un usuario inexistente es rechazado con UNAUTHENTICATED', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: 'usuario-fantasma', contrasena: 'loquesea' },
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(res.body.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
  });

  it('el logout responde sin error de esquema', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: LOGOUT_MUTATION });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(typeof res.body.data?.logout).toBe('boolean');
  });
});
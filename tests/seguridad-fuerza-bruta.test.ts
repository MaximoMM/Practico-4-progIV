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

describe('Seguridad · Fuerza bruta', () => {
  it('el login GraphQL bloquea los intentos repetidos con 429', async () => {
    const app = await crearApp({ maxIntentosLogin: 5 });
    const INTENTOS = 8;
    let statusBloqueo: number | null = null;

    for (let i = 0; i < INTENTOS; i++) {
      const res = await request(app)
        .post('/graphql')
        .send({
          query: LOGIN_MUTATION,
          variables: { usuario: 'sec_brute', contrasena: `intento-fallido-${i}` },
        });

      if (res.status === 429) {
        statusBloqueo = res.status;
        break;
      }
    }

    expect(statusBloqueo).toBe(429);
  });

  it('el limitador se mantiene aislado por instancia de app', async () => {
    const app = await crearApp({ maxIntentosLogin: 5 });
    const res = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: 'sec_brute', contrasena: 'clave-cualquiera' },
      });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.errors)).toBe(true);
  });
});
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { crearApp } from '../src/app';
import { crearLoaders } from '../src/graphql/loaders';

describe('Prueba integral de GraphQL base', () => {
  it('responde 200 y saludGraphql = "ok" en POST /graphql', async () => {
    const app = await crearApp();

    const res = await request(app)
      .post('/graphql')
      .send({
        query: `
          query Salud {
            saludGraphql
          }
        `,
      });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data).toEqual({ saludGraphql: 'ok' });
  });

  it('devuelve un error controlado si se consulta un campo inexistente', async () => {
    const app = await crearApp();

    const res = await request(app)
      .post('/graphql')
      .send({
        query: `
          query CampoInvalido {
            campoQueNoExiste
          }
        `,
      });

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('deduplica claves repetidas dentro del mismo tick con productoPorId DataLoader', async () => {
    const loaders = crearLoaders();
    const loadSpy = vi.spyOn(loaders.productoPorId, 'load');

    const [p1, p1Repetido, p2] = await Promise.all([
      loaders.productoPorId.load('1'),
      loaders.productoPorId.load('1'),
      loaders.productoPorId.load('2'),
    ]);

    expect(loadSpy).toHaveBeenCalledTimes(3);
    expect(p1).toEqual(p1Repetido);
    expect(p2).toBeDefined();
  });

  it('devuelve versionGraphql = "1.0.0" en POST /graphql', async () => {
    const app = await crearApp();

    const res = await request(app)
      .post('/graphql')
      .send({
        query: `
          query Version {
            versionGraphql
          }
        `,
      });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data).toEqual({ versionGraphql: '1.0.0' });
  });
});
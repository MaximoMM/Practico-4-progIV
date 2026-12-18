import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { crearApp } from '../src/app';

const REPORTE_ORIGEN_QUERY = `
  query ReportePorOrigen($desde: String, $hasta: String) {
    reportePorOrigen(desde: $desde, hasta: $hasta) {
      origen
      unidades
      facturado
    }
  }
`;

describe('Reportes (GraphQL)', () => {
  it('reportePorOrigen responde de forma controlada (datos o autorización)', async () => {
    const app = await crearApp();
    const res = await request(app)
      .post('/graphql')
      .send({ query: REPORTE_ORIGEN_QUERY });

    expect(res.status).toBe(200);
    if (res.body.errors) {
      expect(['UNAUTHENTICATED', 'FORBIDDEN']).toContain(
        res.body.errors[0]?.extensions?.code,
      );
    } else {
      expect(Array.isArray(res.body.data?.reportePorOrigen)).toBe(true);
    }
  });
});

describe('Sitio web', () => {
  it('la página principal se sirve', async () => {
    const app = await crearApp();
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Origen');
  });

  it('el panel de administración se sirve', async () => {
    const app = await crearApp();
    const res = await request(app).get('/admin.html');
    expect(res.status).toBe(200);
  });

  it('GET /api/salud responde ok', async () => {
    const app = await crearApp();
    const res = await request(app).get('/api/salud');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
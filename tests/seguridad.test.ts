import { describe, it, expect } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { crearApp } from '../src/app';

describe('Seguridad · XSS en cliente', () => {
  it('el cliente NO inserta datos con innerHTML', () => {
    const dir = path.join(__dirname, '..', 'src', 'public', 'js');
    const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));

    const conInnerHtml: string[] = [];
    for (const archivo of archivos) {
      const contenido = fs.readFileSync(path.join(dir, archivo), 'utf8');
      if (/DOMPurify/i.test(contenido)) continue;
      if (/\.innerHTML\s*=/.test(contenido)) {
        conInnerHtml.push(`src/public/js/${archivo}`);
      }
    }

    expect(conInnerHtml).toEqual([]);
  });
});

describe('Seguridad · Cookies de sesión', () => {
  it('src/middleware/sesion.ts configura HttpOnly, SameSite y Secure', () => {
    const fuente = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'middleware', 'sesion.ts'),
      'utf8',
    );
    expect(/httpOnly/i.test(fuente)).toBe(true);
    expect(/sameSite/i.test(fuente)).toBe(true);
    expect(/secure\s*:/.test(fuente)).toBe(true);
  });
});

describe('Seguridad · Configuración y rutas eliminadas', () => {
  it('el endpoint /api/_diagnostico no existe', async () => {
    const app = await crearApp();
    const res = await request(app).get('/api/_diagnostico');
    expect([401, 403, 404]).toContain(res.status);
  });

  it('no existen las rutas REST heredadas de admin', async () => {
    const app = await crearApp();
    const subida = await request(app).post('/api/admin/subir-archivo').send({});
    const cmd = await request(app).post('/api/admin/probar-conexion').send({ host: '127.0.0.1' });

    expect([401, 403, 404]).toContain(subida.status);
    expect([401, 403, 404]).toContain(cmd.status);
  });

  it('POST /api/admin/imagenes exige sesión', async () => {
    const app = await crearApp();
    const res = await request(app).post('/api/admin/imagenes').send({});
    expect(res.status).toBe(401);
  });

  it('POST /graphql no expone stack traces en errores', async () => {
    const app = await crearApp({ esProduccion: true });
    const res = await request(app)
      .post('/graphql')
      .send({ query: 'query { campoInexistente }' });

    const texto = JSON.stringify(res.body || {});
    expect(/"stack"/.test(texto)).toBe(false);
    expect(/\bat\s+\S+:\d+:\d+/.test(texto)).toBe(false);
  });

  it('el sitio envía cabeceras de seguridad', async () => {
    const app = await crearApp();
    const res = await request(app).get('/');
    const headers = res.headers;

    expect(headers['content-security-policy']).toBeTruthy();
    expect(headers['x-content-type-options']).toMatch(/nosniff/i);
    expect(
      Boolean(headers['x-frame-options']) ||
        /frame-ancestors/i.test(headers['content-security-policy'] || ''),
    ).toBe(true);
    expect(headers['referrer-policy']).toBeTruthy();
  });
});
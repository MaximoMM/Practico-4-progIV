import { afterAll } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';
import { crearApp, type OpcionesApp } from '../src/app';
import * as db from '../src/db';
import { inicializarBase } from '../src/inicializar';

export { crearApp };

export type Agente = ReturnType<typeof request.agent>;

export const MARCA_PRUEBA = '__seguridad__';

afterAll(async () => {
  await db.pool.end().catch(() => {});
});

export async function prepararBase(): Promise<void> {
  await inicializarBase();
}

export async function obtenerApp(opciones?: OpcionesApp): Promise<Express> {
  return crearApp(opciones);
}

export async function agente(opciones?: OpcionesApp): Promise<Agente> {
  const app = await obtenerApp(opciones);
  return request.agent(app);
}

export function cookieCruda(res: request.Response): string {
  const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
  if (!setCookie || !setCookie.length) return '';
  return setCookie[0];
}

export async function limpiarDatosDePrueba(): Promise<void> {
  await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
  await db.query('DELETE FROM comentarios WHERE autor = $1', [MARCA_PRUEBA]);
  await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_%'");
}
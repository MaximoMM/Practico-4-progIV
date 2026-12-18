import type { Request } from 'express';
import { crearLoaders, type Loaders } from './loaders';

export type RolSesion = 'ADMIN' | 'BARISTA' | 'MOZO' | 'CLIENTE';

export interface UsuarioSesion {
  id: string;
  usuario: string;
  rol: RolSesion;
}

export interface GraphqlContext {
  req: Request;
  usuario: UsuarioSesion | null;
  loaders: Loaders;
}

export async function crearContexto({ req }: { req: Request }): Promise<GraphqlContext> {
  const reqConUsuario = req as Request & { usuario?: UsuarioSesion | null };
  return {
    req,
    usuario: reqConUsuario.usuario ?? null,
    loaders: crearLoaders(),
  };
}
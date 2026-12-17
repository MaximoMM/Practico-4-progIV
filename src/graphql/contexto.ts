import type { Request } from 'express';
import { crearLoaders, type Loaders } from './loaders';

export interface UsuarioSesion {
  id: number | string;
  email: string;
  rol: string;
}

export interface GraphqlContext {
  req: Request;
  usuario: UsuarioSesion | null;
  loaders: Loaders;
}

export async function crearContexto({ req }: { req: Request }): Promise<GraphqlContext> {
  // Reutiliza la sesión ya cargada por middleware/sesion.ts si existe
  const reqConUsuario = req as Request & { usuario?: UsuarioSesion | null };
  const usuario = reqConUsuario.usuario ?? null;

  return {
    req,
    usuario,
    loaders: crearLoaders(),
  };
}
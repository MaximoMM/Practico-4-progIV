import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { GraphQLError } from 'graphql';
import { Pool } from 'pg';
import { z } from 'zod';
import type { Resolvers } from '../generated/types';
import { exigirRol } from './auth-helper';
import { crearSesion, destruirSesion } from '../../middleware/sesion';

const resenaSchema = z.object({
  texto: z.string().trim().min(1).max(500),
  puntaje: z.number().int().min(1).max(5),
});

const HOSTS_PERMITIDOS = new Set(['db', 'localhost', '127.0.0.1', 'postgres']);

const MENSAJE_LOGIN_INVALIDO = 'Usuario o contraseña incorrectos';

type RolDb = 'admin' | 'barista' | 'mozo' | 'cliente';

interface FilaUsuarioDb {
  id: number;
  username: string;
  nombre: string | null;
  password: string;
}

let pool: Pool | null = null;

function resolverConnectionString(): string | null {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0) {
    return process.env.DATABASE_URL.trim();
  }

  const host = process.env.DB_HOST;
  const database = process.env.DB_NAME;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const port = process.env.DB_PORT || '5432';

  if (!host || !database || !user) {
    return null;
  }

  const encodedUser = encodeURIComponent(user);
  const encodedPassword = encodeURIComponent(password ?? '');
  return `postgresql://${encodedUser}:${encodedPassword}@${host}:${port}/${database}`;
}

function obtenerPool(): Pool | null {
  const connectionString = resolverConnectionString();
  if (!connectionString) return null;
  if (!pool) {
    pool = new Pool({
      connectionString,
      connectionTimeoutMillis: 5_000,
    });
    pool.on('error', (err) => {
      console.error('[origen][auth] Error inesperado en pool de PostgreSQL:', err);
    });
  }
  return pool;
}

function derivarRolPorUsername(username: string): RolDb {
  const normalizado = username.trim().toLowerCase();
  if (normalizado.includes('admin')) return 'admin';
  if (normalizado.includes('barista')) return 'barista';
  if (normalizado.includes('mozo')) return 'mozo';
  return 'cliente';
}

function verificarHashPassword(contrasena: string, hashGuardado: string): boolean {
  if (!hashGuardado) return false;

  // Hashes sembrados por Postgres en origen_db: bcrypt ($2a$12$..., $2b$..., $2y$...)
  if (/^\$2[aby]\$\d{2}\$/.test(hashGuardado)) {
    return bcrypt.compareSync(contrasena, hashGuardado);
  }

  // Fallback para hashes scrypt: "salt:hexHash"
  const partes = hashGuardado.split(':');
  if (partes.length === 2 && partes[0] && partes[1]) {
    const [salt, hexEsperado] = partes;
    const esperadoBuf = Buffer.from(hexEsperado, 'hex');
    if (esperadoBuf.length === 0) return false;

    const derivadoBuf = crypto.scryptSync(contrasena, salt, esperadoBuf.length);
    if (derivadoBuf.length !== esperadoBuf.length) return false;

    return crypto.timingSafeEqual(derivadoBuf, esperadoBuf);
  }

  return false;
}

async function autenticarUsuario(usuario: string, contrasena: string) {
  const dbPool = obtenerPool();
  if (!dbPool) {
    if (process.env.NODE_ENV === 'test') return null;
    throw new Error('Configuración de PostgreSQL incompleta (DATABASE_URL o DB_HOST/DB_NAME/DB_USER)');
  }

  try {
    const { rows } = await dbPool.query<FilaUsuarioDb>(
      `SELECT id, username, nombre, password
       FROM usuarios
       WHERE username = $1
       LIMIT 1`,
      [usuario],
    );

    const fila = rows[0];
    if (!fila) return null;

    if (!verificarHashPassword(contrasena, fila.password)) {
      return null;
    }

    return {
      id: fila.id,
      username: fila.username,
      nombre: fila.nombre ?? null,
      rol: derivarRolPorUsername(fila.username),
    };
  } catch (err) {
    console.error('[origen][auth] Error al autenticar usuario en PostgreSQL:', err);
    if (process.env.NODE_ENV === 'test') return null;
    throw err;
  }
}

export const usuarioYAdminResolvers: Resolvers = {
  Query: {
    yo: (_parent, _args, ctx) => {
      if (!ctx.usuario) return null;
      return {
        id: String(ctx.usuario.id),
        usuario: ctx.usuario.username,
        email: ctx.usuario.username,
        rol: ctx.usuario.rol.toUpperCase() as never,
      };
    },

    usuarios: (_parent, _args, ctx) => {
      exigirRol(ctx, ['ADMIN']);
      return [];
    },

    resenas: () => {
      return [];
    },

    reportePorOrigen: (_parent, _args, ctx) => {
      exigirRol(ctx, ['ADMIN']);
      return [];
    },
  },

  Mutation: {
    login: async (_parent, args, ctx) => {
      const usuarioLimpio = args.usuario.trim();
      if (!usuarioLimpio || !args.contrasena) {
        throw new GraphQLError(MENSAJE_LOGIN_INVALIDO, {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const usuarioAutenticado = await autenticarUsuario(usuarioLimpio, args.contrasena);
      if (!usuarioAutenticado) {
        throw new GraphQLError(MENSAJE_LOGIN_INVALIDO, {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      if (ctx.res) {
        crearSesion(ctx.req, ctx.res, {
          ...usuarioAutenticado,
          nombre: usuarioAutenticado.nombre ?? null,
        });
      }

      return {
        id: String(usuarioAutenticado.id),
        usuario: usuarioAutenticado.username,
        email: usuarioAutenticado.username,
        rol: usuarioAutenticado.rol.toUpperCase() as never,
      };
    },

    logout: (_parent, _args, ctx) => {
      destruirSesion(ctx.req);
      if (ctx.res) {
        ctx.res.clearCookie('sid', {
          path: '/',
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
        });
      }
      return true;
    },

    crearResena: (_parent, args, ctx) => {
      exigirRol(ctx, ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN']);
      const parsed = resenaSchema.safeParse({ texto: args.texto, puntaje: args.puntaje });
      if (!parsed.success) {
        throw new GraphQLError('La reseña requiere un texto entre 1 y 500 caracteres y puntaje de 1 a 5', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      return {
        id: '1',
        autor: ctx.usuario?.username ?? 'anonimo',
        texto: parsed.data.texto,
        puntaje: parsed.data.puntaje,
        creadaEn: new Date().toISOString(),
      };
    },

    cambiarRol: (_parent, args, ctx) => {
      const admin = exigirRol(ctx, ['ADMIN']);
      if (!admin || String(args.usuarioId) === String(admin.id)) {
        throw new GraphQLError('No podés modificar tu propio rol', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      return {
        id: String(args.usuarioId),
        usuario: 'usuario',
        rol: args.rol as never,
      };
    },

    probarConexion: (_parent, args, ctx) => {
      exigirRol(ctx, ['ADMIN']);
      const hostLimpio = args.host.trim().toLowerCase();
      if (!HOSTS_PERMITIDOS.has(hostLimpio)) {
        throw new GraphQLError('Host no permitido para prueba de conexión', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }
      return true;
    },

    resetear: async () => {
      if (process.env.NODE_ENV !== 'test') {
        throw new GraphQLError('Operación disponible solo en entorno de pruebas', {
          extensions: { code: 'FORBIDDEN' },
        });
      }
      throw new GraphQLError('Reset vía GraphQL deshabilitado en este entorno; usá el script E2E', {
        extensions: { code: 'FORBIDDEN' },
      });
    },

    sembrar: async () => {
      if (process.env.NODE_ENV !== 'test') {
        throw new GraphQLError('Operación disponible solo en entorno de pruebas', {
          extensions: { code: 'FORBIDDEN' },
        });
      }
      throw new GraphQLError('Seed vía GraphQL deshabilitado en este entorno; usá el script E2E', {
        extensions: { code: 'FORBIDDEN' },
      });
    },
  },
};
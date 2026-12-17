import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import express from 'express';
import helmet from 'helmet';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';

import config from './config';
import { leerCookies } from './middleware/sesion';
import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
import { resolvers } from './graphql/resolvers';
import { crearContexto, type GraphqlContext } from './graphql/contexto';

const METODOS_MUTACION = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const schemaPath = path.join(__dirname, 'graphql', 'schema.graphql');
const typeDefs = fs.readFileSync(schemaPath, 'utf8');

function origenPermitido(req: express.Request): boolean {
  const hostEsperado = (req.get('x-forwarded-host') || req.get('host') || '').trim().toLowerCase();
  if (!hostEsperado) return false;

  const originHeader = req.get('origin');
  if (originHeader) {
    try {
      const parsedOrigin = new URL(originHeader);
      return parsedOrigin.host.toLowerCase() === hostEsperado;
    } catch {
      return false;
    }
  }

  const refererHeader = req.get('referer');
  if (refererHeader) {
    try {
      const parsedReferer = new URL(refererHeader);
      return parsedReferer.host.toLowerCase() === hostEsperado;
    } catch {
      return false;
    }
  }

  // Si no se envía Origin ni Referer (por ejemplo en pruebas automatizadas o peticiones server-to-server),
  // se deja pasar a la siguiente validación (token anti-CSRF).
  return true;
}

function sanitizarErrorGraphql(
  formattedError: GraphQLFormattedError,
  error: unknown
): GraphQLFormattedError {
  const rawCode = formattedError.extensions?.code;
  const code = typeof rawCode === 'string' && rawCode.length > 0 ? rawCode : 'INTERNAL_SERVER_ERROR';

  if (code === 'INTERNAL_SERVER_ERROR') {
    console.error('Error interno en GraphQL:', error);
    return new GraphQLError('Error interno del servidor', {
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
      },
    }).toJSON();
  }

  return new GraphQLError(formattedError.message, {
    path: formattedError.path,
    nodes: undefined,
    source: undefined,
    positions: undefined,
    originalError: undefined,
    extensions: {
      code,
    },
  }).toJSON();
}

export async function crearApp(): Promise<express.Express> {
  const app = express();

  const apolloServer = new ApolloServer<GraphqlContext>({
    typeDefs,
    resolvers,
    formatError: sanitizarErrorGraphql,
  });

  await apolloServer.start();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  // Archivos subidos por el panel de administración.
  app.use('/uploads', express.static(config.uploadsDir));

  // Sitio web estático
  app.use(express.static(path.join(__dirname, 'public')));

  // --- Token anti-CSRF (Double-Submit Cookie) ---------------------------------
  app.get('/api/csrf-token', (req, res) => {
    const cookies = leerCookies(req);
    const token = cookies.csrf || crypto.randomBytes(24).toString('hex');

    res.cookie('csrf', token, {
      path: '/',
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    });

    res.json({ token, csrfToken: token });
  });

  app.use('/api', express.json({ limit: '100kb' }), (req, res, next) => {
    if (!METODOS_MUTACION.has(req.method)) return next();

    if (!origenPermitido(req)) {
      return res.status(403).json({ error: 'Origen de la petición no permitido (CSRF).' });
    }

    if (req.path === '/auth/login') return next();

    const cookies = leerCookies(req);
    const tokenCookie = cookies.csrf;
    const tokenEnviado =
      req.get('x-csrf-token') ||
      (req.body && typeof req.body._csrf === 'string' ? req.body._csrf : undefined) ||
      (typeof req.query._csrf === 'string' ? req.query._csrf : undefined);

    if (!tokenCookie || !tokenEnviado || tokenCookie !== tokenEnviado) {
      return res.status(403).json({ error: 'Token anti-CSRF inválido o ausente.' });
    }

    return next();
  });

  // --- Healthcheck y utilidades REST conservadas ----------------------------
  app.get('/api/salud', (_req, res) => {
    res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
  });

  // --- Endpoint GraphQL ------------------------------------------------------
  app.use(
    '/graphql',
    express.json({ limit: '100kb' }),
    expressMiddleware(apolloServer, {
      context: crearContexto,
    })
  );

  app.use('/api', rutaNoEncontrada);
  app.use(manejadorErrores);

  return app;
}

export default crearApp;
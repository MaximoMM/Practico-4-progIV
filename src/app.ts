import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import express from 'express';
import helmet from 'helmet';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { visit } from 'graphql';

import config from './config';
import { leerCookies } from './middleware/sesion';
import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
import { resolvers } from './graphql/resolvers';
import { crearContexto, type GraphqlContext } from './graphql/contexto';
import {
  crearReglasSeguridad,
  formatearErrorGraphql,
  rechazarBatching,
  validarDocumentoGraphql,
} from './graphql/seguridad';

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

  return true;
}

function esOperacionMutacion(queryText: string | undefined): boolean {
  if (!queryText) return false;
  return /\bmutation\b/i.test(queryText);
}

export async function crearApp(): Promise<express.Express> {
  const app = express();
  const esProduccion = process.env.NODE_ENV === 'production';

  const apolloServer = new ApolloServer<GraphqlContext>({
    typeDefs,
    resolvers,
    csrfPrevention: true,
    introspection: !esProduccion,
    includeStacktraceInErrorResponses: !esProduccion,
    validationRules: [...crearReglasSeguridad(esProduccion)],
    formatError: formatearErrorGraphql,
    plugins: [
      {
        async requestDidStart() {
          return {
            async didResolveOperation(requestContext) {
              validarDocumentoGraphql(requestContext.document);

              if (requestContext.request.http?.method?.toUpperCase() === 'GET') {
                let tieneMutacion = false;
                visit(requestContext.document, {
                  OperationDefinition(node) {
                    if (node.operation === 'mutation') {
                      tieneMutacion = true;
                    }
                  },
                });
                if (tieneMutacion) {
                  throw new Error('Las mutaciones no se permiten por GET');
                }
              }
            },
          };
        },
      },
    ],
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

  app.use('/uploads', express.static(config.uploadsDir));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/csrf-token', (req, res) => {
    const cookies = leerCookies(req);
    const token = cookies.csrf || crypto.randomBytes(24).toString('hex');

    res.cookie('csrf', token, {
      path: '/',
      httpOnly: false,
      secure: esProduccion,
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

  app.get('/api/salud', (_req, res) => {
    res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
  });

  app.get('/graphql', (req, res, next) => {
    const queryParam = typeof req.query.query === 'string' ? req.query.query : undefined;
    if (esOperacionMutacion(queryParam)) {
      return res.status(405).json({
        data: null,
        errors: [
          {
            message: 'Las mutaciones GraphQL solo se aceptan mediante POST.',
            extensions: { code: 'BAD_USER_INPUT' },
          },
        ],
      });
    }
    return next();
  });

  app.use(
    '/graphql',
    express.json({ limit: '100kb' }),
    rechazarBatching,
    expressMiddleware(apolloServer, {
      context: crearContexto,
    })
  );

  app.use('/api', rutaNoEncontrada);
  app.use(manejadorErrores);

  return app;
}

export default crearApp;
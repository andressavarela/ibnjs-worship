import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { ZodError } from 'zod';
import { authRoutes } from './modules/auth/routes.js';
import { ministryRoutes } from './modules/ministries/routes.js';
import { memberRoutes } from './modules/members/routes.js';
import { skillRoutes } from './modules/skills/routes.js';
import { songRoutes } from './modules/songs/routes.js';
import { eventRoutes } from './modules/events/routes.js';

export async function buildApp() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET precisa ter pelo menos 32 caracteres.');

  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });
  const allowedOrigins = new Set(process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()) ?? []);
  await app.register(cors, {
    origin: (origin, callback) => {
      const isWebPreview = process.env.VERCEL_ENV === 'preview'
        && /^https:\/\/louveapp-web-[a-z0-9-]+\.vercel\.app$/i.test(origin ?? '');
      callback(null, !origin || allowedOrigins.has(origin) || isWebPreview);
    },
  });
  await app.register(jwt, { secret });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) return reply.status(400).send({ error: 'Dados inválidos.', issues: error.flatten() });
    const statusCode = error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number' && error.statusCode >= 400
      ? error.statusCode
      : 500;
    if (statusCode >= 500) app.log.error(error);
    return reply.status(statusCode).send({ error: statusCode >= 500 ? 'Erro interno.' : error instanceof Error ? error.message : 'Requisição inválida.' });
  });

  app.get('/api/health', async () => ({ status: 'ok' }));
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(ministryRoutes, { prefix: '/api/ministries' });
  await app.register(memberRoutes, { prefix: '/api/members' });
  await app.register(skillRoutes, { prefix: '/api/skills' });
  await app.register(songRoutes, { prefix: '/api/songs' });
  await app.register(eventRoutes, { prefix: '/api/events' });
  return app;
}
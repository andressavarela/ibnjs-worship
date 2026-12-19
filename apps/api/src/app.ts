import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { ZodError } from 'zod';
import { authRoutes } from './modules/auth/routes.js';
import { ministryRoutes } from './modules/ministries/routes.js';
import { memberRoutes } from './modules/members/routes.js';
import { skillRoutes } from './modules/skills/routes.js';
import { songRoutes } from './modules/songs/routes.js';
import { eventRoutes } from './modules/events/routes.js';

export async function buildApp() {
  const app = Fastify({
    bodyLimit: 5 * 1024 * 1024,
    logger: process.env.NODE_ENV !== 'test'
      ? { redact: ['req.headers.authorization', 'req.headers.Authorization'] }
      : false,
  });
  await app.register(multipart, {
    limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 8 },
  });
  const allowedOrigins = new Set(process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()) ?? []);
  await app.register(cors, {
    origin: (origin, callback) => {
      const isWebPreview = process.env.VERCEL_ENV === 'preview'
        && /^https:\/\/ibnjs-worship-web-[a-z0-9-]+\.vercel\.app$/i.test(origin ?? '');
      const allowed = !origin || allowedOrigins.has(origin) || isWebPreview;
      callback(null, allowed ? origin ?? true : false);
    },
  });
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
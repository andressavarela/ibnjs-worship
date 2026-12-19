import type { FastifyInstance } from 'fastify';
import { createSongSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, ministryIdFrom } from '../../lib/auth.js';
import { requireMinistry } from '../../middleware/ministry-authorization.js';

export async function songRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate, requireMinistry('songs:read')] }, async (request) => {
    return prisma.song.findMany({ where: { ministryId: ministryIdFrom(request) }, include: { links: true }, orderBy: { title: 'asc' } });
  });

  app.post('/', { preHandler: [authenticate, requireMinistry('songs:write')] }, async (request, reply) => {
    const input = createSongSchema.parse(request.body);
    const song = await prisma.song.create({
      data: {
        ministryId: ministryIdFrom(request),
        title: input.title,
        artist: input.artist,
        key: input.key,
        bpm: input.bpm,
        durationSeconds: input.durationSeconds,
        tags: input.tags,
        links: { create: input.links },
      },
      include: { links: true },
    });
    return reply.code(201).send(song);
  });
}
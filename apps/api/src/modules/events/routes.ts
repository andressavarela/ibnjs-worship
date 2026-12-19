import type { FastifyInstance } from 'fastify';
import { createEventSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, ministryIdFrom } from '../../lib/auth.js';
import { requireMinistry } from '../../middleware/ministry-authorization.js';

export async function eventRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate, requireMinistry('events:read')] }, async (request) => {
    const events = await prisma.event.findMany({
      where: { ministryId: ministryIdFrom(request) },
      include: {
        assignments: { include: { membership: { include: { user: { select: { id: true, name: true, email: true } } } }, skill: true } },
        setlist: { include: { song: { include: { links: true } } }, orderBy: { position: 'asc' } },
        schedule: { orderBy: { position: 'asc' } },
      },
      orderBy: { startsAt: 'asc' },
    });
    if (request.ministryAccess?.status === 'PENDING' || request.ministryAccess?.role === 'READ_ONLY') {
      return events.map(({ setlist: _setlist, ...event }) => ({ ...event, setlist: [] }));
    }
    return events;
  });

  app.post('/', { preHandler: [authenticate, requireMinistry('events:write')] }, async (request, reply) => {
    const input = createEventSchema.parse(request.body);
    const event = await prisma.event.create({
      data: { ...input, startsAt: new Date(input.startsAt), ministryId: ministryIdFrom(request) },
    });
    return reply.code(201).send(event);
  });
}
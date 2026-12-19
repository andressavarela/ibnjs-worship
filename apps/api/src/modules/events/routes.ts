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
    const ministryId = ministryIdFrom(request);
    const [songs, members] = await Promise.all([
      prisma.song.findMany({
        where: { id: { in: input.songIds }, ministryId },
        select: { id: true },
      }),
      prisma.ministryMembership.findMany({
        where: {
          id: { in: input.memberIds },
          ministryId,
          status: 'ACTIVE',
          role: { not: 'READ_ONLY' },
        },
        select: { id: true, skills: { select: { skillId: true } } },
      }),
    ]);
    if (songs.length !== input.songIds.length) {
      return reply.code(400).send({ error: 'Uma ou mais músicas não pertencem a esta equipe.' });
    }
    if (members.length !== input.memberIds.length) {
      return reply.code(400).send({ error: 'Selecione somente integrantes ativos desta equipe.' });
    }
    const event = await prisma.event.create({
      data: {
        title: input.title,
        startsAt: new Date(input.startsAt),
        location: input.location,
        status: input.status,
        ministryId,
        setlist: {
          create: input.songIds.map((songId, index) => ({
            position: index + 1,
            song: { connect: { id: songId } },
          })),
        },
        assignments: {
          create: members.map(member => ({
            status: 'PENDING',
            membership: { connect: { id: member.id } },
            ...(member.skills[0] ? { skill: { connect: { id: member.skills[0].skillId } } } : {}),
          })),
        },
      },
      include: {
        setlist: { include: { song: true }, orderBy: { position: 'asc' } },
        assignments: { include: { membership: { include: { user: true } }, skill: true } },
      },
    });
    return reply.code(201).send(event);
  });
}
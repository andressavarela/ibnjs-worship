import type { FastifyInstance } from 'fastify';
import { renameMinistrySchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireGlobalAdmin } from '../../lib/auth.js';

export async function ministryRoutes(app: FastifyInstance) {
  app.get('/public', async () => {
    return prisma.ministry.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  });

  app.get('/admin', { preHandler: [authenticate, requireGlobalAdmin] }, async () => {
    return prisma.ministry.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        memberships: {
          where: { role: 'ADMIN', status: 'ACTIVE' },
          select: { user: { select: { id: true, name: true, email: true } } },
        },
        _count: { select: { memberships: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  });

  app.patch<{ Params: { ministryId: string } }>('/admin/:ministryId', { preHandler: [authenticate, requireGlobalAdmin] }, async (request, reply) => {
    const { name } = renameMinistrySchema.parse(request.body);
    const ministry = await prisma.ministry.updateMany({
      where: { id: request.params.ministryId },
      data: { name },
    });
    if (!ministry.count) return reply.code(404).send({ error: 'Equipe não encontrada.' });
    return prisma.ministry.findUnique({
      where: { id: request.params.ministryId },
      select: { id: true, name: true, slug: true, createdAt: true },
    });
  });

  app.delete<{ Params: { ministryId: string } }>('/admin/:ministryId', { preHandler: [authenticate, requireGlobalAdmin] }, async (request, reply) => {
    const ministryId = request.params.ministryId;
    const deleted = await prisma.$transaction(async (tx) => {
      const ministry = await tx.ministry.findUnique({ where: { id: ministryId }, select: { id: true } });
      if (!ministry) return false;
      await tx.eventAssignment.deleteMany({
        where: { OR: [{ event: { ministryId } }, { membership: { ministryId } }, { skill: { ministryId } }] },
      });
      await tx.setlistItem.deleteMany({ where: { OR: [{ event: { ministryId } }, { song: { ministryId } }] } });
      await tx.eventScheduleItem.deleteMany({ where: { event: { ministryId } } });
      await tx.event.deleteMany({ where: { ministryId } });
      await tx.songFile.deleteMany({ where: { song: { ministryId } } });
      await tx.songLink.deleteMany({ where: { song: { ministryId } } });
      await tx.song.deleteMany({ where: { ministryId } });
      await tx.memberSkill.deleteMany({ where: { OR: [{ membership: { ministryId } }, { skill: { ministryId } }] } });
      await tx.ministryMembership.deleteMany({ where: { ministryId } });
      await tx.skill.deleteMany({ where: { ministryId } });
      await tx.ministry.delete({ where: { id: ministryId } });
      return true;
    });
    if (!deleted) return reply.code(404).send({ error: 'Equipe não encontrada.' });
    return reply.code(204).send();
  });

  app.get('/', { preHandler: authenticate }, async (request) => {
    const memberships = await prisma.ministryMembership.findMany({
      where: { userId: request.authUser.sub, status: { not: 'BLOCKED' } },
      select: { role: true, status: true, ministry: { select: { id: true, name: true, slug: true } } },
    });
    return memberships.map(({ ministry, role, status }) => ({ ...ministry, role, status }));
  });
}
import type { FastifyInstance } from 'fastify';
import { createMemberSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, ministryIdFrom } from '../../lib/auth.js';
import { requireMinistry } from '../../middleware/ministry-authorization.js';

export async function memberRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate, requireMinistry('members:read')] }, async (request) => {
    return prisma.ministryMembership.findMany({
      where: { ministryId: ministryIdFrom(request) },
      select: { id: true, role: true, user: { select: { id: true, name: true, email: true } }, skills: { select: { skill: true } } },
      orderBy: { user: { name: 'asc' } },
    });
  });

  app.post('/', { preHandler: [authenticate, requireMinistry('members:write')] }, async (request, reply) => {
    const input = createMemberSchema.parse(request.body);
    const ministryId = ministryIdFrom(request);
    const actor = await prisma.ministryMembership.findUnique({
      where: { userId_ministryId: { userId: request.authUser.sub, ministryId } },
      select: { role: true },
    });
    if ((input.role === 'ADMIN' || input.role === 'LEADER') && actor?.role !== 'ADMIN') {
      return reply.code(403).send({ error: 'Somente administradores podem conceder este papel.' });
    }
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user) return reply.code(404).send({ error: 'A conta precisa ser criada antes de adicioná-la ao ministério.' });
    const skills = await prisma.skill.findMany({ where: { id: { in: input.skillIds }, ministryId }, select: { id: true } });
    if (skills.length !== input.skillIds.length) return reply.code(400).send({ error: 'Uma ou mais funções não pertencem a este ministério.' });
    const membership = await prisma.ministryMembership.create({
      data: {
        userId: user.id,
        ministryId,
        role: input.role,
        skills: { create: input.skillIds.map((skillId) => ({ skillId })) },
      },
      select: { id: true, role: true, user: { select: { id: true, name: true, email: true } } },
    });
    return reply.code(201).send(membership);
  });
}
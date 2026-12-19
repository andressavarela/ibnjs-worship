import type { FastifyInstance } from 'fastify';
import { createMemberSchema, membershipAccessSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, ministryIdFrom } from '../../lib/auth.js';
import { requireGlobalAdmin } from '../../lib/auth.js';
import { requireMinistry } from '../../middleware/ministry-authorization.js';

export async function memberRoutes(app: FastifyInstance) {
  app.get('/admin', { preHandler: [authenticate, requireGlobalAdmin] }, async () => {
    return prisma.ministryMembership.findMany({
      select: {
        id: true,
        role: true,
        status: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
        ministry: { select: { id: true, name: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  });

  app.patch<{ Params: { membershipId: string } }>('/admin/:membershipId/access', { preHandler: [authenticate, requireGlobalAdmin] }, async (request, reply) => {
    const { membershipId } = request.params;
    const input = membershipAccessSchema.parse(request.body);
    const membership = await prisma.ministryMembership.findUnique({ where: { id: membershipId } });
    if (!membership) return reply.code(404).send({ error: 'Associação não encontrada.' });
    if (input.action === 'BLOCK' && membership.role === 'ADMIN' && membership.status === 'ACTIVE') {
      const admins = await prisma.ministryMembership.count({ where: { ministryId: membership.ministryId, role: 'ADMIN', status: 'ACTIVE' } });
      if (admins <= 1) return reply.code(409).send({ error: 'A equipe precisa manter ao menos um administrador ativo.' });
    }
    return prisma.ministryMembership.update({
      where: { id: membershipId },
      data: input.action === 'APPROVE'
        ? { status: 'ACTIVE', role: input.role ?? 'MUSICIAN' }
        : { status: 'BLOCKED' },
      select: { id: true, role: true, status: true, user: { select: { id: true, name: true, email: true } }, ministry: { select: { id: true, name: true } } },
    });
  });

  app.delete<{ Params: { membershipId: string } }>('/admin/:membershipId', { preHandler: [authenticate, requireGlobalAdmin] }, async (request, reply) => {
    const membership = await prisma.ministryMembership.findUnique({ where: { id: request.params.membershipId } });
    if (!membership) return reply.code(404).send({ error: 'Associação não encontrada.' });
    if (membership.role === 'ADMIN' && membership.status === 'ACTIVE') {
      const admins = await prisma.ministryMembership.count({ where: { ministryId: membership.ministryId, role: 'ADMIN', status: 'ACTIVE' } });
      if (admins <= 1) return reply.code(409).send({ error: 'A equipe precisa manter ao menos um administrador ativo.' });
    }
    await prisma.ministryMembership.delete({ where: { id: membership.id } });
    return reply.code(204).send();
  });

  app.get('/', { preHandler: [authenticate, requireMinistry('members:read')] }, async (request) => {
    return prisma.ministryMembership.findMany({
      where: { ministryId: ministryIdFrom(request) },
      select: { id: true, role: true, status: true, user: { select: { id: true, name: true, email: true } }, skills: { select: { skill: true } } },
      orderBy: { user: { name: 'asc' } },
    });
  });

  app.patch('/:membershipId/access', { preHandler: [authenticate, requireMinistry('members:write')] }, async (request, reply) => {
    if (request.ministryAccess?.role !== 'ADMIN') return reply.code(403).send({ error: 'Somente administradores podem aprovar ou bloquear integrantes.' });
    const { membershipId } = request.params as { membershipId: string };
    const input = membershipAccessSchema.parse(request.body);
    const membership = await prisma.ministryMembership.findFirst({ where: { id: membershipId, ministryId: ministryIdFrom(request) } });
    if (!membership) return reply.code(404).send({ error: 'Solicitação não encontrada nesta equipe.' });
    if (input.action === 'BLOCK' && membership.role === 'ADMIN' && membership.status === 'ACTIVE') {
      const admins = await prisma.ministryMembership.count({ where: { ministryId: membership.ministryId, role: 'ADMIN', status: 'ACTIVE' } });
      if (admins <= 1) return reply.code(409).send({ error: 'A equipe precisa manter ao menos um administrador ativo.' });
    }
    const updated = await prisma.ministryMembership.update({
      where: { id: membership.id },
      data: input.action === 'APPROVE'
        ? { status: 'ACTIVE', role: input.role && input.role !== 'ADMIN' ? input.role : 'MUSICIAN' }
        : { status: 'BLOCKED' },
      select: { id: true, role: true, status: true, user: { select: { id: true, name: true, email: true } } },
    });
    return updated;
  });

  app.delete('/:membershipId', { preHandler: [authenticate, requireMinistry('members:write')] }, async (request, reply) => {
    if (request.ministryAccess?.role !== 'ADMIN') return reply.code(403).send({ error: 'Somente administradores podem remover integrantes.' });
    const { membershipId } = request.params as { membershipId: string };
    const membership = await prisma.ministryMembership.findFirst({ where: { id: membershipId, ministryId: ministryIdFrom(request) } });
    if (!membership) return reply.code(404).send({ error: 'Integrante não encontrado nesta equipe.' });
    if (membership.role === 'ADMIN') {
      const admins = await prisma.ministryMembership.count({ where: { ministryId: membership.ministryId, role: 'ADMIN', status: 'ACTIVE' } });
      if (admins <= 1) return reply.code(409).send({ error: 'A equipe precisa manter ao menos um administrador ativo.' });
    }
    await prisma.ministryMembership.delete({ where: { id: membership.id } });
    return reply.code(204).send();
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
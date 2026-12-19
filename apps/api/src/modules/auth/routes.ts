import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { googleLoginSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, isGlobalAdminEmail } from '../../lib/auth.js';
import { verifyGoogleCredential } from '../../lib/google.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/google', async (request, reply) => {
    const input = googleLoginSchema.parse(request.body);
    const payload = await verifyGoogleCredential(input.credential);
    const selectUser = {
      id: true,
      name: true,
      email: true,
      memberships: {
        where: { status: { not: 'BLOCKED' } },
        select: { ministryId: true, role: true, status: true, ministry: { select: { name: true } } },
      },
    } as const;
    let user = await prisma.user.findUnique({ where: { googleId: payload.sub }, select: selectUser });
    if (user) {
      const blockedMembership = input.ministryId
        ? await prisma.ministryMembership.findUnique({ where: { userId_ministryId: { userId: user.id, ministryId: input.ministryId } }, select: { status: true } })
        : null;
      if (blockedMembership?.status === 'BLOCKED') return reply.code(403).send({ error: 'Seu acesso a esta equipe foi bloqueado.' });
    } else {
      const existingEmail = await prisma.user.findUnique({ where: { email: payload.email } });
      if (existingEmail?.googleId && existingEmail.googleId !== payload.sub) {
        return reply.code(409).send({ error: 'Este e-mail já está vinculado a outra conta Google.' });
      }
      if (existingEmail) {
        user = await prisma.user.update({ where: { id: existingEmail.id }, data: { googleId: payload.sub }, select: selectUser });
      } else if (input.ministryName) {
        const slugBase = input.ministryName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        user = await prisma.user.create({
          data: {
            name: payload.name || payload.email.split('@')[0],
            email: payload.email,
            googleId: payload.sub,
            memberships: { create: { role: 'ADMIN', status: 'ACTIVE', ministry: { create: { name: input.ministryName, slug: `${slugBase}-${randomUUID().slice(0, 8)}` } } } },
          },
          select: selectUser,
        });
      } else if (input.ministryId) {
        const ministry = await prisma.ministry.findUnique({ where: { id: input.ministryId }, select: { id: true } });
        if (!ministry) return reply.code(404).send({ error: 'Equipe não encontrada.' });
        user = await prisma.user.create({
          data: {
            name: payload.name || payload.email.split('@')[0],
            email: payload.email,
            googleId: payload.sub,
            memberships: { create: { ministryId: ministry.id, role: 'READ_ONLY', status: 'PENDING' } },
          },
          select: selectUser,
        });
      } else if (isGlobalAdminEmail(payload.email)) {
        user = await prisma.user.create({
          data: {
            name: payload.name || payload.email.split('@')[0],
            email: payload.email,
            googleId: payload.sub,
          },
          select: selectUser,
        });
      } else {
        return reply.code(400).send({ error: 'Escolha uma equipe existente ou crie uma nova equipe para continuar.' });
      }
    }

    if (input.ministryId && user && !user.memberships.some((membership) => membership.ministryId === input.ministryId)) {
      const ministry = await prisma.ministry.findUnique({ where: { id: input.ministryId }, select: { id: true } });
      if (!ministry) return reply.code(404).send({ error: 'Equipe não encontrada.' });
      await prisma.ministryMembership.create({
        data: { userId: user.id, ministryId: ministry.id, role: 'READ_ONLY', status: 'PENDING' },
      });
      user = await prisma.user.findUnique({ where: { id: user.id }, select: selectUser });
    }
    if (!user || (!user.memberships.length && !isGlobalAdminEmail(payload.email))) {
      return reply.code(409).send({ error: 'Esta conta ainda não tem acesso a uma equipe. Solicite acesso ou crie uma equipe.' });
    }
    return reply.code(user.memberships.some((membership) => membership.status === 'PENDING') ? 202 : 200).send({
      user: { ...user, isGlobalAdmin: isGlobalAdminEmail(payload.email) },
    });
  });

  app.get('/me', { preHandler: authenticate }, async (request) => {
    const user = await prisma.user.findUnique({
      where: { id: request.authUser.sub },
      select: { id: true, name: true, email: true, memberships: { where: { status: { not: 'BLOCKED' } }, select: { ministryId: true, role: true, status: true, ministry: { select: { name: true } } } } },
    });
    return user ? { ...user, isGlobalAdmin: isGlobalAdminEmail(request.authUser.email) } : null;
  });
}
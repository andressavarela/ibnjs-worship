import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { googleLoginSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../lib/auth.js';
import { verifyGoogleCredential } from '../../lib/google.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/google', async (request, reply) => {
    const input = googleLoginSchema.parse(request.body);
    const payload = await verifyGoogleCredential(input.credential);

    const selectUser = {
      id: true,
      name: true,
      email: true,
      memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } },
    } as const;
    const linkedUser = await prisma.user.findUnique({ where: { googleId: payload.sub }, select: selectUser });
    if (linkedUser) return { user: linkedUser };

    const existingEmail = await prisma.user.findUnique({ where: { email: payload.email } });
    if (existingEmail?.googleId && existingEmail.googleId !== payload.sub) {
      return reply.code(409).send({ error: 'Este e-mail já está vinculado a outra conta Google.' });
    }
    if (existingEmail) {
      const user = await prisma.user.update({
        where: { id: existingEmail.id },
        data: { googleId: payload.sub },
        select: selectUser,
      });
      return { user };
    }

    if (!input.ministryName) {
      return reply.code(409).send({ error: 'Primeiro acesso? Selecione “Criar ministério”, informe o nome do ministério e continue com Google.' });
    }
    const slugBase = input.ministryName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const user = await prisma.user.create({
      data: {
        name: payload.name || payload.email.split('@')[0],
        email: payload.email,
        googleId: payload.sub,
        memberships: {
          create: {
            role: 'ADMIN',
            ministry: { create: { name: input.ministryName, slug: `${slugBase}-${randomUUID().slice(0, 8)}` } },
          },
        },
      },
      select: selectUser,
    });
    return reply.code(201).send({ user });
  });

  app.get('/me', { preHandler: authenticate }, async (request) => {
    return prisma.user.findUnique({
      where: { id: request.authUser.sub },
      select: { id: true, name: true, email: true, memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } } },
    });
  });
}
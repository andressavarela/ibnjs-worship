import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { loginSchema, registerSchema } from '@louveapp/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../lib/auth.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/register', async (request, reply) => {
    const input = registerSchema.parse(request.body);
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) return reply.code(409).send({ error: 'Este e-mail já está cadastrado.' });

    const passwordHash = await bcrypt.hash(input.password, 12);
    const slugBase = input.ministryName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        memberships: { create: { role: 'ADMIN', ministry: { create: { name: input.ministryName, slug: `${slugBase}-${randomUUID().slice(0, 8)}` } } } },
      },
      select: { id: true, name: true, email: true, memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } } },
    });
    return reply.code(201).send({ token: app.jwt.sign({ sub: user.id }), user });
  });

  app.post('/login', async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } } },
    });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      return reply.code(401).send({ error: 'E-mail ou senha inválidos.' });
    }
    const { passwordHash: _passwordHash, ...safeUser } = user;
    return { token: app.jwt.sign({ sub: user.id }), user: safeUser };
  });

  app.get('/me', { preHandler: authenticate }, async (request) => {
    return prisma.user.findUnique({
      where: { id: request.user.sub },
      select: { id: true, name: true, email: true, memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } } },
    });
  });
}
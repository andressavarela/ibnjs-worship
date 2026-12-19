import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { googleLoginSchema, loginSchema, registerSchema } from '@louveapp/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../lib/auth.js';

const googleClient = new OAuth2Client();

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
    if (!user?.passwordHash || !(await bcrypt.compare(input.password, user.passwordHash))) {
      return reply.code(401).send({ error: 'E-mail ou senha inválidos.' });
    }
    const { passwordHash: _passwordHash, ...safeUser } = user;
    return { token: app.jwt.sign({ sub: user.id }), user: safeUser };
  });

  app.post('/google', async (request, reply) => {
    const input = googleLoginSchema.parse(request.body);
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return reply.code(503).send({ error: 'Login Google não está configurado no servidor.' });

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({ idToken: input.credential, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      return reply.code(401).send({ error: 'Credencial Google inválida ou expirada.' });
    }
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      return reply.code(401).send({ error: 'A conta Google precisa ter um e-mail verificado.' });
    }

    const selectUser = {
      id: true,
      name: true,
      email: true,
      memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } },
    } as const;
    const linkedUser = await prisma.user.findUnique({ where: { googleId: payload.sub }, select: selectUser });
    if (linkedUser) return { token: app.jwt.sign({ sub: linkedUser.id }), user: linkedUser };

    const existingEmail = await prisma.user.findUnique({ where: { email: payload.email } });
    if (existingEmail?.googleId) {
      return reply.code(409).send({ error: 'Este e-mail já está vinculado a outra conta Google.' });
    }
    if (existingEmail) {
      const user = await prisma.user.update({
        where: { id: existingEmail.id },
        data: { googleId: payload.sub },
        select: selectUser,
      });
      return { token: app.jwt.sign({ sub: user.id }), user };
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
    return reply.code(201).send({ token: app.jwt.sign({ sub: user.id }), user });
  });

  app.get('/me', { preHandler: authenticate }, async (request) => {
    return prisma.user.findUnique({
      where: { id: request.user.sub },
      select: { id: true, name: true, email: true, memberships: { select: { ministryId: true, role: true, ministry: { select: { name: true } } } } },
    });
  });
}
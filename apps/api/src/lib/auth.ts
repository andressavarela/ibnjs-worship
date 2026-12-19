import type { FastifyRequest } from 'fastify';
import { verifyGoogleCredential } from './google.js';
import { prisma } from './prisma.js';

export async function authenticate(request: FastifyRequest) {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    throw Object.assign(new Error('Entre novamente com sua conta Google.'), { statusCode: 401 });
  }
  const payload = await verifyGoogleCredential(authorization.slice(7));
  const user = await prisma.user.findUnique({
    where: { googleId: payload.sub },
    select: { id: true },
  });
  if (!user) throw Object.assign(new Error('Conta Google não cadastrada.'), { statusCode: 401 });
  request.authUser = { sub: user.id, email: payload.email };
}

export function isGlobalAdminEmail(email: string): boolean {
  const allowedEmail = (process.env.GLOBAL_ADMIN_EMAIL ?? 'andressaavarela@gmail.com').trim().toLowerCase();
  return email.trim().toLowerCase() === allowedEmail;
}

export async function requireGlobalAdmin(request: FastifyRequest) {
  if (!isGlobalAdminEmail(request.authUser.email)) {
    throw Object.assign(new Error('Acesso exclusivo à administração global.'), { statusCode: 403 });
  }
}

export function ministryIdFrom(request: FastifyRequest): string {
  const ministryId = request.headers['x-ministry-id'];
  if (typeof ministryId !== 'string') {
    throw Object.assign(new Error('Informe o ministério ativo em x-ministry-id.'), { statusCode: 400 });
  }
  return ministryId;
}
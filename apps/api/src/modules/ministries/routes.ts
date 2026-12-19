import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../lib/auth.js';

export async function ministryRoutes(app: FastifyInstance) {
  app.get('/public', async () => {
    return prisma.ministry.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  });

  app.get('/', { preHandler: authenticate }, async (request) => {
    const memberships = await prisma.ministryMembership.findMany({
      where: { userId: request.authUser.sub, status: { not: 'BLOCKED' } },
      select: { role: true, status: true, ministry: { select: { id: true, name: true, slug: true } } },
    });
    return memberships.map(({ ministry, role, status }) => ({ ...ministry, role, status }));
  });
}
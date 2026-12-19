import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../lib/auth.js';

export async function ministryRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: authenticate }, async (request) => {
    const memberships = await prisma.ministryMembership.findMany({
      where: { userId: request.authUser.sub },
      select: { role: true, ministry: { select: { id: true, name: true, slug: true } } },
    });
    return memberships.map(({ ministry, role }) => ({ ...ministry, role }));
  });
}
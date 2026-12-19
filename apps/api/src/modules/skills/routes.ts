import type { FastifyInstance } from 'fastify';
import { createSkillSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, ministryIdFrom } from '../../lib/auth.js';
import { requireMinistry } from '../../middleware/ministry-authorization.js';

export async function skillRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate, requireMinistry('skills:read')] }, async (request) => {
    return prisma.skill.findMany({ where: { ministryId: ministryIdFrom(request) }, orderBy: { name: 'asc' } });
  });

  app.post('/', { preHandler: [authenticate, requireMinistry('skills:write')] }, async (request, reply) => {
    const input = createSkillSchema.parse(request.body);
    const skill = await prisma.skill.create({ data: { ...input, ministryId: ministryIdFrom(request) } });
    return reply.code(201).send(skill);
  });
}
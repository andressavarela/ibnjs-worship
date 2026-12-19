import type { FastifyReply, FastifyRequest } from 'fastify';
import type { MinistryRole } from '@ibnjs-worship/shared';
import { prisma } from '../lib/prisma.js';
import { ministryIdFrom } from '../lib/auth.js';

const rolePermissions: Record<MinistryRole, string[]> = {
  ADMIN: ['*'],
  LEADER: ['events:read', 'events:write', 'members:read', 'members:write', 'skills:read', 'skills:write', 'songs:read', 'songs:write', 'ministries:read'],
  MUSICIAN: ['events:read', 'members:read', 'skills:read', 'songs:read', 'ministries:read'],
  VISITOR: ['events:read', 'songs:read', 'ministries:read'],
};

export function requireMinistry(permission: string) {
  return async function authorizeMinistry(request: FastifyRequest, _reply: FastifyReply) {
    const ministryId = ministryIdFrom(request);
    const membership = await prisma.ministryMembership.findUnique({
      where: { userId_ministryId: { userId: request.authUser.sub, ministryId } },
      select: { role: true },
    });
    const permissions = membership ? rolePermissions[membership.role] : [];
    if (!membership || (!permissions.includes('*') && !permissions.includes(permission))) {
      throw Object.assign(new Error('Acesso negado para este ministério.'), { statusCode: 403 });
    }
  };
}
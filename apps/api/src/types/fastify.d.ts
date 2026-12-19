import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: { sub: string };
    ministryAccess?: { role: import('@ibnjs-worship/shared').MinistryRole; status: import('@ibnjs-worship/shared').MembershipStatus };
  }
}
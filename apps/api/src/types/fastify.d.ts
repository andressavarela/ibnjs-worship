import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: { sub: string; email: string };
    ministryAccess?: { role: import('@ibnjs-worship/shared').MinistryRole; status: import('@ibnjs-worship/shared').MembershipStatus };
  }
}
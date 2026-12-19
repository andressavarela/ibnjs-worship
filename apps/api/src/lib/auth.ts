import type { FastifyReply, FastifyRequest } from 'fastify';

export async function authenticate(request: FastifyRequest, _reply: FastifyReply) {
  await request.jwtVerify();
}

export function ministryIdFrom(request: FastifyRequest): string {
  const ministryId = request.headers['x-ministry-id'];
  if (typeof ministryId !== 'string') {
    throw Object.assign(new Error('Informe o ministério ativo em x-ministry-id.'), { statusCode: 400 });
  }
  return ministryId;
}
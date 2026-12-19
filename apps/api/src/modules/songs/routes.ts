import { basename, extname } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { createSongSchema } from '@ibnjs-worship/shared';
import { prisma } from '../../lib/prisma.js';
import { authenticate, ministryIdFrom } from '../../lib/auth.js';
import { requireMinistry } from '../../middleware/ministry-authorization.js';

export async function songRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [authenticate, requireMinistry('songs:read')] }, async (request) => {
    return prisma.song.findMany({
      where: { ministryId: ministryIdFrom(request) },
      include: { links: true, scoreFile: { select: { id: true, fileName: true, contentType: true } } },
      orderBy: { title: 'asc' },
    });
  });

  app.post('/', { preHandler: [authenticate, requireMinistry('songs:write')] }, async (request, reply) => {
    let input: ReturnType<typeof createSongSchema.parse>;
    let attachment: { fileName: string; contentType: string; data: Buffer } | undefined;
    if (request.isMultipart()) {
      const fields: Record<string, string> = {};
      for await (const part of request.parts()) {
        if (part.type === 'file') {
          if (!part.filename) {
            await part.toBuffer();
            continue;
          }
          if (part.fieldname !== 'scoreFile' || attachment) return reply.code(400).send({ error: 'Envie somente um arquivo de cifra ou partitura.' });
          const extension = extname(part.filename).toLowerCase();
          const allowedTypes: Record<string, string> = {
            '.pdf': 'application/pdf',
            '.doc': 'application/msword',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          };
          const expectedType = allowedTypes[extension];
          if (!expectedType || part.mimetype !== expectedType) {
            return reply.code(400).send({ error: 'O arquivo precisa ser PDF, DOC ou DOCX válido.' });
          }
          const data = await part.toBuffer();
          const isPdf = extension === '.pdf' && data.subarray(0, 5).toString() === '%PDF-';
          const isDocx = extension === '.docx' && data.subarray(0, 2).toString() === 'PK';
          const isDoc = extension === '.doc' && data.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
          if (!isPdf && !isDocx && !isDoc) return reply.code(400).send({ error: 'O conteúdo do arquivo não corresponde ao formato informado.' });
          attachment = {
            fileName: basename(part.filename).replace(/[\\/\r\n"]/g, '_').slice(0, 180),
            contentType: expectedType,
            data,
          };
        } else {
          fields[part.fieldname] = String(part.value);
        }
      }
      for (const field of ['artist', 'scoreUrl']) {
        if (fields[field] === '') delete fields[field];
      }
      input = createSongSchema.parse(fields);
    } else {
      input = createSongSchema.parse(request.body);
    }
    if (attachment && input.scoreUrl) return reply.code(400).send({ error: 'Use um link ou um arquivo para a cifra/partitura, não ambos.' });

    const fileData = attachment ? new Uint8Array(attachment.data.byteLength) : undefined;
    if (attachment && fileData) fileData.set(attachment.data);
    const links = [...input.links];
    if (input.referenceUrl) {
      const hostname = new URL(input.referenceUrl).hostname.toLowerCase();
      links.push({ type: hostname.includes('spotify') ? 'AUDIO' : 'VIDEO', url: input.referenceUrl, label: hostname.includes('spotify') ? 'Spotify' : 'YouTube' });
    }
    if (input.scoreUrl) links.push({ type: 'CHORDS', url: input.scoreUrl, label: 'Cifra/partitura' });

    const song = await prisma.song.create({
      data: {
        ministryId: ministryIdFrom(request),
        title: input.title,
        artist: input.artist,
        key: input.key,
        bpm: input.bpm,
        durationSeconds: input.durationSeconds,
        tags: input.tags,
        links: { create: links },
        ...(attachment ? {
          scoreFile: {
            create: { fileName: attachment.fileName, contentType: attachment.contentType, fileData: fileData! },
          },
        } : {}),
      },
      include: { links: true, scoreFile: { select: { id: true, fileName: true, contentType: true } } },
    });
    return reply.code(201).send(song);
  });

  app.get<{ Params: { songId: string } }>('/:songId/score-file', { preHandler: [authenticate, requireMinistry('songs:read')] }, async (request, reply) => {
    const attachment = await prisma.songFile.findFirst({
      where: { songId: request.params.songId, song: { ministryId: ministryIdFrom(request) } },
    });
    if (!attachment) return reply.code(404).send({ error: 'Arquivo de cifra/partitura não encontrado.' });
    const safeName = encodeURIComponent(attachment.fileName).replace(/['()]/g, escape);
    return reply
      .type(attachment.contentType)
      .header('Content-Disposition', `attachment; filename*=UTF-8''${safeName}`)
      .send(Buffer.from(attachment.fileData));
  });
}
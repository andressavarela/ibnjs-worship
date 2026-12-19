import { basename, extname } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { createSongSchema, songLibrarySchema } from '@ibnjs-worship/shared';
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
      for (const field of ['artist', 'scoreUrl', 'youtubeUrl', 'spotifyUrl']) {
        if (fields[field] === '') delete fields[field];
      }
      for (const field of ['tags', 'links']) {
        if (fields[field]) fields[field] = JSON.parse(fields[field]) as never;
      }
      for (const field of ['bpm', 'durationSeconds']) {
        if (fields[field]) fields[field] = Number(fields[field]) as never;
      }
      input = createSongSchema.parse(fields);
    } else {
      input = createSongSchema.parse(request.body);
    }
    if (attachment && input.scoreUrl) return reply.code(400).send({ error: 'Use um link ou um arquivo para a cifra/partitura, não ambos.' });

    const fileData = attachment ? new Uint8Array(attachment.data.byteLength) : undefined;
    if (attachment && fileData) fileData.set(attachment.data);
    const links = [...input.links];
    if (input.youtubeUrl) links.push({ type: 'VIDEO', url: input.youtubeUrl, label: 'YouTube' });
    if (input.spotifyUrl) links.push({ type: 'AUDIO', url: input.spotifyUrl, label: 'Spotify' });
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

  app.post('/import', { preHandler: [authenticate, requireMinistry('songs:write')] }, async (request, reply) => {
    const library = songLibrarySchema.parse(request.body);
    if (library.songs.length !== 1) return reply.code(400).send({ error: 'Envie uma música por requisição de importação.' });
    const input = library.songs[0];
    const ministryId = ministryIdFrom(request);
    let scoreFile: { fileName: string; contentType: string; fileData: Uint8Array<ArrayBuffer> } | undefined;
    if (input.scoreFile) {
      const fileData = Buffer.from(input.scoreFile.dataBase64, 'base64');
      if (fileData.byteLength > 3 * 1024 * 1024) return reply.code(400).send({ error: 'O arquivo importado excede 3 MB.' });
      const extension = extname(input.scoreFile.fileName).toLowerCase();
      const isPdf = input.scoreFile.contentType === 'application/pdf' && extension === '.pdf' && fileData.subarray(0, 5).toString() === '%PDF-';
      const isDoc = input.scoreFile.contentType === 'application/msword' && extension === '.doc' && fileData.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
      const isDocx = input.scoreFile.contentType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' && extension === '.docx' && fileData.subarray(0, 2).toString() === 'PK';
      if (!isPdf && !isDoc && !isDocx) return reply.code(400).send({ error: 'O arquivo do repertório não corresponde ao formato PDF, DOC ou DOCX.' });
      const ownedBuffer = new Uint8Array(new ArrayBuffer(fileData.byteLength));
      ownedBuffer.set(fileData);
      scoreFile = { fileName: input.scoreFile.fileName, contentType: input.scoreFile.contentType, fileData: ownedBuffer };
    }

    const song = await prisma.song.create({
      data: {
        ministryId,
        title: input.title,
        artist: input.artist,
        key: input.key,
        bpm: input.bpm,
        durationSeconds: input.durationSeconds,
        tags: input.tags,
        links: { create: input.links },
        ...(scoreFile ? { scoreFile: { create: scoreFile } } : {}),
      },
      include: { links: true, scoreFile: { select: { id: true, fileName: true, contentType: true } } },
    });
    return reply.code(201).send(song);
  });

  app.get<{ Params: { songId: string } }>('/export/:songId', { preHandler: [authenticate, requireMinistry('songs:read')] }, async (request, reply) => {
    const song = await prisma.song.findFirst({
      where: { id: request.params.songId, ministryId: ministryIdFrom(request) },
      include: { links: true, scoreFile: true },
    });
    if (!song) return reply.code(404).send({ error: 'Música não encontrada nesta equipe.' });
    return {
      title: song.title,
      ...(song.artist ? { artist: song.artist } : {}),
      ...(song.key ? { key: song.key } : {}),
      ...(song.bpm ? { bpm: song.bpm } : {}),
      ...(song.durationSeconds ? { durationSeconds: song.durationSeconds } : {}),
      tags: song.tags,
      links: song.links.map(({ type, url, label }) => ({ type, url, ...(label ? { label } : {}) })),
      ...(song.scoreFile ? {
        scoreFile: {
          fileName: song.scoreFile.fileName,
          contentType: song.scoreFile.contentType,
          dataBase64: Buffer.from(song.scoreFile.fileData).toString('base64'),
        },
      } : {}),
    };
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
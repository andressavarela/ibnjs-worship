import { z } from 'zod';

export const ministryRoleSchema = z.enum(['ADMIN', 'LEADER', 'MUSICIAN', 'VISITOR', 'READ_ONLY']);
export const membershipStatusSchema = z.enum(['PENDING', 'ACTIVE', 'BLOCKED']);
export const assignmentStatusSchema = z.enum(['CONFIRMED', 'PENDING', 'DECLINED']);
export const eventStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']);
export const songLinkTypeSchema = z.enum(['CHORDS', 'LYRICS', 'VIDEO', 'AUDIO', 'OTHER']);

export const googleLoginSchema = z.object({
  credential: z.string().min(1).max(8192),
  ministryId: z.string().uuid().optional(),
  ministryName: z.string().trim().min(2).max(100).optional(),
}).refine((value) => !(value.ministryId && value.ministryName), {
  message: 'Informe uma equipe existente ou um nome de nova equipe, não ambos.',
});

export const membershipAccessSchema = z.object({
  action: z.enum(['APPROVE', 'BLOCK']),
  role: ministryRoleSchema.optional(),
});

export const createMemberSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  role: ministryRoleSchema.default('MUSICIAN'),
  skillIds: z.array(z.string().uuid()).default([]),
});

export const createSkillSchema = z.object({ name: z.string().trim().min(2).max(80) });

export const createSongSchema = z.object({
  title: z.string().trim().min(1).max(160),
  referenceUrl: z.string().url().max(2048).refine((value) => {
    const host = new URL(value).hostname.toLowerCase();
    return host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'spotify.com' || host.endsWith('.spotify.com');
  }, 'A referência deve ser um link do YouTube ou Spotify.').optional(),
  scoreUrl: z.string().url().max(2048).optional(),
  artist: z.string().trim().max(120).optional(),
  key: z.string().trim().max(8).optional(),
  bpm: z.number().int().min(20).max(300).optional(),
  durationSeconds: z.number().int().min(1).max(7200).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  links: z.array(z.object({
    type: songLinkTypeSchema,
    url: z.string().url().max(2048),
    label: z.string().trim().max(100).optional(),
  })).max(20).default([]),
});

export const createEventSchema = z.object({
  title: z.string().trim().min(2).max(160),
  startsAt: z.string().datetime(),
  location: z.string().trim().max(160).optional(),
  status: eventStatusSchema.default('DRAFT'),
});

export type MinistryRole = z.infer<typeof ministryRoleSchema>;
export type MembershipStatus = z.infer<typeof membershipStatusSchema>;
export type AssignmentStatus = z.infer<typeof assignmentStatusSchema>;
export type EventStatus = z.infer<typeof eventStatusSchema>;
export type SongLinkType = z.infer<typeof songLinkTypeSchema>;
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;
export type MembershipAccessInput = z.infer<typeof membershipAccessSchema>;
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type CreateSkillInput = z.infer<typeof createSkillSchema>;
export type CreateSongInput = z.infer<typeof createSongSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
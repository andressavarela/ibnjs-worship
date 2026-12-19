import { z } from 'zod';

export const ministryRoleSchema = z.enum(['ADMIN', 'LEADER', 'MUSICIAN', 'VISITOR']);
export const assignmentStatusSchema = z.enum(['CONFIRMED', 'PENDING', 'DECLINED']);
export const eventStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']);
export const songLinkTypeSchema = z.enum(['CHORDS', 'LYRICS', 'VIDEO', 'AUDIO', 'OTHER']);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  ministryName: z.string().trim().min(2).max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

export const googleLoginSchema = z.object({
  credential: z.string().min(1).max(8192),
  ministryName: z.string().trim().min(2).max(100).optional(),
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
export type AssignmentStatus = z.infer<typeof assignmentStatusSchema>;
export type EventStatus = z.infer<typeof eventStatusSchema>;
export type SongLinkType = z.infer<typeof songLinkTypeSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type CreateSkillInput = z.infer<typeof createSkillSchema>;
export type CreateSongInput = z.infer<typeof createSongSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
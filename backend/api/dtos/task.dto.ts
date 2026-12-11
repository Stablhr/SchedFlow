import {z} from 'zod';
import {fromDateOnly, toDateOnly} from '../utils/dateOnly';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid id')
  .transform((s) => s.toLowerCase());

// Round-trip check rejects impossible dates like 2026-02-30.
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => !Number.isNaN(fromDateOnly(s).getTime()) && toDateOnly(fromDateOnly(s)) === s, 'Invalid date');

export const createTaskDto = z.object({
  boardId: objectId,
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(''),
  assigneeId: objectId,
  dueDate: dateOnly,
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  checklist: z.array(z.object({text: z.string().trim().min(1).max(200)})).max(20).default([]),
  attachmentRequired: z.boolean().default(false)
});

export const createOwnTaskDto = createTaskDto.omit({assigneeId: true}).strict();

export const updateTaskDto = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
    dueDate: dateOnly,
    priority: z.enum(['low', 'medium', 'high']),
    checklist: z.array(z.object({text: z.string().trim().min(1).max(200), done: z.boolean().optional()})).max(20),
    attachmentRequired: z.boolean()
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field');

export const setStatusDto = z
  .object({
    status: z.enum(['not_started', 'in_progress', 'blocked']),
    blockedReason: z.string().trim().min(1).max(300).optional()
  })
  .refine((v) => (v.status === 'blocked') === (v.blockedReason !== undefined), 'blockedReason is required when blocked, and only then');

export const tickChecklistDto = z.object({done: z.boolean()});

export const reassignTaskDto = z.object({assigneeId: objectId});

export const listTasksQueryDto = z.object({boardId: objectId});

export type UpdateTaskInput = z.infer<typeof updateTaskDto>;
export type SetStatusInput = z.infer<typeof setStatusDto>;
export type CreateTaskInput = z.infer<typeof createTaskDto>;

export const reviewDto = z
  .object({decision: z.enum(['verified', 'sent_back']), note: z.string().trim().max(1000).optional()})
  .strict()
  .refine((v) => v.decision !== 'sent_back' || !!v.note, {message: 'Say what needs to change', path: ['note']});

export type ReviewInput = z.infer<typeof reviewDto>;

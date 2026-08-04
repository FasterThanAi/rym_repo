import { z } from 'zod';

export const createSummarySchema = z.object({
  rawNotes: z
    .string()
    .min(50, 'Add a bit more detail — at least 50 characters.')
    .max(20000, 'That\'s too long — keep notes under 20,000 characters.'),
  title: z.string().trim().max(200).optional(),
  sourceUrl: z.string().optional().default(''),
  sourceType: z.enum(['selection', 'manual', 'file']).optional().default('manual'),
});

export const listSummariesQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(50).optional().default(10),
});

export const toggleActionItemSchema = z.object({
  done: z.boolean(),
});

export const idParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id'),
});

export const actionItemParamSchema = idParamSchema.extend({
  index: z.coerce.number().int().nonnegative(),
});

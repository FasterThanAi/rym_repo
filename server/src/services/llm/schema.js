import { z } from 'zod';

/** JSON schema handed to Gemini so it returns exactly this shape. */
export const SUMMARY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    keyDecisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actionItems: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          task: { type: 'STRING' },
          owner: { type: 'STRING' },
          dueDate: { type: 'STRING' },
          priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
        },
        required: ['task', 'owner', 'dueDate', 'priority'],
        propertyOrdering: ['task', 'owner', 'dueDate', 'priority'],
      },
    },
  },
  required: ['summary', 'keyDecisions', 'actionItems'],
  propertyOrdering: ['summary', 'keyDecisions', 'actionItems'],
};

/** Re-validates the model's JSON output against SUMMARY_SCHEMA; the model can still get this wrong. */
export const summaryOutputSchema = z.object({
  summary: z.string().min(1),
  keyDecisions: z.array(z.string()),
  actionItems: z.array(
    z.object({
      task: z.string().min(1),
      owner: z.string(),
      dueDate: z.string(),
      priority: z.enum(['high', 'medium', 'low']),
    }),
  ),
});

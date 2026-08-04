import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getProvider } from '../services/llm/index.js';

/**
 * TEMPORARY — proves the error-handling pipeline and LLM integration work
 * end to end before the DB/CRUD layer exists. Removed in Phase 3.
 */
export const debugRouter = Router();


debugRouter.get('/boom', () => {
  throw new Error('Deliberate test error from /api/debug/boom');
});

debugRouter.post(
  '/summarize',
  asyncHandler(async (req, res) => {
    const { rawNotes, title } = req.body ?? {};
    if (!rawNotes || typeof rawNotes !== 'string' || rawNotes.length < 50) {
      return res.status(422).json({
        success: false,
        error: { code: 'NOTES_TOO_SHORT', message: 'rawNotes must be at least 50 characters.' },
      });
    }
    const result = await getProvider().summarize({ rawNotes, title });
    res.json({ success: true, data: result });
  }),
);

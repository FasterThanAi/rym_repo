import { Router } from 'express';

/**
 * TEMPORARY — proves the error-handling pipeline works end to end.
 * Removed in Phase 3 once real routes exist. Do not ship this.
 */
export const debugRouter = Router();

debugRouter.get('/boom', () => {
  throw new Error('Deliberate test error from /api/debug/boom');
});

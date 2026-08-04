import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Limits how often a single device can trigger a summarize (LLM-backed,
 * costs real quota) call. Reads are unlimited — history/search never hit
 * this. Keyed on deviceId rather than IP so the limit is meaningful behind
 * a shared proxy/NAT.
 */
export const createSummaryRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.deviceId ?? req.ip,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many summaries requested. Try again in a few minutes.',
        requestId: req.id,
      },
    });
  },
});

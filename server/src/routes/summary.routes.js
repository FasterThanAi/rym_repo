import { Router } from 'express';
import { deviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { createSummaryRateLimit } from '../middleware/rateLimit.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as controller from '../controllers/summary.controller.js';
import {
  createSummarySchema,
  listSummariesQuerySchema,
  toggleActionItemSchema,
  idParamSchema,
  actionItemParamSchema,
} from '../validators/summary.validator.js';

export const summaryRouter = Router();

summaryRouter.use(deviceId);

summaryRouter.post(
  '/',
  createSummaryRateLimit,
  validate(createSummarySchema, 'body'),
  asyncHandler(controller.create),
);

summaryRouter.post(
  '/stream',
  createSummaryRateLimit,
  validate(createSummarySchema, 'body'),
  asyncHandler(controller.streamSummary),
);

summaryRouter.get(
  '/',
  validate(listSummariesQuerySchema, 'query'),
  asyncHandler(controller.list),
);

summaryRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(controller.getById),
);

summaryRouter.get(
  '/:id/export',
  validate(idParamSchema, 'params'),
  asyncHandler(controller.exportPdf),
);

summaryRouter.patch(
  '/:id/action-items/:index',
  validate(actionItemParamSchema, 'params'),
  validate(toggleActionItemSchema, 'body'),
  asyncHandler(controller.toggleActionItem),
);

summaryRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(controller.remove),
);

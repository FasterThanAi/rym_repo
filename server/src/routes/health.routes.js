import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const healthRouter = Router();

healthRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        db: getDbStatus(),
        uptime: process.uptime(),
        version: process.env.npm_package_version ?? '0.1.0',
      },
    });
  }),
);

import { AppError } from '../utils/AppError.js';

/** Catches requests to unmapped routes and forwards a typed 404. */
export function notFound(req, res, next) {
  next(AppError.notFound('ROUTE_NOT_FOUND', `No route for ${req.method} ${req.originalUrl}`));
}

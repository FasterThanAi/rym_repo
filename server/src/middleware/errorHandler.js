import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

/**
 * Single central error handler. Every thrown/forwarded error passes through
 * here and comes out as: { success: false, error: { code, message, details?, requestId } }
 * Never leaks a stack trace in production.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const requestId = req.id;
  const log = req.log ?? console;

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details;

  if (err instanceof ZodError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'One or more fields are invalid.';
    details = { fieldErrors: err.flatten().fieldErrors };
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 404;
    code = 'NOT_FOUND';
    message = 'Resource not found.';
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'One or more fields are invalid.';
    details = { fieldErrors: Object.fromEntries(
      Object.entries(err.errors).map(([k, v]) => [k, v.message]),
    ) };
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else {
    log.error?.({ err, requestId }, 'unhandled error') ?? console.error(err);
  }

  if (statusCode >= 500) {
    log.error?.({ err, requestId }, message) ?? console.error(err);
  }

  const body = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      requestId,
    },
  };

  // Never leak stack traces or internal details in production.
  if (env.NODE_ENV === 'production' && statusCode >= 500) {
    body.error.details = undefined;
  }

  res.status(statusCode).json(body);
}

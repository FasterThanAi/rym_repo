import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

/**
 * validate(schema, source) parses req[source] with the given zod schema and
 * REPLACES req[source] with the parsed result, so defaults/coercions applied
 * by the schema are what the rest of the app sees.
 *
 * Special-cases the rawNotes-too-short error into a distinct NOTES_TOO_SHORT
 * code, since the extension shows dedicated copy for that one case; every
 * other validation failure falls through to the generic ZodError handling
 * in errorHandler.js.
 *
 * @param {import('zod').ZodSchema} schema
 * @param {'body'|'query'|'params'} [source]
 */
export function validate(schema, source = 'body') {
  return function validateMiddleware(req, res, next) {
    try {
      req[source] = schema.parse(req[source]);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const rawNotesTooShort = err.issues.find(
          (issue) => issue.path.join('.') === 'rawNotes' && issue.code === 'too_small',
        );
        if (rawNotesTooShort) {
          return next(AppError.unprocessable('NOTES_TOO_SHORT', rawNotesTooShort.message));
        }
        const rawNotesTooLong = err.issues.find(
          (issue) => issue.path.join('.') === 'rawNotes' && issue.code === 'too_big',
        );
        if (rawNotesTooLong) {
          return next(AppError.payloadTooLarge('NOTES_TOO_LONG', rawNotesTooLong.message));
        }
      }
      next(err);
    }
  };
}

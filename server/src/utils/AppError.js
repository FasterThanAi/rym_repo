/**
 * Typed application error carrying an HTTP status, a machine-readable code,
 * and optional structured details. Thrown anywhere in the app and caught by
 * the central error handler middleware.
 */
export class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} code - SCREAMING_SNAKE machine-readable error code
   * @param {string} message - human-readable message safe to show a client
   * @param {unknown} [details]
   */
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }

  static badRequest(code, message, details) {
    return new AppError(400, code, message, details);
  }

  static notFound(code = 'NOT_FOUND', message = 'Resource not found', details) {
    return new AppError(404, code, message, details);
  }

  static unprocessable(code, message, details) {
    return new AppError(422, code, message, details);
  }

  static tooManyRequests(code = 'RATE_LIMITED', message = 'Too many requests', details) {
    return new AppError(429, code, message, details);
  }

  static payloadTooLarge(code, message, details) {
    return new AppError(413, code, message, details);
  }

  static internal(code = 'INTERNAL_ERROR', message = 'Something went wrong', details) {
    return new AppError(500, code, message, details);
  }

  static serviceUnavailable(code, message, details) {
    return new AppError(503, code, message, details);
  }
}

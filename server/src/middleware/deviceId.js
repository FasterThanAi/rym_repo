import { AppError } from '../utils/AppError.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads the x-device-id header (a client-generated UUID, no auth involved)
 * and sets req.deviceId. Every summary is scoped to this id so one user's
 * history never leaks to another's, without requiring real accounts.
 */
export function deviceId(req, res, next) {
  const value = req.header('x-device-id');
  if (!value || !UUID_RE.test(value)) {
    return next(
      AppError.badRequest('DEVICE_ID_REQUIRED', 'Missing or invalid x-device-id header.'),
    );
  }
  req.deviceId = value;
  next();
}

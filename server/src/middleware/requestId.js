import { randomUUID } from 'node:crypto';

/** Attaches a unique req.id to every request, used for logging and error correlation. */
export function requestId(req, res, next) {
  req.id = randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
}

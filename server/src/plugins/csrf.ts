import type { FastifyInstance } from 'fastify';
import { AppError } from '../lib/errors.js';

export const CSRF_HEADER = 'x-requested-by';
export const CSRF_HEADER_VALUE = 'stride-admin';

/**
 * Safe methods need no header. OPTIONS is exempt because a CORS preflight never
 * carries custom headers; requiring it there would break every cross-origin
 * request before the browser sends the real one.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cheap CSRF defence on top of SameSite=Lax: a cross-site form/fetch cannot set
 * a custom header, so any state-changing request without it is rejected.
 * Enforced globally; no route may opt out.
 */
export function registerCsrfProtection(app: FastifyInstance): void {
  app.addHook('onRequest', async (request) => {
    if (SAFE_METHODS.has(request.method)) {
      return;
    }

    if (request.headers[CSRF_HEADER] !== CSRF_HEADER_VALUE) {
      throw new AppError(
        403,
        'CSRF',
        `Missing or invalid ${CSRF_HEADER} header. Expected "${CSRF_HEADER_VALUE}".`,
      );
    }
  });
}

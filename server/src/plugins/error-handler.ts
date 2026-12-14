import type { FastifyError, FastifyInstance } from 'fastify';
import type { Env } from '../config/env.js';
import { AppError, errorEnvelope, formatZodIssues, isZodError } from '../lib/errors.js';

const STATUS_TO_CODE: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  408: 'REQUEST_TIMEOUT',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'RATE_LIMITED',
};

/**
 * Single place that decides what a client sees when something fails, so every
 * error leaves the API as {"error":{"code","message","details"?}}.
 */
export function registerErrorHandler(app: FastifyInstance, env: Env): void {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (isZodError(error)) {
      request.log.info('request failed validation');
      return reply.status(400).send(
        errorEnvelope({
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: formatZodIssues(error),
        }),
      );
    }

    if (error instanceof AppError) {
      const logPayload = { err: error, statusCode: error.statusCode, code: error.code };
      if (error.statusCode >= 500) {
        request.log.error(logPayload, 'request failed');
      } else {
        request.log.warn(logPayload, 'request rejected');
      }
      if (error.headers) {
        reply.headers(error.headers);
      }
      return reply.status(error.statusCode).send(
        errorEnvelope({
          code: error.code,
          message: error.message,
          details: error.details,
        }),
      );
    }

    const statusCode = error.statusCode ?? 500;

    if (statusCode >= 500) {
      request.log.error({ err: error }, 'unhandled error');
      // Never leak stack traces or internals to production clients.
      const details =
        env.NODE_ENV === 'production'
          ? undefined
          : { message: error.message, stack: error.stack };
      return reply.status(500).send(
        errorEnvelope({
          code: 'INTERNAL',
          message: 'Internal server error',
          details,
        }),
      );
    }

    request.log.warn({ err: error }, 'request rejected');
    return reply.status(statusCode).send(
      errorEnvelope({
        code: STATUS_TO_CODE[statusCode] ?? 'CLIENT_ERROR',
        message: error.message,
      }),
    );
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.status(404).send(
      errorEnvelope({
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} not found`,
      }),
    );
  });
}

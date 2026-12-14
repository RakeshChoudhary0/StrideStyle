import { ZodError } from 'zod';

/** The one error shape every failure leaves the API in. */
export interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function errorEnvelope(options: {
  code: string;
  message: string;
  details?: unknown;
}): ErrorBody {
  const { code, message, details } = options;
  return details === undefined ? { error: { code, message } } : { error: { code, message, details } };
}

/**
 * Errors we raise on purpose. Anything else reaching the error handler is a bug
 * and is reported as a generic 500.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;
  /** Response headers the error needs, e.g. Retry-After on a 429. */
  readonly headers?: Record<string, string>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown,
    headers?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
}

export function isZodError(error: unknown): error is ZodError {
  return (
    error instanceof ZodError ||
    (error instanceof Error &&
      error.name === 'ZodError' &&
      Array.isArray((error as ZodError).issues))
  );
}

/** Flattens Zod issues into `field path -> message` pairs for clients. */
export function formatZodIssues(error: ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.') || '(root)',
    message: issue.message,
  }));
}

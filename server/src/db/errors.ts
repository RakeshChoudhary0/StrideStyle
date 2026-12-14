/**
 * Drizzle wraps driver errors in DrizzleQueryError with the PostgresError as
 * `cause`, so unwrap before inspecting SQLSTATE.
 */
export function postgresErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  const cause = (error as { cause?: unknown }).cause;
  const source = typeof cause === 'object' && cause !== null ? cause : error;
  const code = (source as { code?: unknown }).code;

  return typeof code === 'string' ? code : undefined;
}

/** SQLSTATE 23505 = unique_violation. */
export function isUniqueViolation(error: unknown): boolean {
  return postgresErrorCode(error) === '23505';
}

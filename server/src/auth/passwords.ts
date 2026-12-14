import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

/** Enforced when a password is chosen (change/reset). Login never length-checks. */
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 200;

/**
 * Argon2id with the library defaults (m=19 MiB, t=2, p=1). @node-rs/argon2
 * documents Argon2id as its default algorithm; its `Algorithm` enum is an
 * ambient const enum, which `verbatimModuleSyntax` forbids referencing, so the
 * default is relied on and pinned by the `$argon2id$` hash-prefix assertion in
 * tests/auth.test.ts. Rotation policy: encoded hashes carry their own
 * parameters, so a future parameter change only affects new passwords.
 */
export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

/**
 * Never throws for a malformed/unknown hash: an unreadable stored hash is a
 * failed login, not a 500.
 */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Burns the same argon2 work as a real verification for unknown emails and
 * inactive accounts, so response time does not reveal whether an email is
 * registered. Computed once, lazily; never compared against anything.
 */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= hashPassword(randomBytes(32).toString('hex'));
  await verifyPassword(await dummyHash, password);
}

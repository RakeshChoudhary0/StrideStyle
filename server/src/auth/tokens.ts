import { createHash, randomBytes } from 'node:crypto';

/**
 * Opaque bearer secrets (session ids, password reset tokens) live only in the
 * client's cookie/mail. The database stores `sha256(secret)`, so a database
 * dump cannot be replayed. SHA-256 (not argon2) is deliberate: these are 32
 * random bytes, so there is no low-entropy guess to slow down.
 */
export const TOKEN_BYTES = 32;

export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

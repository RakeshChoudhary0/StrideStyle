/**
 * Outbound mail boundary. The API only ever depends on this interface, so a
 * real provider (SMTP, SES, ...) can be injected at buildApp without touching
 * the auth service.
 */
export interface PasswordResetEmail {
  to: string;
  resetUrl: string;
  expiresAt: Date;
}

export interface Mailer {
  sendPasswordReset(email: PasswordResetEmail): Promise<void>;
}

/**
 * Development driver: writes the reset link to the log instead of sending it.
 * The link contains a live single-use token, so this driver must never be the
 * production default (see createUnconfiguredMailer).
 */
export function createConsoleMailer(log: (message: string) => void): Mailer {
  return {
    async sendPasswordReset({ to, resetUrl, expiresAt }) {
      log(
        `[mailer:console] password reset for ${to}: ${resetUrl} (valid until ${expiresAt.toISOString()})`,
      );
    },
  };
}

export class MailerNotConfiguredError extends Error {
  constructor() {
    super(
      'No mailer configured. Inject a real Mailer via buildApp; the console driver is development/test only.',
    );
    this.name = 'MailerNotConfiguredError';
  }
}

/**
 * Production default until a real transport is wired in. Failing inside the
 * mailer (rather than logging the link) keeps live reset tokens out of
 * production logs; the failure is logged by the forgot-password route.
 */
export function createUnconfiguredMailer(): Mailer {
  return {
    async sendPasswordReset() {
      throw new MailerNotConfiguredError();
    },
  };
}

import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  MailDeliveryError,
  changePassword,
  login,
  logout,
  requestPasswordReset,
  resetPassword,
  toAdminUser,
  updateProfile,
  type AdminUser,
} from '../auth/auth.service.js';
import type { Mailer } from '../auth/mailer.js';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../auth/passwords.js';
import { SESSION_COOKIE, sessionCookieOptions } from '../auth/session.service.js';
import type { AppDatabase } from '../db/types.js';
import { AppError } from '../lib/errors.js';

export interface AuthRoutesOptions {
  db: AppDatabase;
  mailer: Mailer;
  /** Dashboard origin used to build the reset link (env.FRONTEND_URL). */
  dashboardUrl: string;
  cookieSecure: boolean;
}

/**
 * Identical for every request, existing address or not. The frontend contract
 * only requires a `message` field.
 */
const RESET_REQUEST_MESSAGE =
  'If an account exists for that email, a password reset link has been sent.';

const emailSchema = z.string().trim().min(1).max(320).email();

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  rememberMe: z.boolean().default(false),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  // The UI still validates 6; Task 5 aligns it with this server-side minimum.
  newPassword: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
});

const forgotPasswordSchema = z.object({ email: emailSchema });

const resetPasswordSchema = z.object({
  token: z.string().trim().min(1).max(200),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
});

/** Routes are only reached behind requireAuth, so auth must be present here. */
function currentAdmin(request: FastifyRequest): { admin: AdminUser; sessionId: string } {
  const auth = request.auth;
  if (!auth) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
  return { admin: toAdminUser(auth.admin), sessionId: auth.sessionId };
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (app, options) => {
  app.post('/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);

    const result = await login(options.db, {
      email: body.email,
      password: body.password,
      rememberMe: body.rememberMe,
      ip: request.ip,
    });

    reply.setCookie(
      SESSION_COOKIE,
      result.token,
      sessionCookieOptions(options.cookieSecure, result.expiresAt),
    );

    return reply.send(result.admin);
  });

  // Idempotent and unauthenticated by design: logging out of a stale cookie
  // must still clear it.
  app.post('/logout', async (request, reply) => {
    await logout(options.db, request.cookies?.[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.get('/me', { preHandler: app.requireAuth }, async (request, reply) => {
    const { admin } = currentAdmin(request);
    return reply.send(admin);
  });

  app.patch('/profile', { preHandler: app.requireAuth }, async (request, reply) => {
    const { admin } = currentAdmin(request);
    const body = profileSchema.parse(request.body);

    const updated = await updateProfile(options.db, {
      adminId: admin.id,
      name: body.name,
      email: body.email,
    });

    return reply.send(updated);
  });

  app.post('/change-password', { preHandler: app.requireAuth }, async (request, reply) => {
    const { admin, sessionId } = currentAdmin(request);
    const body = changePasswordSchema.parse(request.body);

    await changePassword(options.db, {
      adminId: admin.id,
      sessionId,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });

    return reply.status(204).send();
  });

  app.post('/forgot-password', async (request, reply) => {
    const body = forgotPasswordSchema.parse(request.body);
    const base = new URL('/reset-password', options.dashboardUrl);

    try {
      await requestPasswordReset(options.db, options.mailer, {
        email: body.email,
        buildResetUrl: (token) => {
          const url = new URL(base);
          url.searchParams.set('token', token);
          return url.toString();
        },
      });
    } catch (error) {
      if (error instanceof MailDeliveryError) {
        // Never let a transport failure change the response (or reveal that
        // the address exists), but do not drop it silently either.
        request.log.error({ err: error }, 'password reset email failed to send');
      } else {
        throw error;
      }
    }

    return reply.send({ message: RESET_REQUEST_MESSAGE });
  });

  app.post('/reset-password', async (request, reply) => {
    const body = resetPasswordSchema.parse(request.body);

    await resetPassword(options.db, {
      token: body.token,
      newPassword: body.newPassword,
    });

    // Every session is revoked server-side; drop the now-dead cookie too.
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });
};

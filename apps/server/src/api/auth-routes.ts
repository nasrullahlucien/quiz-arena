import type { FastifyInstance } from 'fastify';
import { loginSchema } from '@quiz-arena/shared';
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from '../auth/crypto.js';
import { primaryRoleOf, requireAuth } from '../auth/rbac.js';
import { arenaStore } from '../infrastructure/store/local-store.js';

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const { email, password } = parsed.data;
    const user = arenaStore.getUserByEmail(email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return reply.code(401).send({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (!user.isActive) {
      return reply.code(403).send({
        error: 'ACCOUNT_DISABLED',
        message: 'This account has been deactivated',
      });
    }

    user.lastLoginAt = new Date().toISOString();
    arenaStore.save();

    const token = signSessionToken({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
    });

    const isCrossSiteProd =
      process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true';

    reply.setCookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: isCrossSiteProd ? 'none' : 'lax',
      secure: isCrossSiteProd,
      path: '/',
      maxAge: 60 * 60 * 12,
    });

    arenaStore.appendAudit({
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'AUTH_LOGIN',
      entityType: 'user',
      entityId: user.id,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roles: user.roles,
      },
      token,
    };
  });

  app.post('/api/auth/logout', async (_request, reply) => {
    const isCrossSiteProd =
      process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true';
    reply.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      sameSite: isCrossSiteProd ? 'none' : 'lax',
      secure: isCrossSiteProd,
    });
    return { ok: true };
  });

  app.get('/api/auth/me', { preHandler: [requireAuth] }, async (request) => {
    const u = request.staffUser!;
    return {
      user: {
        id: u.sub,
        email: u.email,
        fullName: u.fullName,
        roles: u.roles,
      },
    };
  });
}

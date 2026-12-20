import type { FastifyReply, FastifyRequest } from 'fastify';
import type { RoleCode } from '@quiz-arena/shared';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type SessionPayload,
} from './crypto.js';
import { arenaStore } from '../infrastructure/store/local-store.js';

declare module 'fastify' {
  interface FastifyRequest {
    staffUser?: SessionPayload;
  }
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const cookieToken = request.cookies?.[SESSION_COOKIE_NAME];
  const authHeader = request.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const token = cookieToken ?? bearerToken;

  if (!token) {
    reply.code(401).send({
      error: 'UNAUTHORIZED',
      message: 'Authentication required',
    });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    reply.code(401).send({
      error: 'INVALID_SESSION',
      message: 'Session is invalid or expired',
    });
    return;
  }

  const freshUser = arenaStore.getUserById(payload.sub);
  if (!freshUser || !freshUser.isActive) {
    reply.code(401).send({
      error: 'ACCOUNT_DISABLED',
      message: 'User account is inactive or no longer exists',
    });
    return;
  }

  request.staffUser = {
    sub: freshUser.id,
    email: freshUser.email,
    fullName: freshUser.fullName,
    roles: freshUser.roles,
    exp: payload.exp,
  };
}

export function requireRoles(allowedRoles: RoleCode[]) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    await requireAuth(request, reply);
    if (reply.sent) return;

    const userRoles = request.staffUser?.roles ?? [];
    const hasAccess = allowedRoles.some((r) => userRoles.includes(r));

    if (!hasAccess) {
      reply.code(403).send({
        error: 'FORBIDDEN',
        message: `Requires one of roles: ${allowedRoles.join(', ')}`,
      });
    }
  };
}

export function primaryRoleOf(roles: RoleCode[]): RoleCode {
  if (roles.includes('SUPER_ADMIN')) return 'SUPER_ADMIN';
  if (roles.includes('ADMIN')) return 'ADMIN';
  return 'REFEREE';
}

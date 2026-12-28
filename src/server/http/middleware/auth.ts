import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../../../shared/domain/types.ts';
import type { AuthContext } from '../../application/tenantContext.ts';
import { hasRole } from '../../application/tenantContext.ts';
import type { AppContainer } from '../../infrastructure/container.ts';

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  const parts = headerValue.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1].trim()) {
    return null;
  }
  return parts[1].trim();
}

export function createRequireAuth(container: AppContainer) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        res.status(401).json({
          error: 'Authentication required. Provide a valid Bearer session token.',
        });
        return;
      }

      const session = await container.providers.auth.resolveSession(token);
      if (!session) {
        res.status(401).json({
          error: 'Session is invalid or expired. Please sign in again.',
        });
        return;
      }

      const user = await container.repositories.users.findById(session.userId);
      if (!user) {
        res.status(401).json({
          error: 'Authenticated account could not be found.',
        });
        return;
      }

      if (!user.active) {
        res.status(403).json({
          error: 'This account has been deactivated. Contact your business owner or administrator.',
        });
        return;
      }

      const tenant = user.tenantId
        ? await container.repositories.tenants.findById(user.tenantId)
        : null;

      req.auth = { token, user, tenant };
      next();
    } catch {
      res.status(500).json({ error: 'Unable to verify authentication session.' });
    }
  };
}

export function requireActiveTenant(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (
    req.auth &&
    req.auth.user.role !== 'PLATFORM_ADMIN' &&
    req.auth.tenant?.status === 'suspended'
  ) {
    res.status(403).json({
      error:
        'This tenant workspace is currently suspended. Contact Platform Administration to reactivate access.',
    });
    return;
  }
  next();
}

export function requireRoles(allowedRoles: readonly UserRole[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!hasRole(req.auth.user, allowedRoles)) {
      res.status(403).json({
        error: `Access restricted. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
}

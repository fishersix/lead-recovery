import type { Tenant, User, UserRole } from '../../shared/domain/types.ts';

export interface AuthContext {
  token: string;
  user: User;
  tenant: Tenant | null;
}

export function hasRole(user: User, allowedRoles: readonly UserRole[]): boolean {
  return allowedRoles.includes(user.role);
}

export function requireTenantId(auth: AuthContext): string | null {
  if (auth.user.tenantId) {
    return auth.user.tenantId;
  }
  return null;
}

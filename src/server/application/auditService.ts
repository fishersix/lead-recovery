import crypto from 'node:crypto';
import type { AuditLog, User } from '../../shared/domain/types.ts';
import type { AuditLogRepository } from '../ports/repositories.ts';

export class AuditService {
  private readonly auditLogs: AuditLogRepository;

  constructor(auditLogs: AuditLogRepository) {
    this.auditLogs = auditLogs;
  }

  async record(input: {
    actor: User;
    tenantId: string | null;
    action: string;
    resourceType: string;
    resourceId: string;
    details: string;
  }): Promise<AuditLog> {
    const entry: AuditLog = {
      id: `audit_${crypto.randomUUID()}`,
      tenantId: input.tenantId,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actorName: input.actor.fullName,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      details: input.details,
      createdAt: new Date().toISOString(),
    };
    return this.auditLogs.append(entry);
  }
}

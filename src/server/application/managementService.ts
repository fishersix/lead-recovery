import crypto from 'node:crypto';
import { getPlanByTier } from '../../shared/domain/pricing.ts';
import type {
  CreateConsentInput,
  CreateSuppressionInput,
  CreateTeamMemberInput,
  CreateTenantInput,
  UpdateBusinessSettingsInput,
  UpdateTeamMemberInput,
  UpdateTenantLifecycleInput,
} from '../../shared/domain/schemas.ts';
import type {
  ConsentRecord,
  SuppressionEntry,
  Tenant,
  User,
} from '../../shared/domain/types.ts';
import {
  buildIntegrationConfigs,
  buildSubscription,
} from '../infrastructure/inMemoryStore.ts';
import type { RepositoryRegistry } from '../ports/repositories.ts';
import type { AuditService } from './auditService.ts';

export class ServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
  }
}

export class ManagementService {
  private readonly repositories: RepositoryRegistry;
  private readonly audit: AuditService;

  constructor(repositories: RepositoryRegistry, audit: AuditService) {
    this.repositories = repositories;
    this.audit = audit;
  }

  async updateBusinessSettings(
    actor: User,
    tenantId: string,
    input: UpdateBusinessSettingsInput,
  ): Promise<Tenant> {
    const existing = await this.repositories.tenants.findById(tenantId);
    if (!existing) {
      throw new ServiceError(404, 'Tenant workspace not found.');
    }

    const updated = await this.repositories.tenants.update(tenantId, {
      name: input.name,
      trade: input.trade,
      phoneNumber: input.phoneNumber,
      serviceArea: input.serviceArea,
      businessHoursSummary: input.businessHoursSummary,
      timezone: input.timezone,
      smsRecoveryEnabled: input.smsRecoveryEnabled,
      recoverySmsTemplate: input.recoverySmsTemplate,
      consentDisclosure: input.consentDisclosure,
      updatedAt: new Date().toISOString(),
    });

    if (!updated) {
      throw new ServiceError(404, 'Tenant workspace could not be updated.');
    }

    await this.audit.record({
      actor,
      tenantId,
      action: 'tenant.settings_updated',
      resourceType: 'tenant',
      resourceId: tenantId,
      details: `Updated business profile, hours, and simulated recovery SMS settings (live SMS remains disabled).`,
    });

    return updated;
  }

  async addTeamMember(
    actor: User,
    tenantId: string,
    input: CreateTeamMemberInput,
  ): Promise<User> {
    const existingByEmail = await this.repositories.users.findByEmail(
      input.email,
    );
    if (existingByEmail) {
      throw new ServiceError(
        409,
        'An account with this email address already exists.',
      );
    }

    const newUser: User = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      email: input.email.toLowerCase(),
      fullName: input.fullName,
      role: input.role,
      title: input.title,
      active: true,
      createdAt: new Date().toISOString(),
    };

    const created = await this.repositories.users.create(newUser);

    await this.audit.record({
      actor,
      tenantId,
      action: 'team.member_added',
      resourceType: 'user',
      resourceId: created.id,
      details: `Added ${created.fullName} (${created.role}) to workspace.`,
    });

    return created;
  }

  async updateTeamMember(
    actor: User,
    tenantId: string,
    targetUserId: string,
    input: UpdateTeamMemberInput,
  ): Promise<User> {
    const target = await this.repositories.users.findById(targetUserId);
    if (!target || target.tenantId !== tenantId) {
      throw new ServiceError(404, 'Team member not found in this workspace.');
    }

    if (target.role === 'PLATFORM_ADMIN') {
      throw new ServiceError(
        403,
        'Platform Administrator accounts cannot be modified from tenant settings.',
      );
    }

    if (target.id === actor.id && input.active === false) {
      throw new ServiceError(
        400,
        'You cannot deactivate your own active session account.',
      );
    }

    if (
      target.role === 'BUSINESS_OWNER' &&
      (input.active === false || input.role === 'EMPLOYEE')
    ) {
      const members = await this.repositories.users.listByTenant(tenantId);
      const otherActiveOwners = members.filter(
        (m) =>
          m.id !== target.id && m.role === 'BUSINESS_OWNER' && m.active,
      );
      if (otherActiveOwners.length === 0) {
        throw new ServiceError(
          400,
          'At least one active Business Owner must remain in the workspace.',
        );
      }
    }

    const updated = await this.repositories.users.update(target.id, {
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    });

    if (!updated) {
      throw new ServiceError(404, 'Unable to update team member.');
    }

    await this.audit.record({
      actor,
      tenantId,
      action: 'team.member_updated',
      resourceType: 'user',
      resourceId: updated.id,
      details: `Updated ${updated.fullName}: role=${updated.role}, active=${updated.active}.`,
    });

    return updated;
  }

  async recordConsent(
    actor: User,
    tenantId: string,
    input: CreateConsentInput,
  ): Promise<ConsentRecord> {
    const record: ConsentRecord = {
      id: `consent_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      phoneNumber: input.phoneNumber,
      status: input.status,
      source: input.source,
      recordedAt: new Date().toISOString(),
    };

    const saved = await this.repositories.consents.record(tenantId, record);

    await this.audit.record({
      actor,
      tenantId,
      action: 'compliance.consent_recorded',
      resourceType: 'consent',
      resourceId: saved.id,
      details: `Recorded consent status "${saved.status}" for ${saved.phoneNumber} (${saved.source}).`,
    });

    return saved;
  }

  async addSuppression(
    actor: User,
    tenantId: string,
    input: CreateSuppressionInput,
  ): Promise<SuppressionEntry> {
    const alreadySuppressed = await this.repositories.suppressions.isSuppressed(
      tenantId,
      input.phoneNumber,
    );
    if (alreadySuppressed) {
      throw new ServiceError(
        409,
        'This phone number is already on the suppression list.',
      );
    }

    const now = new Date().toISOString();
    const entry: SuppressionEntry = {
      id: `supp_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      phoneNumber: input.phoneNumber,
      reason: input.reason,
      createdAt: now,
    };

    const saved = await this.repositories.suppressions.add(tenantId, entry);

    // Keep append-only consent ledger aligned immediately
    await this.repositories.consents.record(tenantId, {
      id: `consent_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      phoneNumber: input.phoneNumber,
      status: 'revoked',
      source: `suppression_${input.reason}`,
      recordedAt: now,
    });

    await this.audit.record({
      actor,
      tenantId,
      action: 'compliance.suppression_added',
      resourceType: 'suppression',
      resourceId: saved.id,
      details: `Suppressed ${saved.phoneNumber} (reason: ${saved.reason}). Simulated outbound SMS eligibility blocked immediately.`,
    });

    return saved;
  }

  async removeSuppression(
    actor: User,
    tenantId: string,
    suppressionId: string,
  ): Promise<SuppressionEntry> {
    const removed = await this.repositories.suppressions.remove(
      tenantId,
      suppressionId,
    );
    if (!removed) {
      throw new ServiceError(
        404,
        'Suppression entry not found in this workspace.',
      );
    }

    await this.audit.record({
      actor,
      tenantId,
      action: 'compliance.suppression_removed',
      resourceType: 'suppression',
      resourceId: removed.id,
      details: `Removed suppression for ${removed.phoneNumber}. Explicit consent is still required before messaging.`,
    });

    return removed;
  }

  async createTenant(
    actor: User,
    input: CreateTenantInput,
  ): Promise<{ tenant: Tenant; owner: User }> {
    const existingOwner = await this.repositories.users.findByEmail(
      input.ownerEmail,
    );
    if (existingOwner) {
      throw new ServiceError(
        409,
        'A user with the owner email already exists.',
      );
    }

    const now = new Date().toISOString();
    const tenantId = `tenant_${crypto.randomUUID().slice(0, 8)}`;

    const tenant: Tenant = {
      id: tenantId,
      name: input.name,
      trade: input.trade,
      phoneNumber: input.phoneNumber,
      serviceArea: input.serviceArea,
      businessHoursSummary: input.businessHoursSummary,
      timezone: input.timezone,
      planTier: input.planTier,
      status: 'active',
      smsRecoveryEnabled: true,
      recoverySmsTemplate: `Hi, this is ${input.name}. Sorry we missed your call. Reply with what you need help with or STOP to opt out.`,
      consentDisclosure:
        'Outbound recovery SMS requires documented consent and immediately respects all STOP / DNC suppressions.',
      liveMessagingEnabled: false,
      createdAt: now,
      updatedAt: now,
    };

    const owner: User = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      email: input.ownerEmail.toLowerCase(),
      fullName: input.ownerFullName,
      role: 'BUSINESS_OWNER',
      title: 'Business Owner',
      active: true,
      createdAt: now,
    };

    await this.repositories.tenants.create(tenant);
    await this.repositories.users.create(owner);
    await this.repositories.subscriptions.save(
      buildSubscription(tenantId, input.planTier, false),
    );
    await this.repositories.integrations.seedForTenant(
      buildIntegrationConfigs(tenantId, now),
    );

    await this.audit.record({
      actor,
      tenantId,
      action: 'platform.tenant_created',
      resourceType: 'tenant',
      resourceId: tenant.id,
      details: `Provisioned tenant "${tenant.name}" (${tenant.planTier}) with owner ${owner.email}.`,
    });

    return { tenant, owner };
  }

  async updateTenantLifecycle(
    actor: User,
    tenantId: string,
    input: UpdateTenantLifecycleInput,
  ): Promise<Tenant> {
    const existing = await this.repositories.tenants.findById(tenantId);
    if (!existing) {
      throw new ServiceError(404, 'Tenant not found.');
    }

    const updated = await this.repositories.tenants.update(tenantId, {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.planTier !== undefined ? { planTier: input.planTier } : {}),
      updatedAt: new Date().toISOString(),
    });

    if (!updated) {
      throw new ServiceError(404, 'Tenant could not be updated.');
    }

    if (input.planTier !== undefined || input.status !== undefined) {
      const currentSub =
        await this.repositories.subscriptions.findByTenant(tenantId);
      if (currentSub) {
        const plan = getPlanByTier(updated.planTier);
        await this.repositories.subscriptions.save({
          ...currentSub,
          planTier: updated.planTier,
          monthlyPriceCents: plan.monthlyPriceCents,
          status:
            updated.status === 'suspended' ? 'paused' : currentSub.status === 'paused' ? 'active' : currentSub.status,
        });
      }
    }

    await this.audit.record({
      actor,
      tenantId,
      action: 'platform.tenant_updated',
      resourceType: 'tenant',
      resourceId: tenantId,
      details: `Updated tenant lifecycle: status=${updated.status}, planTier=${updated.planTier}.`,
    });

    return updated;
  }
}

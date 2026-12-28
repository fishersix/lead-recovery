import { getPlanByTier } from '../../shared/domain/pricing.ts';
import type {
  PlatformTenantSummary,
  WorkspaceSummary,
} from '../../shared/domain/types.ts';
import type { RepositoryRegistry } from '../ports/repositories.ts';

export class SystemService {
  private readonly repositories: RepositoryRegistry;

  constructor(repositories: RepositoryRegistry) {
    this.repositories = repositories;
  }

  async getWorkspaceSummary(tenantId: string): Promise<WorkspaceSummary | null> {
    const tenant = await this.repositories.tenants.findById(tenantId);
    if (!tenant) {
      return null;
    }

    const leads = await this.repositories.leads.listByTenant(tenantId);
    const qualifiedLeads = leads.filter((l) => l.status === 'qualified').length;
    const bookedOrCompletedLeads = leads.filter(
      (l) => l.status === 'booked' || l.status === 'completed',
    ).length;
    const suppressedLeads = leads.filter(
      (l) => l.status === 'suppressed',
    ).length;

    const responseTimes = leads
      .map((l) => l.responseTimeSeconds)
      .filter((seconds): seconds is number => typeof seconds === 'number');

    const avgResponseSeconds =
      responseTimes.length > 0
        ? Math.round(
            responseTimes.reduce((sum, v) => sum + v, 0) / responseTimes.length,
          )
        : null;

    const recordedRecoveredRevenueCents = leads.reduce(
      (sum, lead) => sum + (lead.recoveredRevenueCents ?? 0),
      0,
    );

    return {
      tenant,
      metrics: {
        totalLeads: leads.length,
        qualifiedLeads,
        bookedOrCompletedLeads,
        suppressedLeads,
        avgResponseSeconds,
        recordedRecoveredRevenueCents,
      },
      recentLeads: leads.slice(0, 5),
      liveMessagingEnabled: false,
      persistenceMode: 'in_memory',
      phase: 1,
    };
  }

  async listPlatformTenants(): Promise<PlatformTenantSummary[]> {
    const tenants = await this.repositories.tenants.listAll();
    const results: PlatformTenantSummary[] = [];

    for (const tenant of tenants) {
      const [leads, users] = await Promise.all([
        this.repositories.leads.listByTenant(tenant.id),
        this.repositories.users.listByTenant(tenant.id),
      ]);
      const plan = getPlanByTier(tenant.planTier);
      results.push({
        tenant,
        leadCount: leads.length,
        userCount: users.length,
        monthlyPriceCents: plan.monthlyPriceCents,
      });
    }

    return results;
  }
}

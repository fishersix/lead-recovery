import type {
  CreateConsentInput,
  CreateSuppressionInput,
  CreateTeamMemberInput,
  CreateTenantInput,
  SimulateCallEventInput,
  SimulateCustomerReplyInput,
  UpdateBusinessSettingsInput,
  UpdateTeamMemberInput,
  UpdateTenantLifecycleInput,
} from '../shared/domain/schemas.ts';
import type {
  AuditLog,
  AuthSessionProfile,
  CallEvent,
  ConsentRecord,
  Conversation,
  IntegrationConfig,
  Lead,
  LeadStatus,
  Message,
  OwnerNotification,
  PipelineCallResult,
  PipelineReplyResult,
  PlatformTenantSummary,
  PricingPlan,
  Subscription,
  SuppressionEntry,
  Tenant,
  User,
  WorkspaceSummary,
} from '../shared/domain/types.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let inMemoryBearerToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryBearerToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  };

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload.error ?? `Request failed (${response.status}).`,
    );
  }

  return payload as T;
}

export const apiClient = {
  getProfiles(): Promise<{ profiles: AuthSessionProfile[] }> {
    return requestJson('/api/auth/profiles');
  },

  createSession(
    userId: string,
  ): Promise<{ token: string; user: User; tenant: Tenant | null }> {
    return requestJson('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson('/api/auth/logout', { method: 'POST' });
  },

  getWorkspaceSummary(): Promise<WorkspaceSummary> {
    return requestJson('/api/workspace/summary');
  },

  getLeads(params: {
    status?: LeadStatus | 'all';
    search?: string;
  }): Promise<{ tenantId: string; leads: Lead[] }> {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'all') {
      query.set('status', params.status);
    }
    if (params.search?.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString();
    return requestJson(`/api/workspace/leads${qs ? `?${qs}` : ''}`);
  },

  getLeadDetail(leadId: string): Promise<{
    lead: Lead;
    conversation: Conversation | null;
    messages: Message[];
  }> {
    return requestJson(`/api/workspace/leads/${encodeURIComponent(leadId)}`);
  },

  getSettings(): Promise<{ tenant: Tenant }> {
    return requestJson('/api/workspace/settings');
  },

  updateSettings(input: UpdateBusinessSettingsInput): Promise<{ tenant: Tenant }> {
    return requestJson('/api/workspace/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  getTeam(): Promise<{ tenantId: string; members: User[] }> {
    return requestJson('/api/workspace/team');
  },

  addTeamMember(input: CreateTeamMemberInput): Promise<{ member: User }> {
    return requestJson('/api/workspace/team', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTeamMember(
    userId: string,
    input: UpdateTeamMemberInput,
  ): Promise<{ member: User }> {
    return requestJson(`/api/workspace/team/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  getConsents(): Promise<{ tenantId: string; consents: ConsentRecord[] }> {
    return requestJson('/api/workspace/consents');
  },

  recordConsent(
    input: CreateConsentInput,
  ): Promise<{ consent: ConsentRecord }> {
    return requestJson('/api/workspace/consents', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getSuppressions(): Promise<{
    tenantId: string;
    suppressions: SuppressionEntry[];
  }> {
    return requestJson('/api/workspace/suppressions');
  },

  addSuppression(
    input: CreateSuppressionInput,
  ): Promise<{ suppression: SuppressionEntry }> {
    return requestJson('/api/workspace/suppressions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  removeSuppression(
    suppressionId: string,
  ): Promise<{ removed: SuppressionEntry }> {
    return requestJson(
      `/api/workspace/suppressions/${encodeURIComponent(suppressionId)}`,
      { method: 'DELETE' },
    );
  },

  getIntegrations(): Promise<{
    tenantId: string;
    liveMessagingEnabled: false;
    integrations: IntegrationConfig[];
  }> {
    return requestJson('/api/workspace/integrations');
  },

  getSubscription(): Promise<{
    tenantId: string;
    subscription: Subscription | null;
    plans: PricingPlan[];
    onboardingFeeCents: number;
    paymentsEnabled: false;
  }> {
    return requestJson('/api/workspace/subscription');
  },

  getPlatformTenants(): Promise<{ tenants: PlatformTenantSummary[] }> {
    return requestJson('/api/platform/tenants');
  },

  createTenant(
    input: CreateTenantInput,
  ): Promise<{ tenant: Tenant; owner: User }> {
    return requestJson('/api/platform/tenants', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTenantLifecycle(
    tenantId: string,
    input: UpdateTenantLifecycleInput,
  ): Promise<{ tenant: Tenant }> {
    return requestJson(
      `/api/platform/tenants/${encodeURIComponent(tenantId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  getAuditLogs(): Promise<{ scope: string; logs: AuditLog[] }> {
    return requestJson('/api/platform/audit-logs');
  },

  getSimulationState(): Promise<{
    tenantId: string;
    liveMessagingEnabled: false;
    callEvents: CallEvent[];
    notifications: OwnerNotification[];
    leads: Lead[];
    suppressedPhones: string[];
  }> {
    return requestJson('/api/workspace/simulation/state');
  },

  simulateCallEvent(
    input: SimulateCallEventInput,
  ): Promise<PipelineCallResult> {
    return requestJson('/api/workspace/simulation/call', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  simulateCustomerReply(
    input: SimulateCustomerReplyInput,
  ): Promise<PipelineReplyResult> {
    return requestJson('/api/workspace/simulation/reply', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};

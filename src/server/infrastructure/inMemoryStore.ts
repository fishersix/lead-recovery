import { ONBOARDING_FEE_CENTS, getPlanByTier } from '../../shared/domain/pricing.ts';
import type {
  AuditLog,
  CallEvent,
  ConsentRecord,
  Conversation,
  IntegrationConfig,
  Lead,
  Message,
  OwnerNotification,
  PlanTier,
  Subscription,
  SuppressionEntry,
  Tenant,
  User,
} from '../../shared/domain/types.ts';

export interface InMemoryDatabase {
  tenants: Tenant[];
  users: User[];
  callEvents: CallEvent[];
  leads: Lead[];
  conversations: Conversation[];
  messages: Message[];
  consents: ConsentRecord[];
  suppressions: SuppressionEntry[];
  auditLogs: AuditLog[];
  subscriptions: Subscription[];
  integrations: IntegrationConfig[];
  notifications: OwnerNotification[];
}

export function buildIntegrationConfigs(tenantId: string, now: string): IntegrationConfig[] {
  return [
    {
      id: `${tenantId}-int-auth`,
      tenantId,
      category: 'auth',
      label: 'Authentication',
      activeAdapter: 'MockAuthProvider',
      plannedProvider: 'Supabase Auth',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'Demo opaque bearer sessions held in server memory only.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-telephony`,
      tenantId,
      category: 'telephony',
      label: 'Telephony & Call Events',
      activeAdapter: 'MockTelephonyProvider',
      plannedProvider: 'Twilio Voice',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'Webhook intake simulated locally; no carrier numbers provisioned.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-sms`,
      tenantId,
      category: 'sms',
      label: 'Recovery SMS',
      activeAdapter: 'MockSmsProvider',
      plannedProvider: 'Twilio Messaging (A2P 10DLC)',
      mode: 'mock',
      liveEnabled: false,
      complianceNote:
        'Live messaging is disabled until legal review, explicit consent, and carrier registration are completed.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-ai`,
      tenantId,
      category: 'ai_qualification',
      label: 'AI Qualification',
      activeAdapter: 'MockAiQualificationProvider',
      plannedProvider: 'Gemini API',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'Deterministic local rule-based mock; zero external LLM calls.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-notify`,
      tenantId,
      category: 'notifications',
      label: 'Owner Notifications',
      activeAdapter: 'MockNotificationProvider',
      plannedProvider: 'Resend',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'Notifications logged inside application memory only.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-schedule`,
      tenantId,
      category: 'scheduling',
      label: 'Scheduling',
      activeAdapter: 'MockSchedulingProvider',
      plannedProvider: 'Calendar / FSM Adapter',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'Mock slot availability returned locally.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-billing`,
      tenantId,
      category: 'billing',
      label: 'Billing & Subscriptions',
      activeAdapter: 'MockBillingProvider',
      plannedProvider: 'Stripe',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'Placeholder pricing only. No real payments processed.',
      configuredAt: now,
    },
    {
      id: `${tenantId}-int-persistence`,
      tenantId,
      category: 'persistence',
      label: 'Persistence Store',
      activeAdapter: 'InMemoryRepositoryRegistry',
      plannedProvider: 'Supabase PostgreSQL',
      mode: 'mock',
      liveEnabled: false,
      complianceNote: 'All records reset when server process restarts.',
      configuredAt: now,
    },
  ];
}

export function buildSubscription(tenantId: string, tier: PlanTier, onboardingPaid: boolean): Subscription {
  const plan = getPlanByTier(tier);
  return {
    id: `${tenantId}-sub`,
    tenantId,
    planTier: tier,
    status: 'trialing',
    onboardingPaid,
    monthlyPriceCents: plan.monthlyPriceCents,
    onboardingFeeCents: ONBOARDING_FEE_CENTS,
    billingProvider: 'mock',
    nextBillingDate: '2027-01-27T00:00:00.000Z',
  };
}

export function createSeededDatabase(): InMemoryDatabase {
  const now = '2026-12-27T18:30:00.000Z';

  const tenants: Tenant[] = [
    {
      id: 'tenant-harborline',
      name: 'Harborline Plumbing & Drain',
      trade: 'plumbing',
      phoneNumber: '(555) 014-2200',
      serviceArea: 'Portland Metro & Beaverton',
      businessHoursSummary: 'Mon–Sat, 7:00 AM – 7:00 PM',
      timezone: 'America/Los_Angeles',
      planTier: 'professional',
      status: 'active',
      smsRecoveryEnabled: true,
      recoverySmsTemplate:
        'Hi, this is Harborline Plumbing & Drain. Sorry we missed your call. Reply with what you need help with or STOP to opt out.',
      consentDisclosure:
        'Outbound recovery SMS is only sent when prior consent is recorded and the caller is not on the suppression list. Reply STOP to opt out anytime.',
      liveMessagingEnabled: false,
      createdAt: '2026-11-12T16:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'tenant-northridge',
      name: 'Northridge HVAC Services',
      trade: 'hvac',
      phoneNumber: '(555) 019-8840',
      serviceArea: 'Greater Tacoma & Olympia',
      businessHoursSummary: 'Mon–Fri, 7:30 AM – 6:00 PM',
      timezone: 'America/Los_Angeles',
      planTier: 'starter',
      status: 'active',
      smsRecoveryEnabled: true,
      recoverySmsTemplate:
        'Hi, this is Northridge HVAC Services. We missed your call — let us know how we can help, or reply STOP to opt out.',
      consentDisclosure:
        'Outbound recovery SMS requires documented consent and respects all STOP / DNC suppressions immediately.',
      liveMessagingEnabled: false,
      createdAt: '2026-12-01T15:00:00.000Z',
      updatedAt: now,
    },
  ];

  const users: User[] = [
    {
      id: 'user-owner-harborline',
      tenantId: 'tenant-harborline',
      email: 'dana.miller@harborline.example',
      fullName: 'Dana Miller',
      role: 'BUSINESS_OWNER',
      title: 'Owner & Master Plumber',
      active: true,
      createdAt: '2026-11-12T16:05:00.000Z',
    },
    {
      id: 'user-emp-harborline',
      tenantId: 'tenant-harborline',
      email: 'carlos.reyes@harborline.example',
      fullName: 'Carlos Reyes',
      role: 'EMPLOYEE',
      title: 'Lead Dispatch Technician',
      active: true,
      createdAt: '2026-11-18T10:15:00.000Z',
    },
    {
      id: 'user-owner-northridge',
      tenantId: 'tenant-northridge',
      email: 'elena.brooks@northridge.example',
      fullName: 'Elena Brooks',
      role: 'BUSINESS_OWNER',
      title: 'Operations Director',
      active: true,
      createdAt: '2026-12-01T15:10:00.000Z',
    },
    {
      id: 'user-platform-admin',
      tenantId: null,
      email: 'ops.admin@lrs.example',
      fullName: 'Jordan Vance',
      role: 'PLATFORM_ADMIN',
      title: 'Platform Administrator',
      active: true,
      createdAt: '2026-10-01T09:00:00.000Z',
    },
  ];

  const callEvents: CallEvent[] = [
    {
      id: 'call-hb-101',
      tenantId: 'tenant-harborline',
      externalEventId: 'evt_sim_hb_101',
      idempotencyKey: 'idem_hb_101',
      fromPhone: '(555) 231-9044',
      toPhone: '(555) 014-2200',
      outcome: 'missed',
      durationSeconds: 0,
      receivedAt: '2026-12-27T17:12:00.000Z',
      eligibilityReason: 'Missed call eligible for simulated recovery SMS',
      processed: true,
    },
    {
      id: 'call-hb-102',
      tenantId: 'tenant-harborline',
      externalEventId: 'evt_sim_hb_102',
      idempotencyKey: 'idem_hb_102',
      fromPhone: '(555) 408-7712',
      toPhone: '(555) 014-2200',
      outcome: 'no_answer',
      durationSeconds: 22,
      receivedAt: '2026-12-27T15:40:00.000Z',
      eligibilityReason: 'Blocked: caller phone is on tenant suppression list',
      processed: true,
    },
    {
      id: 'call-nr-201',
      tenantId: 'tenant-northridge',
      externalEventId: 'evt_sim_nr_201',
      idempotencyKey: 'idem_nr_201',
      fromPhone: '(555) 619-3381',
      toPhone: '(555) 019-8840',
      outcome: 'missed',
      durationSeconds: 0,
      receivedAt: '2026-12-27T16:05:00.000Z',
      eligibilityReason: 'Missed call eligible for simulated recovery SMS',
      processed: true,
    },
  ];

  const leads: Lead[] = [
    {
      id: 'lead-hb-001',
      tenantId: 'tenant-harborline',
      callEventId: 'call-hb-101',
      customerName: 'Rachel Kim',
      customerPhone: '(555) 231-9044',
      status: 'qualified',
      serviceRequested: 'Water heater leak inspection',
      urgency: 'same_day',
      consentStatus: 'granted',
      responseTimeSeconds: 28,
      humanTakeoverActive: false,
      assignedUserId: 'user-owner-harborline',
      estimatedValueCents: 65000,
      recoveredRevenueCents: null,
      summary:
        'Fixture seed: Caller reported slow pooling under a 50-gallon tank water heater in garage; requested callback before 5:00 PM.',
      createdAt: '2026-12-27T17:12:28.000Z',
      updatedAt: '2026-12-27T17:18:00.000Z',
    },
    {
      id: 'lead-hb-002',
      tenantId: 'tenant-harborline',
      callEventId: null,
      customerName: 'Marcus Holloway',
      customerPhone: '(555) 892-1104',
      status: 'completed',
      serviceRequested: 'Main sewer line camera inspection',
      urgency: 'this_week',
      consentStatus: 'granted',
      responseTimeSeconds: 34,
      humanTakeoverActive: true,
      assignedUserId: 'user-emp-harborline',
      estimatedValueCents: 42500,
      recoveredRevenueCents: 42500,
      summary:
        'Fixture seed: Recovered after missed morning call, booked same-week inspection, completed and recorded.',
      createdAt: '2026-12-26T14:20:00.000Z',
      updatedAt: '2026-12-27T11:30:00.000Z',
    },
    {
      id: 'lead-hb-003',
      tenantId: 'tenant-harborline',
      callEventId: 'call-hb-102',
      customerName: 'Unknown Caller',
      customerPhone: '(555) 408-7712',
      status: 'suppressed',
      serviceRequested: 'Unqualified (suppressed number)',
      urgency: 'flexible',
      consentStatus: 'revoked',
      responseTimeSeconds: null,
      humanTakeoverActive: false,
      assignedUserId: null,
      estimatedValueCents: null,
      recoveredRevenueCents: null,
      summary:
        'Fixture seed: Automatic recovery SMS skipped because phone number appears on suppression list.',
      createdAt: '2026-12-27T15:40:00.000Z',
      updatedAt: '2026-12-27T15:40:00.000Z',
    },
    {
      id: 'lead-nr-001',
      tenantId: 'tenant-northridge',
      callEventId: 'call-nr-201',
      customerName: 'Thomas Grant',
      customerPhone: '(555) 619-3381',
      status: 'booked',
      serviceRequested: 'Heat pump diagnostic',
      urgency: 'same_day',
      consentStatus: 'granted',
      responseTimeSeconds: 41,
      humanTakeoverActive: false,
      assignedUserId: 'user-owner-northridge',
      estimatedValueCents: 38000,
      recoveredRevenueCents: null,
      summary:
        'Fixture seed: Heat pump blowing cool air on defrost cycle; diagnostic visit provisionally scheduled.',
      createdAt: '2026-12-27T16:05:41.000Z',
      updatedAt: '2026-12-27T16:22:00.000Z',
    },
  ];

  const conversations: Conversation[] = [
    {
      id: 'conv-hb-001',
      tenantId: 'tenant-harborline',
      leadId: 'lead-hb-001',
      humanTakeoverActive: false,
      takeoverByUserId: null,
      takeoverAt: null,
      lastMessageAt: '2026-12-27T17:17:00.000Z',
    },
  ];

  const messages: Message[] = [
    {
      id: 'msg-hb-001',
      tenantId: 'tenant-harborline',
      conversationId: 'conv-hb-001',
      direction: 'outbound',
      sender: 'automation',
      body: 'Hi, this is Harborline Plumbing & Drain. Sorry we missed your call. Reply with what you need help with or STOP to opt out. (Simulated)',
      simulated: true,
      createdAt: '2026-12-27T17:12:28.000Z',
    },
    {
      id: 'msg-hb-002',
      tenantId: 'tenant-harborline',
      conversationId: 'conv-hb-001',
      direction: 'inbound',
      sender: 'customer',
      body: 'My water heater is slowly leaking onto the garage floor. Can someone check it today?',
      simulated: true,
      createdAt: '2026-12-27T17:17:00.000Z',
    },
  ];

  const consents: ConsentRecord[] = [
    {
      id: 'consent-hb-1',
      tenantId: 'tenant-harborline',
      phoneNumber: '(555) 231-9044',
      status: 'granted',
      source: 'fixture_web_intake',
      recordedAt: '2026-12-27T17:10:00.000Z',
    },
    {
      id: 'consent-hb-2',
      tenantId: 'tenant-harborline',
      phoneNumber: '(555) 408-7712',
      status: 'revoked',
      source: 'fixture_stop_keyword',
      recordedAt: '2026-12-20T09:15:00.000Z',
    },
    {
      id: 'consent-nr-1',
      tenantId: 'tenant-northridge',
      phoneNumber: '(555) 619-3381',
      status: 'granted',
      source: 'fixture_callback_opt_in',
      recordedAt: '2026-12-27T16:00:00.000Z',
    },
  ];

  const suppressions: SuppressionEntry[] = [
    {
      id: 'supp-hb-1',
      tenantId: 'tenant-harborline',
      phoneNumber: '(555) 408-7712',
      reason: 'stop_keyword',
      createdAt: '2026-12-20T09:15:00.000Z',
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'audit-001',
      tenantId: 'tenant-harborline',
      actorUserId: 'user-owner-harborline',
      actorRole: 'BUSINESS_OWNER',
      actorName: 'Dana Miller',
      action: 'scaffold.seeded',
      resourceType: 'tenant',
      resourceId: 'tenant-harborline',
      details: 'Phase 1 in-memory fixture initialized with live messaging disabled.',
      createdAt: '2026-12-27T18:00:00.000Z',
    },
    {
      id: 'audit-002',
      tenantId: 'tenant-harborline',
      actorUserId: 'user-emp-harborline',
      actorRole: 'EMPLOYEE',
      actorName: 'Carlos Reyes',
      action: 'lead.takeover_recorded',
      resourceType: 'lead',
      resourceId: 'lead-hb-002',
      details: 'Fixture record: human takeover marked active and revenue recorded upon completion.',
      createdAt: '2026-12-27T11:30:00.000Z',
    },
    {
      id: 'audit-003',
      tenantId: 'tenant-northridge',
      actorUserId: 'user-owner-northridge',
      actorRole: 'BUSINESS_OWNER',
      actorName: 'Elena Brooks',
      action: 'scaffold.seeded',
      resourceType: 'tenant',
      resourceId: 'tenant-northridge',
      details: 'Phase 1 in-memory fixture initialized for Northridge HVAC Services.',
      createdAt: '2026-12-27T18:01:00.000Z',
    },
  ];

  const subscriptions: Subscription[] = [
    buildSubscription('tenant-harborline', 'professional', true),
    buildSubscription('tenant-northridge', 'starter', false),
  ];

  const integrations: IntegrationConfig[] = [
    ...buildIntegrationConfigs('tenant-harborline', now),
    ...buildIntegrationConfigs('tenant-northridge', now),
  ];

  const notifications: OwnerNotification[] = [
    {
      id: 'ntf-hb-seed-1',
      tenantId: 'tenant-harborline',
      leadId: 'lead-hb-001',
      channel: 'in_app',
      subject: 'Qualified lead: Water heater leak inspection',
      summary:
        'Fixture seed: Rachel Kim requested same-day callback for a leaking 50-gallon tank water heater.',
      simulated: true,
      createdAt: '2026-12-27T17:18:05.000Z',
    },
  ];

  return {
    tenants,
    users,
    callEvents,
    leads,
    conversations,
    messages,
    consents,
    suppressions,
    auditLogs,
    subscriptions,
    integrations,
    notifications,
  };
}

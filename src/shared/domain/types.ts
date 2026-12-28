export type UserRole = 'PLATFORM_ADMIN' | 'BUSINESS_OWNER' | 'EMPLOYEE';

export type TradeType =
  | 'plumbing'
  | 'hvac'
  | 'electrical'
  | 'roofing'
  | 'tree_service'
  | 'general_contractor';

export type CallOutcome =
  | 'answered'
  | 'missed'
  | 'no_answer'
  | 'busy'
  | 'voicemail';

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'booked'
  | 'completed'
  | 'lost'
  | 'suppressed';

export type UrgencyLevel = 'emergency' | 'same_day' | 'this_week' | 'flexible';

export type ConsentStatus = 'granted' | 'pending' | 'denied' | 'revoked';

export type PlanTier = 'starter' | 'professional' | 'premium';

export type ProviderCategory =
  | 'auth'
  | 'telephony'
  | 'sms'
  | 'ai_qualification'
  | 'notifications'
  | 'scheduling'
  | 'billing'
  | 'persistence';

export type ModuleKey =
  | 'dashboard'
  | 'leads'
  | 'lead_details'
  | 'conversations'
  | 'activity'
  | 'reports'
  | 'business_settings'
  | 'integrations'
  | 'subscription'
  | 'simulation_lab'
  | 'platform_admin';

export type TenantStatus = 'active' | 'suspended';

export type SuppressionReason =
  | 'stop_keyword'
  | 'manual_dnc'
  | 'legal_request'
  | 'carrier_block';

export interface Tenant {
  id: string;
  name: string;
  trade: TradeType;
  phoneNumber: string;
  serviceArea: string;
  businessHoursSummary: string;
  timezone: string;
  planTier: PlanTier;
  status: TenantStatus;
  smsRecoveryEnabled: boolean;
  recoverySmsTemplate: string;
  consentDisclosure: string;
  liveMessagingEnabled: false;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  tenantId: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  title: string;
  active: boolean;
  createdAt: string;
}

export interface CallEvent {
  id: string;
  tenantId: string;
  externalEventId: string;
  idempotencyKey: string;
  fromPhone: string;
  toPhone: string;
  outcome: CallOutcome;
  durationSeconds: number;
  receivedAt: string;
  eligibilityReason: string | null;
  processed: boolean;
}

export interface QualificationResult {
  serviceNeeded: string;
  urgency: UrgencyLevel;
  locationNote: string;
  preferredCallbackWindow: string;
  summary: string;
  confidenceLabel: 'high' | 'medium' | 'low';
}

export interface Lead {
  id: string;
  tenantId: string;
  callEventId: string | null;
  customerName: string;
  customerPhone: string;
  status: LeadStatus;
  serviceRequested: string;
  urgency: UrgencyLevel;
  consentStatus: ConsentStatus;
  responseTimeSeconds: number | null;
  humanTakeoverActive: boolean;
  assignedUserId: string | null;
  estimatedValueCents: number | null;
  recoveredRevenueCents: number | null;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  tenantId: string;
  conversationId: string;
  direction: 'inbound' | 'outbound';
  sender: 'customer' | 'automation' | 'human_agent';
  body: string;
  simulated: true;
  createdAt: string;
}

export interface Conversation {
  id: string;
  tenantId: string;
  leadId: string;
  humanTakeoverActive: boolean;
  takeoverByUserId: string | null;
  takeoverAt: string | null;
  lastMessageAt: string;
}

export interface ConsentRecord {
  id: string;
  tenantId: string;
  phoneNumber: string;
  status: ConsentStatus;
  source: string;
  recordedAt: string;
}

export interface SuppressionEntry {
  id: string;
  tenantId: string;
  phoneNumber: string;
  reason: SuppressionReason;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  tenantId: string | null;
  actorUserId: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  tenantId: string;
  planTier: PlanTier;
  status: 'trialing' | 'active' | 'paused';
  onboardingPaid: boolean;
  monthlyPriceCents: number;
  onboardingFeeCents: number;
  billingProvider: 'mock';
  nextBillingDate: string;
}

export interface IntegrationConfig {
  id: string;
  tenantId: string;
  category: ProviderCategory;
  label: string;
  activeAdapter: string;
  plannedProvider: string;
  mode: 'mock';
  liveEnabled: false;
  complianceNote: string;
  configuredAt: string;
}

export interface AuthSessionProfile {
  user: User;
  tenant: Tenant | null;
}

export interface WorkspaceSummary {
  tenant: Tenant;
  metrics: {
    totalLeads: number;
    qualifiedLeads: number;
    bookedOrCompletedLeads: number;
    suppressedLeads: number;
    avgResponseSeconds: number | null;
    recordedRecoveredRevenueCents: number;
  };
  recentLeads: Lead[];
  liveMessagingEnabled: false;
  persistenceMode: 'in_memory';
  phase: 1;
}

export interface PlatformTenantSummary {
  tenant: Tenant;
  leadCount: number;
  userCount: number;
  monthlyPriceCents: number;
}

export interface PricingPlan {
  tier: PlanTier;
  name: string;
  audience: string;
  monthlyPriceCents: number;
  includedMonthlyEvents: number;
  highlights: string[];
}

export interface OwnerNotification {
  id: string;
  tenantId: string;
  leadId: string;
  channel: 'email' | 'in_app';
  subject: string;
  summary: string;
  simulated: true;
  createdAt: string;
}

export type PipelineStepStatus = 'passed' | 'blocked' | 'skipped' | 'duplicate';

export interface PipelineStepTrace {
  step: string;
  status: PipelineStepStatus;
  detail: string;
}

export type CallPipelineDecision =
  | 'recovery_sms_simulated'
  | 'duplicate_ignored'
  | 'ignored_answered'
  | 'blocked_disabled'
  | 'blocked_after_hours'
  | 'blocked_suppressed'
  | 'blocked_no_consent';

export interface PipelineCallResult {
  decision: CallPipelineDecision;
  reason: string;
  callEvent: CallEvent;
  lead: Lead | null;
  responseTimeSeconds: number | null;
  smsMessageId: string | null;
  steps: PipelineStepTrace[];
  simulated: true;
}

export type ReplyPipelineOutcome =
  | 'qualified_and_notified'
  | 'opted_out_suppressed'
  | 'paused_human_takeover';

export interface PipelineReplyResult {
  outcome: ReplyPipelineOutcome;
  reason: string;
  lead: Lead;
  qualification: QualificationResult | null;
  notification: OwnerNotification | null;
  simulated: true;
}

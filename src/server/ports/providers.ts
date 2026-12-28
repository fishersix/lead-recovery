import type {
  CallOutcome,
  PlanTier,
  QualificationResult,
  User,
} from '../../shared/domain/types.ts';

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
}

export interface AuthProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  createSession(user: User): Promise<SessionRecord>;
  resolveSession(token: string): Promise<SessionRecord | null>;
  revokeSession(token: string): Promise<void>;
}

export interface IncomingCallPayload {
  externalEventId: string;
  idempotencyKey: string;
  fromPhone: string;
  toPhone: string;
  outcome: CallOutcome;
  durationSeconds: number;
}

export interface TelephonyProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  normalizeEvent(payload: IncomingCallPayload): Promise<IncomingCallPayload>;
}

export interface SmsDispatchRequest {
  tenantId: string;
  toPhone: string;
  body: string;
  idempotencyKey: string;
}

export interface SmsDispatchResult {
  messageId: string;
  status: 'simulated_queued' | 'blocked_live_disabled';
  simulated: true;
  dispatchedAt: string;
}

export interface SmsProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  readonly liveMessagingEnabled: false;
  sendRecoverySms(request: SmsDispatchRequest): Promise<SmsDispatchResult>;
}

export interface AiQualificationProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  qualifyTranscript(
    trade: string,
    messages: string[],
  ): Promise<QualificationResult>;
}

export interface OwnerNotificationRequest {
  tenantId: string;
  leadId: string;
  channel: 'email' | 'in_app';
  subject: string;
  summary: string;
}

export interface NotificationProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  notifyOwner(
    request: OwnerNotificationRequest,
  ): Promise<{ notificationId: string; simulated: true }>;
}

export interface SchedulingSlot {
  slotId: string;
  startsAt: string;
  endsAt: string;
  label: string;
}

export interface SchedulingProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  listAvailableSlots(tenantId: string): Promise<SchedulingSlot[]>;
}

export interface BillingProvider {
  readonly name: string;
  readonly mode: 'mock' | 'live';
  previewPlanChange(
    tenantId: string,
    targetTier: PlanTier,
  ): Promise<{ monthlyPriceCents: number; livePaymentCharged: false }>;
}

export interface ProviderRegistry {
  auth: AuthProvider;
  telephony: TelephonyProvider;
  sms: SmsProvider;
  aiQualification: AiQualificationProvider;
  notifications: NotificationProvider;
  scheduling: SchedulingProvider;
  billing: BillingProvider;
}

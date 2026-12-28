import type {
  AuditLog,
  CallEvent,
  ConsentRecord,
  Conversation,
  IntegrationConfig,
  Lead,
  LeadStatus,
  Message,
  OwnerNotification,
  Subscription,
  SuppressionEntry,
  Tenant,
  User,
} from '../../shared/domain/types.ts';

/**
 * Supabase-ready repository contracts.
 * Every tenant-owned read/write requires an explicit `tenantId` argument
 * sourced from verified server-side session context.
 */

export interface TenantRepository {
  findById(tenantId: string): Promise<Tenant | null>;
  listAll(): Promise<Tenant[]>;
  create(tenant: Tenant): Promise<Tenant>;
  update(tenantId: string, patch: Partial<Omit<Tenant, 'id' | 'liveMessagingEnabled' | 'createdAt'>>): Promise<Tenant | null>;
}

export interface UserRepository {
  findById(userId: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  listDemoProfiles(): Promise<User[]>;
  listByTenant(tenantId: string): Promise<User[]>;
  create(user: User): Promise<User>;
  update(userId: string, patch: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User | null>;
}

export interface CallEventRepository {
  listByTenant(tenantId: string): Promise<CallEvent[]>;
  findByIdempotencyKey(
    tenantId: string,
    idempotencyKey: string,
  ): Promise<CallEvent | null>;
  findByExternalEventId(
    tenantId: string,
    externalEventId: string,
  ): Promise<CallEvent | null>;
  save(tenantId: string, event: CallEvent): Promise<CallEvent>;
}

export interface LeadRepository {
  listByTenant(
    tenantId: string,
    filter?: { status?: LeadStatus | 'all'; search?: string },
  ): Promise<Lead[]>;
  findById(tenantId: string, leadId: string): Promise<Lead | null>;
  save(tenantId: string, lead: Lead): Promise<Lead>;
}

export interface ConversationRepository {
  findByLeadId(tenantId: string, leadId: string): Promise<Conversation | null>;
  listMessages(tenantId: string, conversationId: string): Promise<Message[]>;
  saveConversation(
    tenantId: string,
    conversation: Conversation,
  ): Promise<Conversation>;
  appendMessage(tenantId: string, message: Message): Promise<Message>;
}

export interface ConsentRepository {
  findLatestByPhone(
    tenantId: string,
    phoneNumber: string,
  ): Promise<ConsentRecord | null>;
  listByTenant(tenantId: string): Promise<ConsentRecord[]>;
  record(tenantId: string, entry: ConsentRecord): Promise<ConsentRecord>;
}

export interface SuppressionRepository {
  isSuppressed(tenantId: string, phoneNumber: string): Promise<boolean>;
  listByTenant(tenantId: string): Promise<SuppressionEntry[]>;
  add(tenantId: string, entry: SuppressionEntry): Promise<SuppressionEntry>;
  remove(tenantId: string, suppressionId: string): Promise<SuppressionEntry | null>;
}

export interface AuditLogRepository {
  append(entry: AuditLog): Promise<AuditLog>;
  listByTenant(tenantId: string): Promise<AuditLog[]>;
  listAll(): Promise<AuditLog[]>;
}

export interface SubscriptionRepository {
  findByTenant(tenantId: string): Promise<Subscription | null>;
  save(subscription: Subscription): Promise<Subscription>;
}

export interface IntegrationConfigRepository {
  listByTenant(tenantId: string): Promise<IntegrationConfig[]>;
  seedForTenant(configs: IntegrationConfig[]): Promise<void>;
}

export interface NotificationRepository {
  listByTenant(tenantId: string): Promise<OwnerNotification[]>;
  record(
    tenantId: string,
    notification: OwnerNotification,
  ): Promise<OwnerNotification>;
}

export interface RepositoryRegistry {
  tenants: TenantRepository;
  users: UserRepository;
  callEvents: CallEventRepository;
  leads: LeadRepository;
  conversations: ConversationRepository;
  consents: ConsentRepository;
  suppressions: SuppressionRepository;
  auditLogs: AuditLogRepository;
  subscriptions: SubscriptionRepository;
  integrations: IntegrationConfigRepository;
  notifications: NotificationRepository;
}

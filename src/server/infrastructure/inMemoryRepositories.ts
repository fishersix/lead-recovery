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
import type { RepositoryRegistry } from '../ports/repositories.ts';
import type { InMemoryDatabase } from './inMemoryStore.ts';

function normalizeSearch(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

export function createInMemoryRepositories(
  db: InMemoryDatabase,
): RepositoryRegistry {
  return {
    tenants: {
      async findById(tenantId: string): Promise<Tenant | null> {
        return db.tenants.find((t) => t.id === tenantId) ?? null;
      },
      async listAll(): Promise<Tenant[]> {
        return [...db.tenants];
      },
      async create(tenant: Tenant): Promise<Tenant> {
        db.tenants.push({ ...tenant, liveMessagingEnabled: false });
        return tenant;
      },
      async update(
        tenantId: string,
        patch: Partial<
          Omit<Tenant, 'id' | 'liveMessagingEnabled' | 'createdAt'>
        >,
      ): Promise<Tenant | null> {
        const index = db.tenants.findIndex((t) => t.id === tenantId);
        if (index < 0) return null;
        const updated: Tenant = {
          ...db.tenants[index],
          ...patch,
          id: db.tenants[index].id,
          createdAt: db.tenants[index].createdAt,
          liveMessagingEnabled: false,
          updatedAt: patch.updatedAt ?? new Date().toISOString(),
        };
        db.tenants[index] = updated;
        return updated;
      },
    },

    users: {
      async findById(userId: string): Promise<User | null> {
        return db.users.find((u) => u.id === userId) ?? null;
      },
      async findByEmail(email: string): Promise<User | null> {
        const normalized = email.trim().toLowerCase();
        return (
          db.users.find((u) => u.email.trim().toLowerCase() === normalized) ??
          null
        );
      },
      async listDemoProfiles(): Promise<User[]> {
        return [...db.users];
      },
      async listByTenant(tenantId: string): Promise<User[]> {
        return db.users.filter((u) => u.tenantId === tenantId);
      },
      async create(user: User): Promise<User> {
        db.users.push(user);
        return user;
      },
      async update(
        userId: string,
        patch: Partial<Omit<User, 'id' | 'createdAt'>>,
      ): Promise<User | null> {
        const index = db.users.findIndex((u) => u.id === userId);
        if (index < 0) return null;
        const updated: User = {
          ...db.users[index],
          ...patch,
          id: db.users[index].id,
          createdAt: db.users[index].createdAt,
        };
        db.users[index] = updated;
        return updated;
      },
    },

    callEvents: {
      async listByTenant(tenantId: string): Promise<CallEvent[]> {
        return db.callEvents
          .filter((e) => e.tenantId === tenantId)
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      },
      async findByIdempotencyKey(
        tenantId: string,
        idempotencyKey: string,
      ): Promise<CallEvent | null> {
        return (
          db.callEvents.find(
            (e) =>
              e.tenantId === tenantId && e.idempotencyKey === idempotencyKey,
          ) ?? null
        );
      },
      async findByExternalEventId(
        tenantId: string,
        externalEventId: string,
      ): Promise<CallEvent | null> {
        return (
          db.callEvents.find(
            (e) =>
              e.tenantId === tenantId && e.externalEventId === externalEventId,
          ) ?? null
        );
      },
      async save(tenantId: string, event: CallEvent): Promise<CallEvent> {
        if (event.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while saving call event');
        }
        const index = db.callEvents.findIndex(
          (e) => e.tenantId === tenantId && e.id === event.id,
        );
        if (index >= 0) {
          db.callEvents[index] = event;
        } else {
          db.callEvents.push(event);
        }
        return event;
      },
    },

    leads: {
      async listByTenant(
        tenantId: string,
        filter?: { status?: LeadStatus | 'all'; search?: string },
      ): Promise<Lead[]> {
        const query = normalizeSearch(filter?.search);
        const status = filter?.status ?? 'all';
        return db.leads
          .filter((lead) => lead.tenantId === tenantId)
          .filter((lead) => status === 'all' || lead.status === status)
          .filter((lead) => {
            if (!query) return true;
            return (
              lead.customerName.toLowerCase().includes(query) ||
              lead.customerPhone.toLowerCase().includes(query) ||
              lead.serviceRequested.toLowerCase().includes(query)
            );
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async findById(tenantId: string, leadId: string): Promise<Lead | null> {
        return (
          db.leads.find((l) => l.tenantId === tenantId && l.id === leadId) ??
          null
        );
      },
      async save(tenantId: string, lead: Lead): Promise<Lead> {
        if (lead.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while saving lead');
        }
        const index = db.leads.findIndex(
          (l) => l.tenantId === tenantId && l.id === lead.id,
        );
        if (index >= 0) {
          db.leads[index] = lead;
        } else {
          db.leads.push(lead);
        }
        return lead;
      },
    },

    conversations: {
      async findByLeadId(
        tenantId: string,
        leadId: string,
      ): Promise<Conversation | null> {
        return (
          db.conversations.find(
            (c) => c.tenantId === tenantId && c.leadId === leadId,
          ) ?? null
        );
      },
      async listMessages(
        tenantId: string,
        conversationId: string,
      ): Promise<Message[]> {
        return db.messages
          .filter(
            (m) =>
              m.tenantId === tenantId && m.conversationId === conversationId,
          )
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      },
      async saveConversation(
        tenantId: string,
        conversation: Conversation,
      ): Promise<Conversation> {
        if (conversation.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while saving conversation');
        }
        const index = db.conversations.findIndex(
          (c) => c.tenantId === tenantId && c.id === conversation.id,
        );
        if (index >= 0) {
          db.conversations[index] = conversation;
        } else {
          db.conversations.push(conversation);
        }
        return conversation;
      },
      async appendMessage(
        tenantId: string,
        message: Message,
      ): Promise<Message> {
        if (message.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while appending message');
        }
        db.messages.push(message);
        return message;
      },
    },

    consents: {
      async findLatestByPhone(
        tenantId: string,
        phoneNumber: string,
      ): Promise<ConsentRecord | null> {
        const matches = db.consents
          .filter(
            (c) => c.tenantId === tenantId && c.phoneNumber === phoneNumber,
          )
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
        return matches[0] ?? null;
      },
      async listByTenant(tenantId: string): Promise<ConsentRecord[]> {
        return db.consents
          .filter((c) => c.tenantId === tenantId)
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
      },
      async record(
        tenantId: string,
        entry: ConsentRecord,
      ): Promise<ConsentRecord> {
        if (entry.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while recording consent');
        }
        db.consents.push(entry);
        return entry;
      },
    },

    suppressions: {
      async isSuppressed(
        tenantId: string,
        phoneNumber: string,
      ): Promise<boolean> {
        return db.suppressions.some(
          (s) => s.tenantId === tenantId && s.phoneNumber === phoneNumber,
        );
      },
      async listByTenant(tenantId: string): Promise<SuppressionEntry[]> {
        return db.suppressions
          .filter((s) => s.tenantId === tenantId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async add(
        tenantId: string,
        entry: SuppressionEntry,
      ): Promise<SuppressionEntry> {
        if (entry.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while adding suppression');
        }
        db.suppressions.push(entry);
        return entry;
      },
      async remove(
        tenantId: string,
        suppressionId: string,
      ): Promise<SuppressionEntry | null> {
        const index = db.suppressions.findIndex(
          (s) => s.tenantId === tenantId && s.id === suppressionId,
        );
        if (index < 0) return null;
        const [removed] = db.suppressions.splice(index, 1);
        return removed ?? null;
      },
    },

    auditLogs: {
      async append(entry: AuditLog): Promise<AuditLog> {
        db.auditLogs.push(entry);
        return entry;
      },
      async listByTenant(tenantId: string): Promise<AuditLog[]> {
        return db.auditLogs
          .filter((a) => a.tenantId === tenantId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async listAll(): Promise<AuditLog[]> {
        return [...db.auditLogs].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        );
      },
    },

    subscriptions: {
      async findByTenant(tenantId: string): Promise<Subscription | null> {
        return db.subscriptions.find((s) => s.tenantId === tenantId) ?? null;
      },
      async save(subscription: Subscription): Promise<Subscription> {
        const index = db.subscriptions.findIndex(
          (s) => s.tenantId === subscription.tenantId,
        );
        if (index >= 0) {
          db.subscriptions[index] = subscription;
        } else {
          db.subscriptions.push(subscription);
        }
        return subscription;
      },
    },

    integrations: {
      async listByTenant(tenantId: string): Promise<IntegrationConfig[]> {
        return db.integrations.filter((i) => i.tenantId === tenantId);
      },
      async seedForTenant(configs: IntegrationConfig[]): Promise<void> {
        db.integrations.push(...configs);
      },
    },

    notifications: {
      async listByTenant(tenantId: string): Promise<OwnerNotification[]> {
        return db.notifications
          .filter((n) => n.tenantId === tenantId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async record(
        tenantId: string,
        notification: OwnerNotification,
      ): Promise<OwnerNotification> {
        if (notification.tenantId !== tenantId) {
          throw new Error('Tenant mismatch while recording notification');
        }
        db.notifications.push(notification);
        return notification;
      },
    },
  };
}

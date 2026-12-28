import crypto from 'node:crypto';
import { getPlanByTier } from '../../shared/domain/pricing.ts';
import type {
  PlanTier,
  QualificationResult,
  User,
} from '../../shared/domain/types.ts';
import type {
  IncomingCallPayload,
  ProviderRegistry,
  SchedulingSlot,
  SessionRecord,
  SmsDispatchRequest,
  SmsDispatchResult,
} from '../ports/providers.ts';

export function createMockProviders(): ProviderRegistry {
  const sessions = new Map<string, SessionRecord>();

  return {
    auth: {
      name: 'MockAuthProvider',
      mode: 'mock',
      async createSession(user: User): Promise<SessionRecord> {
        const record: SessionRecord = {
          token: crypto.randomBytes(32).toString('hex'),
          userId: user.id,
          createdAt: new Date().toISOString(),
        };
        sessions.set(record.token, record);
        return record;
      },
      async resolveSession(token: string): Promise<SessionRecord | null> {
        return sessions.get(token) ?? null;
      },
      async revokeSession(token: string): Promise<void> {
        sessions.delete(token);
      },
    },

    telephony: {
      name: 'MockTelephonyProvider',
      mode: 'mock',
      async normalizeEvent(
        payload: IncomingCallPayload,
      ): Promise<IncomingCallPayload> {
        return {
          externalEventId: payload.externalEventId.trim(),
          idempotencyKey: payload.idempotencyKey.trim(),
          fromPhone: payload.fromPhone.trim(),
          toPhone: payload.toPhone.trim(),
          outcome: payload.outcome,
          durationSeconds: Math.max(0, Math.round(payload.durationSeconds)),
        };
      },
    },

    sms: {
      name: 'MockSmsProvider',
      mode: 'mock',
      liveMessagingEnabled: false,
      async sendRecoverySms(
        _request: SmsDispatchRequest,
      ): Promise<SmsDispatchResult> {
        return {
          messageId: `sim_sms_${crypto.randomUUID()}`,
          status: 'simulated_queued',
          simulated: true,
          dispatchedAt: new Date().toISOString(),
        };
      },
    },

    aiQualification: {
      name: 'MockAiQualificationProvider',
      mode: 'mock',
      async qualifyTranscript(
        trade: string,
        messages: string[],
      ): Promise<QualificationResult> {
        const combined = messages.join(' ').trim();
        const lower = combined.toLowerCase();

        let serviceNeeded = `${trade.replace('_', ' ')} service inquiry`;
        if (lower.includes('water heater')) {
          serviceNeeded = 'Water heater repair / inspection';
        } else if (lower.includes('burst pipe') || lower.includes('flood')) {
          serviceNeeded = 'Emergency pipe leak / flooding';
        } else if (lower.includes('drain') || lower.includes('sewer') || lower.includes('clog')) {
          serviceNeeded = 'Drain / sewer service';
        } else if (lower.includes('furnace') || lower.includes('no heat') || lower.includes('heat pump')) {
          serviceNeeded = 'Heating / heat pump diagnostic';
        } else if (lower.includes('ac ') || lower.includes('air condition') || lower.includes('cooling')) {
          serviceNeeded = 'Air conditioning repair';
        } else if (lower.includes('panel') || lower.includes('breaker') || lower.includes('outlet') || lower.includes('power')) {
          serviceNeeded = 'Electrical diagnostic / panel service';
        } else if (lower.includes('roof') || lower.includes('shingle')) {
          serviceNeeded = 'Roof leak / inspection';
        } else if (lower.includes('tree') || lower.includes('branch') || lower.includes('limb')) {
          serviceNeeded = 'Tree removal / hazard assessment';
        } else if (lower.includes('leak')) {
          serviceNeeded = 'Leak inspection & repair';
        }

        let urgency: QualificationResult['urgency'] = 'this_week';
        if (
          lower.includes('emergency') ||
          lower.includes('flood') ||
          lower.includes('burst') ||
          lower.includes('spark') ||
          lower.includes('smoke') ||
          lower.includes('gas') ||
          lower.includes('no heat') ||
          lower.includes('power out') ||
          lower.includes('tree down')
        ) {
          urgency = 'emergency';
        } else if (
          lower.includes('today') ||
          lower.includes('asap') ||
          lower.includes('right now') ||
          lower.includes('urgent') ||
          lower.includes('leaking')
        ) {
          urgency = 'same_day';
        } else if (
          lower.includes('quote') ||
          lower.includes('estimate') ||
          lower.includes('next month') ||
          lower.includes('whenever')
        ) {
          urgency = 'flexible';
        }

        let preferredCallbackWindow = 'Next available business window';
        if (lower.includes('morning') || lower.includes('am')) {
          preferredCallbackWindow = 'Morning window requested';
        } else if (lower.includes('afternoon') || lower.includes('pm') || lower.includes('before 5')) {
          preferredCallbackWindow = 'Afternoon window requested';
        } else if (lower.includes('evening')) {
          preferredCallbackWindow = 'Evening callback requested';
        } else if (urgency === 'emergency') {
          preferredCallbackWindow = 'Immediate callback recommended';
        }

        const snippet =
          combined.length > 160 ? `${combined.slice(0, 157)}...` : combined;

        return {
          serviceNeeded,
          urgency,
          locationNote: 'Service address to be confirmed during owner callback',
          preferredCallbackWindow,
          summary: `Mock qualification (${trade}): "${snippet}". Classified as ${urgency.replace('_', ' ')} priority — live Gemini provider is disabled in MVP.`,
          confidenceLabel: lower.length > 35 ? 'high' : 'medium',
        };
      },
    },

    notifications: {
      name: 'MockNotificationProvider',
      mode: 'mock',
      async notifyOwner(): Promise<{
        notificationId: string;
        simulated: true;
      }> {
        return {
          notificationId: `sim_ntf_${crypto.randomUUID()}`,
          simulated: true,
        };
      },
    },

    scheduling: {
      name: 'MockSchedulingProvider',
      mode: 'mock',
      async listAvailableSlots(_tenantId: string): Promise<SchedulingSlot[]> {
        return [
          {
            slotId: 'slot-morning',
            startsAt: '2026-12-28T17:00:00.000Z',
            endsAt: '2026-12-28T19:00:00.000Z',
            label: 'Tomorrow 9:00 AM – 11:00 AM',
          },
          {
            slotId: 'slot-afternoon',
            startsAt: '2026-12-28T21:00:00.000Z',
            endsAt: '2026-12-28T23:00:00.000Z',
            label: 'Tomorrow 1:00 PM – 3:00 PM',
          },
        ];
      },
    },

    billing: {
      name: 'MockBillingProvider',
      mode: 'mock',
      async previewPlanChange(
        _tenantId: string,
        targetTier: PlanTier,
      ): Promise<{ monthlyPriceCents: number; livePaymentCharged: false }> {
        const plan = getPlanByTier(targetTier);
        return {
          monthlyPriceCents: plan.monthlyPriceCents,
          livePaymentCharged: false,
        };
      },
    },
  };
}

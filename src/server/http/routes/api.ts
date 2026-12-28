import express from 'express';
import {
  ONBOARDING_FEE_CENTS,
  PRICING_PLANS,
} from '../../../shared/domain/pricing.ts';
import {
  createConsentSchema,
  createSessionSchema,
  createSuppressionSchema,
  createTeamMemberSchema,
  createTenantSchema,
  leadQuerySchema,
  simulateCallEventSchema,
  simulateCustomerReplySchema,
  tenantIdParamSchema,
  updateBusinessSettingsSchema,
  updateTeamMemberSchema,
  updateTenantLifecycleSchema,
} from '../../../shared/domain/schemas.ts';
import { ServiceError } from '../../application/managementService.ts';
import { requireTenantId } from '../../application/tenantContext.ts';
import type { AppContainer } from '../../infrastructure/container.ts';
import {
  createRequireAuth,
  requireActiveTenant,
  requireRoles,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';

function handleServiceError(res: express.Response, err: unknown, fallback: string): void {
  if (err instanceof ServiceError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: fallback });
}

export function createApiRouter(container: AppContainer): express.Router {
  const router = express.Router();
  const requireAuth = createRequireAuth(container);

  // Public health check (no secrets or PII)
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'lead-recovery-system',
      phase: 3,
      persistenceMode: 'in_memory',
      liveMessagingEnabled: false,
      providers: {
        auth: container.providers.auth.name,
        telephony: container.providers.telephony.name,
        sms: container.providers.sms.name,
        aiQualification: container.providers.aiQualification.name,
        notifications: container.providers.notifications.name,
        scheduling: container.providers.scheduling.name,
        billing: container.providers.billing.name,
      },
    });
  });

  // Selectable demo role profiles for MVP testing
  router.get('/auth/profiles', async (_req, res) => {
    try {
      const [users, tenants] = await Promise.all([
        container.repositories.users.listDemoProfiles(),
        container.repositories.tenants.listAll(),
      ]);

      const tenantMap = new Map(tenants.map((t) => [t.id, t]));
      const profiles = users
        .filter((u) => u.active)
        .map((user) => ({
          user,
          tenant: user.tenantId ? tenantMap.get(user.tenantId) ?? null : null,
        }));

      res.json({ profiles });
    } catch {
      res.status(500).json({ error: 'Unable to load available profiles.' });
    }
  });

  // Mint server-side opaque Bearer token for selected demo user
  router.post('/auth/session', async (req, res) => {
    const parsed = createSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid session request payload.',
      });
      return;
    }

    try {
      const user = await container.repositories.users.findById(
        parsed.data.userId,
      );
      if (!user) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }

      if (!user.active) {
        res.status(403).json({
          error: 'This account is deactivated and cannot start a session.',
        });
        return;
      }

      const session = await container.providers.auth.createSession(user);
      const tenant = user.tenantId
        ? await container.repositories.tenants.findById(user.tenantId)
        : null;

      await container.services.audit.record({
        actor: user,
        tenantId: user.tenantId,
        action: 'auth.session_created',
        resourceType: 'session',
        resourceId: user.id,
        details: `Demo bearer session initialized for role ${user.role}.`,
      });

      res.status(201).json({
        token: session.token,
        user,
        tenant,
      });
    } catch {
      res.status(500).json({ error: 'Unable to initialize session.' });
    }
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      user: req.auth!.user,
      tenant: req.auth!.tenant,
    });
  });

  router.post(
    '/auth/logout',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        await container.providers.auth.revokeSession(req.auth!.token);
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: 'Unable to end session.' });
      }
    },
  );

  // Helper: resolve scoped tenant ID safely
  async function resolveWorkspaceTenantId(
    req: AuthenticatedRequest,
  ): Promise<string | null> {
    const ownTenantId = requireTenantId(req.auth!);
    if (ownTenantId) {
      return ownTenantId;
    }

    if (req.auth!.user.role === 'PLATFORM_ADMIN') {
      const requested =
        typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
      if (requested) {
        const parsed = tenantIdParamSchema.safeParse({ id: requested });
        if (parsed.success) {
          const exists = await container.repositories.tenants.findById(
            parsed.data.id,
          );
          if (exists) {
            return exists.id;
          }
        }
      }
      const allTenants = await container.repositories.tenants.listAll();
      return allTenants[0]?.id ?? null;
    }

    return null;
  }

  router.get(
    '/workspace/summary',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const summary =
          await container.services.system.getWorkspaceSummary(tenantId);
        if (!summary) {
          res.status(404).json({ error: 'Workspace not found.' });
          return;
        }

        res.json(summary);
      } catch {
        res.status(500).json({ error: 'Unable to load workspace summary.' });
      }
    },
  );

  router.get(
    '/workspace/leads',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const parsed = leadQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid lead filter parameters.' });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const leads = await container.repositories.leads.listByTenant(
          tenantId,
          {
            status: parsed.data.status,
            search: parsed.data.search,
          },
        );

        res.json({ tenantId, leads });
      } catch {
        res.status(500).json({ error: 'Unable to load leads.' });
      }
    },
  );

  router.get(
    '/workspace/leads/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const parsed = tenantIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid lead identifier.' });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const lead = await container.repositories.leads.findById(
          tenantId,
          parsed.data.id,
        );
        if (!lead) {
          res.status(404).json({ error: 'Lead not found in this workspace.' });
          return;
        }

        const conversation =
          await container.repositories.conversations.findByLeadId(
            tenantId,
            lead.id,
          );
        const messages = conversation
          ? await container.repositories.conversations.listMessages(
              tenantId,
              conversation.id,
            )
          : [];

        res.json({ lead, conversation, messages });
      } catch {
        res.status(500).json({ error: 'Unable to load lead details.' });
      }
    },
  );

  // Phase 2: Business Settings
  router.get(
    '/workspace/settings',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const tenant = await container.repositories.tenants.findById(tenantId);
        if (!tenant) {
          res.status(404).json({ error: 'Tenant not found.' });
          return;
        }

        res.json({ tenant });
      } catch {
        res.status(500).json({ error: 'Unable to load business settings.' });
      }
    },
  );

  router.patch(
    '/workspace/settings',
    requireAuth,
    requireActiveTenant,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = updateBusinessSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ??
            'Invalid business settings payload.',
        });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const tenant = await container.services.management.updateBusinessSettings(
          req.auth!.user,
          tenantId,
          parsed.data,
        );
        res.json({ tenant });
      } catch (err) {
        handleServiceError(res, err, 'Unable to save business settings.');
      }
    },
  );

  // Phase 2: Team Management
  router.get(
    '/workspace/team',
    requireAuth,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const members =
          await container.repositories.users.listByTenant(tenantId);
        res.json({ tenantId, members });
      } catch {
        res.status(500).json({ error: 'Unable to load team members.' });
      }
    },
  );

  router.post(
    '/workspace/team',
    requireAuth,
    requireActiveTenant,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = createTeamMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ?? 'Invalid team member payload.',
        });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const member = await container.services.management.addTeamMember(
          req.auth!.user,
          tenantId,
          parsed.data,
        );
        res.status(201).json({ member });
      } catch (err) {
        handleServiceError(res, err, 'Unable to add team member.');
      }
    },
  );

  router.patch(
    '/workspace/team/:id',
    requireAuth,
    requireActiveTenant,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      const paramParsed = tenantIdParamSchema.safeParse(req.params);
      if (!paramParsed.success) {
        res.status(400).json({ error: 'Invalid user identifier.' });
        return;
      }

      const bodyParsed = updateTeamMemberSchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({
          error:
            bodyParsed.error.issues[0]?.message ??
            'Invalid team update payload.',
        });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const member = await container.services.management.updateTeamMember(
          req.auth!.user,
          tenantId,
          paramParsed.data.id,
          bodyParsed.data,
        );
        res.json({ member });
      } catch (err) {
        handleServiceError(res, err, 'Unable to update team member.');
      }
    },
  );

  // Phase 2: Consent Policy & Suppression List
  router.get(
    '/workspace/consents',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const consents =
          await container.repositories.consents.listByTenant(tenantId);
        res.json({ tenantId, consents });
      } catch {
        res.status(500).json({ error: 'Unable to load consent records.' });
      }
    },
  );

  router.post(
    '/workspace/consents',
    requireAuth,
    requireActiveTenant,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = createConsentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ?? 'Invalid consent record payload.',
        });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const consent = await container.services.management.recordConsent(
          req.auth!.user,
          tenantId,
          parsed.data,
        );
        res.status(201).json({ consent });
      } catch (err) {
        handleServiceError(res, err, 'Unable to record consent.');
      }
    },
  );

  router.get(
    '/workspace/suppressions',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const suppressions =
          await container.repositories.suppressions.listByTenant(tenantId);
        res.json({ tenantId, suppressions });
      } catch {
        res.status(500).json({ error: 'Unable to load suppression list.' });
      }
    },
  );

  router.post(
    '/workspace/suppressions',
    requireAuth,
    requireActiveTenant,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = createSuppressionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ?? 'Invalid suppression payload.',
        });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const suppression = await container.services.management.addSuppression(
          req.auth!.user,
          tenantId,
          parsed.data,
        );
        res.status(201).json({ suppression });
      } catch (err) {
        handleServiceError(res, err, 'Unable to add suppression entry.');
      }
    },
  );

  router.delete(
    '/workspace/suppressions/:id',
    requireAuth,
    requireActiveTenant,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = tenantIdParamSchema.safeParse(req.params);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid suppression identifier.' });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const removed = await container.services.management.removeSuppression(
          req.auth!.user,
          tenantId,
          parsed.data.id,
        );
        res.json({ removed });
      } catch (err) {
        handleServiceError(res, err, 'Unable to remove suppression entry.');
      }
    },
  );

  // Phase 3: Simulation Lab & Telephony Webhook Intake
  router.get(
    '/workspace/simulation/state',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const [callEvents, notifications, leads, suppressions] =
          await Promise.all([
            container.repositories.callEvents.listByTenant(tenantId),
            container.repositories.notifications.listByTenant(tenantId),
            container.repositories.leads.listByTenant(tenantId),
            container.repositories.suppressions.listByTenant(tenantId),
          ]);

        res.json({
          tenantId,
          liveMessagingEnabled: false,
          callEvents,
          notifications,
          leads,
          suppressedPhones: suppressions.map((s) => s.phoneNumber),
        });
      } catch {
        res.status(500).json({ error: 'Unable to load simulation state.' });
      }
    },
  );

  const handleCallIntake = async (
    req: AuthenticatedRequest,
    res: express.Response,
  ): Promise<void> => {
    const parsed = simulateCallEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          parsed.error.issues[0]?.message ?? 'Invalid call event payload.',
      });
      return;
    }

    try {
      const tenantId = await resolveWorkspaceTenantId(req);
      if (!tenantId) {
        res.status(404).json({ error: 'No tenant workspace available.' });
        return;
      }

      const result = await container.services.pipeline.ingestCallEvent(
        req.auth!.user,
        tenantId,
        parsed.data,
      );
      res.status(result.decision === 'duplicate_ignored' ? 200 : 201).json(result);
    } catch (err) {
      handleServiceError(res, err, 'Unable to process call event.');
    }
  };

  router.post(
    '/webhooks/telephony',
    requireAuth,
    requireActiveTenant,
    handleCallIntake,
  );

  router.post(
    '/workspace/simulation/call',
    requireAuth,
    requireActiveTenant,
    handleCallIntake,
  );

  router.post(
    '/workspace/simulation/reply',
    requireAuth,
    requireActiveTenant,
    async (req: AuthenticatedRequest, res) => {
      const parsed = simulateCustomerReplySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ??
            'Invalid customer reply payload.',
        });
        return;
      }

      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const result = await container.services.pipeline.processCustomerReply(
          req.auth!.user,
          tenantId,
          parsed.data,
        );
        res.status(201).json(result);
      } catch (err) {
        handleServiceError(res, err, 'Unable to process simulated reply.');
      }
    },
  );

  router.get(
    '/workspace/integrations',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const integrations =
          await container.repositories.integrations.listByTenant(tenantId);
        res.json({
          tenantId,
          liveMessagingEnabled: false,
          integrations,
        });
      } catch {
        res.status(500).json({ error: 'Unable to load integration settings.' });
      }
    },
  );

  router.get(
    '/workspace/subscription',
    requireAuth,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const tenantId = await resolveWorkspaceTenantId(req);
        if (!tenantId) {
          res.status(404).json({ error: 'No tenant workspace available.' });
          return;
        }

        const subscription =
          await container.repositories.subscriptions.findByTenant(tenantId);
        res.json({
          tenantId,
          subscription,
          plans: PRICING_PLANS,
          onboardingFeeCents: ONBOARDING_FEE_CENTS,
          paymentsEnabled: false,
        });
      } catch {
        res.status(500).json({ error: 'Unable to load subscription details.' });
      }
    },
  );

  // Platform Administrator only: cross-tenant directory & lifecycle controls
  router.get(
    '/platform/tenants',
    requireAuth,
    requireRoles(['PLATFORM_ADMIN']),
    async (_req, res) => {
      try {
        const tenants = await container.services.system.listPlatformTenants();
        res.json({ tenants });
      } catch {
        res.status(500).json({ error: 'Unable to load platform tenants.' });
      }
    },
  );

  router.post(
    '/platform/tenants',
    requireAuth,
    requireRoles(['PLATFORM_ADMIN']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = createTenantSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ?? 'Invalid tenant payload.',
        });
        return;
      }

      try {
        const result = await container.services.management.createTenant(
          req.auth!.user,
          parsed.data,
        );
        res.status(201).json(result);
      } catch (err) {
        handleServiceError(res, err, 'Unable to provision tenant.');
      }
    },
  );

  router.patch(
    '/platform/tenants/:id',
    requireAuth,
    requireRoles(['PLATFORM_ADMIN']),
    async (req: AuthenticatedRequest, res) => {
      const paramParsed = tenantIdParamSchema.safeParse(req.params);
      if (!paramParsed.success) {
        res.status(400).json({ error: 'Invalid tenant identifier.' });
        return;
      }

      const bodyParsed = updateTenantLifecycleSchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({
          error:
            bodyParsed.error.issues[0]?.message ??
            'Invalid tenant lifecycle payload.',
        });
        return;
      }

      try {
        const tenant =
          await container.services.management.updateTenantLifecycle(
            req.auth!.user,
            paramParsed.data.id,
            bodyParsed.data,
          );
        res.json({ tenant });
      } catch (err) {
        handleServiceError(res, err, 'Unable to update tenant lifecycle.');
      }
    },
  );

  // Audit logs: Platform Admin sees all tenants; Business Owner sees own tenant only; Employee denied (403)
  router.get(
    '/platform/audit-logs',
    requireAuth,
    requireRoles(['PLATFORM_ADMIN', 'BUSINESS_OWNER']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const logs =
          req.auth!.user.role === 'PLATFORM_ADMIN'
            ? await container.repositories.auditLogs.listAll()
            : await container.repositories.auditLogs.listByTenant(
                req.auth!.user.tenantId!,
              );
        res.json({ scope: req.auth!.user.role, logs });
      } catch {
        res.status(500).json({ error: 'Unable to load audit logs.' });
      }
    },
  );

  return router;
}

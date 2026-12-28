import crypto from 'node:crypto';
import type {
  SimulateCallEventInput,
  SimulateCustomerReplyInput,
} from '../../shared/domain/schemas.ts';
import type {
  CallEvent,
  Conversation,
  Lead,
  OwnerNotification,
  PipelineCallResult,
  PipelineReplyResult,
  PipelineStepTrace,
  User,
} from '../../shared/domain/types.ts';
import type { ProviderRegistry } from '../ports/providers.ts';
import type { RepositoryRegistry } from '../ports/repositories.ts';
import type { AuditService } from './auditService.ts';
import { ServiceError } from './managementService.ts';

const OPT_OUT_PATTERNS = [
  'stop',
  'unsubscribe',
  'cancel',
  'end',
  'quit',
  'opt out',
  'opt-out',
];

function isOptOutMessage(body: string): boolean {
  const normalized = body.trim().toLowerCase();
  if (OPT_OUT_PATTERNS.includes(normalized)) {
    return true;
  }
  return /\b(stop|unsubscribe|opt[- ]?out)\b/.test(normalized);
}

export class RecoveryPipelineService {
  private readonly repositories: RepositoryRegistry;
  private readonly providers: ProviderRegistry;
  private readonly audit: AuditService;

  constructor(
    repositories: RepositoryRegistry,
    providers: ProviderRegistry,
    audit: AuditService,
  ) {
    this.repositories = repositories;
    this.providers = providers;
    this.audit = audit;
  }

  async ingestCallEvent(
    actor: User,
    tenantId: string,
    input: SimulateCallEventInput,
  ): Promise<PipelineCallResult> {
    const startedMs = Date.now();
    const tenant = await this.repositories.tenants.findById(tenantId);
    if (!tenant) {
      throw new ServiceError(404, 'Tenant workspace not found.');
    }

    const normalized = await this.providers.telephony.normalizeEvent({
      externalEventId: input.externalEventId,
      idempotencyKey: input.idempotencyKey,
      fromPhone: input.fromPhone,
      toPhone: tenant.phoneNumber,
      outcome: input.outcome,
      durationSeconds: input.durationSeconds,
    });

    const steps: PipelineStepTrace[] = [];

    // 1. Deduplication & idempotency check
    const existingByEventId =
      await this.repositories.callEvents.findByExternalEventId(
        tenantId,
        normalized.externalEventId,
      );
    const existingByIdem =
      existingByEventId ??
      (await this.repositories.callEvents.findByIdempotencyKey(
        tenantId,
        normalized.idempotencyKey,
      ));

    if (existingByIdem) {
      const reason = `Duplicate event ignored (matched existing call event ${existingByIdem.externalEventId}).`;
      steps.push({
        step: 'Idempotency & Deduplication',
        status: 'duplicate',
        detail: reason,
      });

      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.duplicate_ignored',
        resourceType: 'call_event',
        resourceId: existingByIdem.id,
        details: reason,
      });

      return {
        decision: 'duplicate_ignored',
        reason,
        callEvent: existingByIdem,
        lead: null,
        responseTimeSeconds: null,
        smsMessageId: null,
        steps,
        simulated: true,
      };
    }

    steps.push({
      step: 'Idempotency & Deduplication',
      status: 'passed',
      detail: `Unique event (${normalized.externalEventId}) and idempotency key accepted.`,
    });

    const receivedAt = new Date().toISOString();
    const baseCallEvent: CallEvent = {
      id: `call_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      externalEventId: normalized.externalEventId,
      idempotencyKey: normalized.idempotencyKey,
      fromPhone: normalized.fromPhone,
      toPhone: normalized.toPhone,
      outcome: normalized.outcome,
      durationSeconds: normalized.durationSeconds,
      receivedAt,
      eligibilityReason: null,
      processed: true,
    };

    // 2. Unanswered call detection
    if (normalized.outcome === 'answered') {
      const reason = 'Call was answered; no recovery outreach required.';
      steps.push({
        step: 'Unanswered Call Check',
        status: 'skipped',
        detail: reason,
      });

      const saved = await this.repositories.callEvents.save(tenantId, {
        ...baseCallEvent,
        eligibilityReason: reason,
      });

      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.call_answered_ignored',
        resourceType: 'call_event',
        resourceId: saved.id,
        details: reason,
      });

      return {
        decision: 'ignored_answered',
        reason,
        callEvent: saved,
        lead: null,
        responseTimeSeconds: null,
        smsMessageId: null,
        steps,
        simulated: true,
      };
    }

    steps.push({
      step: 'Unanswered Call Check',
      status: 'passed',
      detail: `Call outcome "${normalized.outcome}" qualifies for eligibility evaluation.`,
    });

    // Optional explicit opt-in consent recording from the Simulation Lab UI
    if (input.recordOptInConsent) {
      await this.repositories.consents.record(tenantId, {
        id: `consent_${crypto.randomUUID().slice(0, 8)}`,
        tenantId,
        phoneNumber: normalized.fromPhone,
        status: 'granted',
        source: 'simulation_explicit_opt_in',
        recordedAt: receivedAt,
      });
    }

    // 3. Tenant recovery toggle check
    if (!tenant.smsRecoveryEnabled) {
      const reason =
        'Blocked: simulated recovery SMS workflow is disabled in Business Settings.';
      steps.push({
        step: 'Workspace Recovery Toggle',
        status: 'blocked',
        detail: reason,
      });

      const saved = await this.repositories.callEvents.save(tenantId, {
        ...baseCallEvent,
        eligibilityReason: reason,
      });

      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.blocked_disabled',
        resourceType: 'call_event',
        resourceId: saved.id,
        details: reason,
      });

      return {
        decision: 'blocked_disabled',
        reason,
        callEvent: saved,
        lead: null,
        responseTimeSeconds: null,
        smsMessageId: null,
        steps,
        simulated: true,
      };
    }

    steps.push({
      step: 'Workspace Recovery Toggle',
      status: 'passed',
      detail: 'Simulated recovery workflow is enabled for this tenant.',
    });

    // 4. Business hours check
    if (!input.withinBusinessHours) {
      const reason =
        'Blocked: call arrived outside configured business hours window.';
      steps.push({
        step: 'Business Hours Gate',
        status: 'blocked',
        detail: reason,
      });

      const saved = await this.repositories.callEvents.save(tenantId, {
        ...baseCallEvent,
        eligibilityReason: reason,
      });

      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.blocked_after_hours',
        resourceType: 'call_event',
        resourceId: saved.id,
        details: reason,
      });

      return {
        decision: 'blocked_after_hours',
        reason,
        callEvent: saved,
        lead: null,
        responseTimeSeconds: null,
        smsMessageId: null,
        steps,
        simulated: true,
      };
    }

    steps.push({
      step: 'Business Hours Gate',
      status: 'passed',
      detail: `Within ${tenant.businessHoursSummary}.`,
    });

    // 5. Suppression list check
    const isSuppressed = await this.repositories.suppressions.isSuppressed(
      tenantId,
      normalized.fromPhone,
    );
    if (isSuppressed) {
      const reason = `Blocked: ${normalized.fromPhone} appears on the tenant suppression list.`;
      steps.push({
        step: 'Suppression Check (STOP / DNC)',
        status: 'blocked',
        detail: reason,
      });

      const savedEvent = await this.repositories.callEvents.save(tenantId, {
        ...baseCallEvent,
        eligibilityReason: reason,
      });

      const suppressedLead: Lead = {
        id: `lead_${crypto.randomUUID().slice(0, 8)}`,
        tenantId,
        callEventId: savedEvent.id,
        customerName: input.callerName || 'Unknown Caller',
        customerPhone: normalized.fromPhone,
        status: 'suppressed',
        serviceRequested: 'Blocked (suppressed number)',
        urgency: 'flexible',
        consentStatus: 'revoked',
        responseTimeSeconds: null,
        humanTakeoverActive: false,
        assignedUserId: null,
        estimatedValueCents: null,
        recoveredRevenueCents: null,
        summary: reason,
        createdAt: receivedAt,
        updatedAt: receivedAt,
      };
      await this.repositories.leads.save(tenantId, suppressedLead);

      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.blocked_suppressed',
        resourceType: 'call_event',
        resourceId: savedEvent.id,
        details: reason,
      });

      return {
        decision: 'blocked_suppressed',
        reason,
        callEvent: savedEvent,
        lead: suppressedLead,
        responseTimeSeconds: null,
        smsMessageId: null,
        steps,
        simulated: true,
      };
    }

    steps.push({
      step: 'Suppression Check (STOP / DNC)',
      status: 'passed',
      detail: 'Caller number is not suppressed.',
    });

    // 6. Explicit consent check (missed call never implies SMS consent)
    const latestConsent = await this.repositories.consents.findLatestByPhone(
      tenantId,
      normalized.fromPhone,
    );
    if (!latestConsent || latestConsent.status !== 'granted') {
      const consentState = latestConsent ? latestConsent.status : 'none';
      const reason = `Blocked: no granted SMS consent recorded for ${normalized.fromPhone} (current: ${consentState}).`;
      steps.push({
        step: 'Consent Verification',
        status: 'blocked',
        detail: reason,
      });

      const savedEvent = await this.repositories.callEvents.save(tenantId, {
        ...baseCallEvent,
        eligibilityReason: reason,
      });

      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.blocked_no_consent',
        resourceType: 'call_event',
        resourceId: savedEvent.id,
        details: reason,
      });

      return {
        decision: 'blocked_no_consent',
        reason,
        callEvent: savedEvent,
        lead: null,
        responseTimeSeconds: null,
        smsMessageId: null,
        steps,
        simulated: true,
      };
    }

    steps.push({
      step: 'Consent Verification',
      status: 'passed',
      detail: `Granted consent verified (source: ${latestConsent.source}).`,
    });

    // 7. Dispatch simulated recovery SMS within 60-second SLA
    const smsResult = await this.providers.sms.sendRecoverySms({
      tenantId,
      toPhone: normalized.fromPhone,
      body: tenant.recoverySmsTemplate,
      idempotencyKey: normalized.idempotencyKey,
    });

    const elapsedSeconds = Math.max(
      1,
      Math.min(60, Math.ceil((Date.now() - startedMs) / 1000)),
    );

    steps.push({
      step: 'Simulated Recovery SMS (60s SLA)',
      status: 'passed',
      detail: `Dispatched simulated message ${smsResult.messageId} in ${elapsedSeconds}s (live SMS disabled).`,
    });

    const savedEvent = await this.repositories.callEvents.save(tenantId, {
      ...baseCallEvent,
      eligibilityReason: `Eligible: simulated recovery SMS queued in ${elapsedSeconds}s`,
    });

    const leadId = `lead_${crypto.randomUUID().slice(0, 8)}`;
    const newLead: Lead = {
      id: leadId,
      tenantId,
      callEventId: savedEvent.id,
      customerName: input.callerName || 'Recovered Caller',
      customerPhone: normalized.fromPhone,
      status: 'contacted',
      serviceRequested: 'Awaiting customer reply',
      urgency: 'this_week',
      consentStatus: 'granted',
      responseTimeSeconds: elapsedSeconds,
      humanTakeoverActive: false,
      assignedUserId: null,
      estimatedValueCents: null,
      recoveredRevenueCents: null,
      summary:
        'Simulated recovery SMS dispatched after missed call. Waiting for caller reply to run qualification.',
      createdAt: receivedAt,
      updatedAt: smsResult.dispatchedAt,
    };
    await this.repositories.leads.save(tenantId, newLead);

    const conversationId = `conv_${crypto.randomUUID().slice(0, 8)}`;
    const conversation: Conversation = {
      id: conversationId,
      tenantId,
      leadId,
      humanTakeoverActive: false,
      takeoverByUserId: null,
      takeoverAt: null,
      lastMessageAt: smsResult.dispatchedAt,
    };
    await this.repositories.conversations.saveConversation(
      tenantId,
      conversation,
    );

    await this.repositories.conversations.appendMessage(tenantId, {
      id: smsResult.messageId,
      tenantId,
      conversationId,
      direction: 'outbound',
      sender: 'automation',
      body: `${tenant.recoverySmsTemplate} (Simulated)`,
      simulated: true,
      createdAt: smsResult.dispatchedAt,
    });

    await this.audit.record({
      actor,
      tenantId,
      action: 'pipeline.recovery_sms_simulated',
      resourceType: 'lead',
      resourceId: leadId,
      details: `Simulated recovery SMS sent to ${normalized.fromPhone} in ${elapsedSeconds}s (live messaging disabled).`,
    });

    return {
      decision: 'recovery_sms_simulated',
      reason: `Eligible missed call processed. Simulated recovery SMS queued in ${elapsedSeconds}s.`,
      callEvent: savedEvent,
      lead: newLead,
      responseTimeSeconds: elapsedSeconds,
      smsMessageId: smsResult.messageId,
      steps,
      simulated: true,
    };
  }

  async processCustomerReply(
    actor: User,
    tenantId: string,
    input: SimulateCustomerReplyInput,
  ): Promise<PipelineReplyResult> {
    const tenant = await this.repositories.tenants.findById(tenantId);
    if (!tenant) {
      throw new ServiceError(404, 'Tenant workspace not found.');
    }

    const lead = await this.repositories.leads.findById(tenantId, input.leadId);
    if (!lead) {
      throw new ServiceError(404, 'Lead not found in this workspace.');
    }

    let conversation = await this.repositories.conversations.findByLeadId(
      tenantId,
      lead.id,
    );
    const now = new Date().toISOString();

    if (!conversation) {
      conversation = {
        id: `conv_${crypto.randomUUID().slice(0, 8)}`,
        tenantId,
        leadId: lead.id,
        humanTakeoverActive: lead.humanTakeoverActive,
        takeoverByUserId: null,
        takeoverAt: null,
        lastMessageAt: now,
      };
      await this.repositories.conversations.saveConversation(
        tenantId,
        conversation,
      );
    }

    await this.repositories.conversations.appendMessage(tenantId, {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      conversationId: conversation.id,
      direction: 'inbound',
      sender: 'customer',
      body: input.body,
      simulated: true,
      createdAt: now,
    });

    await this.repositories.conversations.saveConversation(tenantId, {
      ...conversation,
      lastMessageAt: now,
    });

    // Immediate STOP / opt-out enforcement
    if (isOptOutMessage(input.body)) {
      const alreadySuppressed = await this.repositories.suppressions.isSuppressed(
        tenantId,
        lead.customerPhone,
      );
      if (!alreadySuppressed) {
        await this.repositories.suppressions.add(tenantId, {
          id: `supp_${crypto.randomUUID().slice(0, 8)}`,
          tenantId,
          phoneNumber: lead.customerPhone,
          reason: 'stop_keyword',
          createdAt: now,
        });
      }

      await this.repositories.consents.record(tenantId, {
        id: `consent_${crypto.randomUUID().slice(0, 8)}`,
        tenantId,
        phoneNumber: lead.customerPhone,
        status: 'revoked',
        source: 'inbound_stop_keyword',
        recordedAt: now,
      });

      const suppressedLead: Lead = {
        ...lead,
        status: 'suppressed',
        consentStatus: 'revoked',
        summary:
          'Caller replied with an opt-out keyword. Added to suppression list and automation halted immediately.',
        updatedAt: now,
      };
      await this.repositories.leads.save(tenantId, suppressedLead);

      await this.audit.record({
        actor,
        tenantId,
        action: 'compliance.opt_out_received',
        resourceType: 'lead',
        resourceId: lead.id,
        details: `Opt-out keyword detected from ${lead.customerPhone}. Caller suppressed and automation stopped.`,
      });

      return {
        outcome: 'opted_out_suppressed',
        reason:
          'Opt-out keyword detected. Caller suppressed, consent revoked, and no automated reply sent.',
        lead: suppressedLead,
        qualification: null,
        notification: null,
        simulated: true,
      };
    }

    // Respect human takeover
    if (conversation.humanTakeoverActive || lead.humanTakeoverActive) {
      await this.audit.record({
        actor,
        tenantId,
        action: 'pipeline.reply_paused_takeover',
        resourceType: 'lead',
        resourceId: lead.id,
        details:
          'Customer reply appended while human takeover is active; automated qualification skipped.',
      });

      return {
        outcome: 'paused_human_takeover',
        reason:
          'Human takeover is active for this lead. Message recorded with automation paused.',
        lead,
        qualification: null,
        notification: null,
        simulated: true,
      };
    }

    // Run deterministic mock AI qualification
    const history = await this.repositories.conversations.listMessages(
      tenantId,
      conversation.id,
    );
    const customerMessages = history
      .filter((m) => m.direction === 'inbound')
      .map((m) => m.body);

    const qualification =
      await this.providers.aiQualification.qualifyTranscript(
        tenant.trade,
        customerMessages,
      );

    const qualifiedLead: Lead = {
      ...lead,
      status: lead.status === 'completed' || lead.status === 'booked' ? lead.status : 'qualified',
      serviceRequested: qualification.serviceNeeded,
      urgency: qualification.urgency,
      summary: qualification.summary,
      updatedAt: now,
    };
    await this.repositories.leads.save(tenantId, qualifiedLead);

    await this.repositories.conversations.appendMessage(tenantId, {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      tenantId,
      conversationId: conversation.id,
      direction: 'outbound',
      sender: 'automation',
      body: `Thanks — we noted "${qualification.serviceNeeded}" (${qualification.urgency.replace('_', ' ')} priority). ${tenant.name} will follow up during ${qualification.preferredCallbackWindow.toLowerCase()}. (Simulated)`,
      simulated: true,
      createdAt: new Date().toISOString(),
    });

    // Notify business owner via mock notification port
    const subject = `Qualified lead: ${qualification.serviceNeeded}`;
    const notifResult = await this.providers.notifications.notifyOwner({
      tenantId,
      leadId: qualifiedLead.id,
      channel: 'in_app',
      subject,
      summary: qualification.summary,
    });

    const notification: OwnerNotification = {
      id: notifResult.notificationId,
      tenantId,
      leadId: qualifiedLead.id,
      channel: 'in_app',
      subject,
      summary: `${qualifiedLead.customerName} (${qualifiedLead.customerPhone}) — ${qualification.summary}`,
      simulated: true,
      createdAt: new Date().toISOString(),
    };
    await this.repositories.notifications.record(tenantId, notification);

    await this.audit.record({
      actor,
      tenantId,
      action: 'pipeline.lead_qualified',
      resourceType: 'lead',
      resourceId: qualifiedLead.id,
      details: `Qualified "${qualification.serviceNeeded}" (${qualification.urgency}). Owner notification queued (${notification.id}).`,
    });

    return {
      outcome: 'qualified_and_notified',
      reason:
        'Customer reply qualified via mock provider and owner notification recorded.',
      lead: qualifiedLead,
      qualification,
      notification,
      simulated: true,
    };
  }
}

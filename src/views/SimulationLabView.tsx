import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Copy,
  MessageSquare,
  PhoneMissed,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmptyState, ErrorNotice, LoadingRows } from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import {
  formatLeadStatus,
  formatTimestamp,
  formatUrgency,
  leadStatusTextClass,
} from '../lib/format.ts';
import type {
  CallEvent,
  CallOutcome,
  Lead,
  OwnerNotification,
  PipelineCallResult,
  PipelineReplyResult,
  PipelineStepStatus,
} from '../shared/domain/types.ts';

const INPUT_CLASS =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

function generateEventIds(): { eventId: string; idemKey: string } {
  const suffix = Math.random().toString(36).slice(2, 8);
  return {
    eventId: `evt_sim_${suffix}`,
    idemKey: `idem_sim_${suffix}`,
  };
}

function stepStatusClass(status: PipelineStepStatus): string {
  switch (status) {
    case 'passed':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'blocked':
      return 'text-red-700 dark:text-red-400';
    case 'duplicate':
    case 'skipped':
      return 'text-amber-700 dark:text-amber-400';
  }
}

function stepStatusLabel(status: PipelineStepStatus): string {
  switch (status) {
    case 'passed':
      return 'Passed';
    case 'blocked':
      return 'Blocked';
    case 'duplicate':
      return 'Duplicate';
    case 'skipped':
      return 'Skipped';
  }
}

export function SimulationLabView({
  sessionVersion,
  onOpenLead,
}: {
  sessionVersion: number;
  onOpenLead: (leadId: string) => void;
}) {
  const [callEvents, setCallEvents] = useState<CallEvent[]>([]);
  const [notifications, setNotifications] = useState<OwnerNotification[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [suppressedPhones, setSuppressedPhones] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Call Simulator Form
  const [externalEventId, setExternalEventId] = useState(
    () => generateEventIds().eventId,
  );
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => generateEventIds().idemKey,
  );
  const [callerName, setCallerName] = useState('Jordan Avery');
  const [fromPhone, setFromPhone] = useState('(555) 390-1122');
  const [outcome, setOutcome] = useState<CallOutcome>('missed');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [withinBusinessHours, setWithinBusinessHours] = useState(true);
  const [recordOptInConsent, setRecordOptInConsent] = useState(true);
  const [runningCall, setRunningCall] = useState(false);
  const [lastCallResult, setLastCallResult] =
    useState<PipelineCallResult | null>(null);

  // Reply Simulator Form
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [replyBody, setReplyBody] = useState(
    'My water heater is leaking onto the garage floor today. Can someone call me this afternoon?',
  );
  const [runningReply, setRunningReply] = useState(false);
  const [lastReplyResult, setLastReplyResult] =
    useState<PipelineReplyResult | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getSimulationState();
      setCallEvents(response.callEvents);
      setNotifications(response.notifications);
      setLeads(response.leads);
      setSuppressedPhones(response.suppressedPhones);

      const eligibleForReply = response.leads.filter(
        (l) => l.status !== 'suppressed',
      );
      setSelectedLeadId((current) => {
        if (current && eligibleForReply.some((l) => l.id === current)) {
          return current;
        }
        return eligibleForReply[0]?.id ?? '';
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load Simulation Lab state.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLastCallResult(null);
    setLastReplyResult(null);
    void loadState();
  }, [loadState, sessionVersion]);

  const applyPreset = (
    preset: 'eligible' | 'suppressed' | 'no_consent' | 'answered',
  ) => {
    const ids = generateEventIds();
    setExternalEventId(ids.eventId);
    setIdempotencyKey(ids.idemKey);
    setWithinBusinessHours(true);

    if (preset === 'eligible') {
      setCallerName('Jordan Avery');
      setFromPhone('(555) 390-1122');
      setOutcome('missed');
      setDurationSeconds(0);
      setRecordOptInConsent(true);
    } else if (preset === 'suppressed') {
      setCallerName('Opted-Out Caller');
      setFromPhone(suppressedPhones[0] ?? '(555) 408-7712');
      setOutcome('no_answer');
      setDurationSeconds(18);
      setRecordOptInConsent(false);
    } else if (preset === 'no_consent') {
      setCallerName('Unverified Caller');
      setFromPhone('(555) 777-0199');
      setOutcome('missed');
      setDurationSeconds(0);
      setRecordOptInConsent(false);
    } else {
      setCallerName('Regular Customer');
      setFromPhone('(555) 204-8821');
      setOutcome('answered');
      setDurationSeconds(145);
      setRecordOptInConsent(false);
    }
  };

  const handleRunCall = async (event: FormEvent) => {
    event.preventDefault();
    setRunningCall(true);
    setError(null);
    try {
      const result = await apiClient.simulateCallEvent({
        externalEventId,
        idempotencyKey,
        callerName,
        fromPhone,
        outcome,
        durationSeconds,
        withinBusinessHours,
        recordOptInConsent,
      });
      setLastCallResult(result);
      await loadState();
      if (result.lead && result.lead.status !== 'suppressed') {
        setSelectedLeadId(result.lead.id);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to run call simulation.',
      );
    } finally {
      setRunningCall(false);
    }
  };

  const handleReplayLastEvent = () => {
    if (!lastCallResult) return;
    setExternalEventId(lastCallResult.callEvent.externalEventId);
    setIdempotencyKey(lastCallResult.callEvent.idempotencyKey);
  };

  const handleNewEventIds = () => {
    const ids = generateEventIds();
    setExternalEventId(ids.eventId);
    setIdempotencyKey(ids.idemKey);
  };

  const handleSendReply = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedLeadId) return;
    setRunningReply(true);
    setError(null);
    try {
      const result = await apiClient.simulateCustomerReply({
        leadId: selectedLeadId,
        body: replyBody,
      });
      setLastReplyResult(result);
      await loadState();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to process simulated reply.',
      );
    } finally {
      setRunningReply(false);
    }
  };

  const replyEligibleLeads = leads.filter((l) => l.status !== 'suppressed');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Phase 3 · End-to-end sandbox · Live SMS & Gemini calls disabled
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Simulation Lab
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Test incoming call events, webhook deduplication, consent and
          suppression gating, simulated 60-second recovery SMS, STOP opt-outs,
          mock AI qualification, and owner notifications.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p>
          All outbound messages and qualification summaries execute strictly
          through local mock providers. A missed call never bypasses consent
          verification unless documented opt-in consent is recorded.
        </p>
      </div>

      {error ? <ErrorNotice message={error} onRetry={loadState} /> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Controls */}
        <div className="space-y-6 lg:col-span-6">
          {/* Step 1: Incoming Call Event */}
          <form
            onSubmit={(event) => void handleRunCall(event)}
            className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PhoneMissed className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  1. Simulate Incoming Call Event
                </h2>
              </div>
              <button
                type="button"
                onClick={handleNewEventIds}
                className="text-xs font-medium text-navy-700 hover:underline whitespace-nowrap shrink-0 dark:text-sky-400"
              >
                New IDs
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'eligible', label: 'Eligible missed' },
                  { id: 'suppressed', label: 'Suppressed caller' },
                  { id: 'no_consent', label: 'No consent' },
                  { id: 'answered', label: 'Answered call' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sim-caller-name"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Caller Name
                </label>
                <input
                  id="sim-caller-name"
                  value={callerName}
                  onChange={(e) => setCallerName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label
                  htmlFor="sim-from-phone"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Caller Phone
                </label>
                <input
                  id="sim-from-phone"
                  required
                  value={fromPhone}
                  onChange={(e) => setFromPhone(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label
                  htmlFor="sim-outcome"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Call Outcome
                </label>
                <select
                  id="sim-outcome"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value as CallOutcome)}
                  className={INPUT_CLASS}
                >
                  <option value="missed">Missed</option>
                  <option value="no_answer">No answer</option>
                  <option value="busy">Busy</option>
                  <option value="voicemail">Voicemail</option>
                  <option value="answered">Answered</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="sim-duration"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Duration (sec)
                </label>
                <input
                  id="sim-duration"
                  type="number"
                  min={0}
                  max={3600}
                  value={durationSeconds}
                  onChange={(e) =>
                    setDurationSeconds(Math.max(0, Number(e.target.value) || 0))
                  }
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label
                  htmlFor="sim-event-id"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  External Event ID
                </label>
                <input
                  id="sim-event-id"
                  required
                  value={externalEventId}
                  onChange={(e) => setExternalEventId(e.target.value)}
                  className={`${INPUT_CLASS} font-mono text-xs`}
                />
              </div>
              <div>
                <label
                  htmlFor="sim-idem-key"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Idempotency Key
                </label>
                <input
                  id="sim-idem-key"
                  required
                  value={idempotencyKey}
                  onChange={(e) => setIdempotencyKey(e.target.value)}
                  className={`${INPUT_CLASS} font-mono text-xs`}
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
              <label className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={withinBusinessHours}
                  onChange={(e) => setWithinBusinessHours(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Within configured business hours
              </label>
              <label className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={recordOptInConsent}
                  onChange={(e) => setRecordOptInConsent(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Record documented opt-in consent before evaluating
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {lastCallResult ? (
                <button
                  type="button"
                  onClick={handleReplayLastEvent}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Reuse last IDs
                </button>
              ) : null}
              <button
                type="submit"
                disabled={runningCall}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[#0B1628] px-4 text-sm font-medium text-white transition-colors hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {runningCall ? 'Evaluating...' : 'Run Call Event'}
              </button>
            </div>
          </form>

          {/* Step 2: Customer Reply & Qualification */}
          <form
            onSubmit={(event) => void handleSendReply(event)}
            className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                2. Simulate Customer Reply & AI Qualification
              </h2>
            </div>

            <div>
              <label
                htmlFor="sim-lead-select"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Target Lead
              </label>
              <select
                id="sim-lead-select"
                required
                disabled={replyEligibleLeads.length === 0}
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className={INPUT_CLASS}
              >
                {replyEligibleLeads.length === 0 ? (
                  <option value="">No active leads available</option>
                ) : (
                  replyEligibleLeads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.customerName} · {lead.customerPhone} (
                      {formatLeadStatus(lead.status)})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setReplyBody(
                    'My water heater is leaking onto the garage floor today. Can someone call me this afternoon?',
                  )
                }
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                Water heater leak
              </button>
              <button
                type="button"
                onClick={() =>
                  setReplyBody(
                    'Emergency! Burst pipe flooding our basement right now, please call ASAP.',
                  )
                }
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                Emergency burst pipe
              </button>
              <button
                type="button"
                onClick={() => setReplyBody('STOP')}
                className="rounded-md border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 whitespace-nowrap shrink-0"
              >
                STOP (opt out)
              </button>
            </div>

            <div>
              <label
                htmlFor="sim-reply-body"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Simulated Customer SMS
              </label>
              <textarea
                id="sim-reply-body"
                rows={3}
                required
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={runningReply || !selectedLeadId}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[#0B1628] px-4 text-sm font-medium text-white transition-colors hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {runningReply ? 'Processing...' : 'Send Simulated Reply'}
              </button>
            </div>
          </form>
        </div>

        {/* Right column: Gate Trace & Qualification Output */}
        <div className="space-y-6 lg:col-span-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Call Pipeline Gate Trace
            </h2>
            {!lastCallResult ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Submit a call event on the left to inspect deduplication,
                business-hours, suppression, consent, and 60-second simulated
                SMS steps.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800/60">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {lastCallResult.decision.replace(/_/g, ' ')}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {lastCallResult.reason}
                  </p>
                </div>

                <ol className="divide-y divide-slate-200 dark:divide-slate-800">
                  {lastCallResult.steps.map((step) => (
                    <li
                      key={step.step}
                      className="flex items-start justify-between gap-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {step.step}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {step.detail}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${stepStatusClass(step.status)}`}
                      >
                        {stepStatusLabel(step.status)}
                      </span>
                    </li>
                  ))}
                </ol>

                {lastCallResult.lead ? (
                  <button
                    type="button"
                    onClick={() => onOpenLead(lastCallResult.lead!.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-700 hover:underline dark:text-sky-400"
                  >
                    Open lead record ({lastCallResult.lead.customerName})
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Latest Reply & Qualification Result
            </h2>
            {!lastReplyResult ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Send a simulated customer reply to see structured service
                extraction, STOP opt-out suppression, or owner notification
                output.
              </p>
            ) : lastReplyResult.outcome === 'opted_out_suppressed' ? (
              <div className="mt-4 flex items-start gap-3 rounded-md border border-red-200 bg-red-50/70 p-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                <Ban className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Opt-out enforced immediately</p>
                  <p className="mt-1 text-xs">{lastReplyResult.reason}</p>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="font-semibold">
                    {lastReplyResult.outcome === 'qualified_and_notified'
                      ? 'Qualified & owner notified (simulated)'
                      : 'Recorded with automation paused (takeover active)'}
                  </span>
                </div>

                {lastReplyResult.qualification ? (
                  <dl className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/60">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Service Needed
                      </dt>
                      <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {lastReplyResult.qualification.serviceNeeded}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Urgency
                      </dt>
                      <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {formatUrgency(lastReplyResult.qualification.urgency)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500 dark:text-slate-400">
                        Callback Window
                      </dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                        {lastReplyResult.qualification.preferredCallbackWindow}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500 dark:text-slate-400">
                        Summary
                      </dt>
                      <dd className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-300">
                        {lastReplyResult.qualification.summary}
                      </dd>
                    </div>
                  </dl>
                ) : null}

                <button
                  type="button"
                  onClick={() => onOpenLead(lastReplyResult.lead.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-700 hover:underline dark:text-sky-400"
                >
                  Inspect updated lead ({formatLeadStatus(lastReplyResult.lead.status)})
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Tables: Recent Call Events & Owner Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
            Recent Call Events
          </h2>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
            {loading ? (
              <LoadingRows rows={3} />
            ) : callEvents.length === 0 ? (
              <EmptyState
                title="No call events logged"
                description="Run a simulated incoming call event above to populate the log."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Caller</th>
                      <th className="px-4 py-2.5">Outcome</th>
                      <th className="px-4 py-2.5">Event ID</th>
                      <th className="px-4 py-2.5">Decision</th>
                      <th className="px-4 py-2.5 text-right">Received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {callEvents.slice(0, 8).map((ev) => (
                      <tr key={ev.id}>
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap dark:text-slate-100">
                          {ev.fromPhone}
                        </td>
                        <td className="px-4 py-2.5 text-xs capitalize text-slate-700 whitespace-nowrap dark:text-slate-300">
                          {ev.outcome.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                          {ev.externalEventId}
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                          {ev.eligibilityReason ?? 'Processed'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap dark:text-slate-400">
                          {formatTimestamp(ev.receivedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-5">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
            Owner Notifications (Simulated)
          </h2>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
            {loading ? (
              <LoadingRows rows={3} />
            ) : notifications.length === 0 ? (
              <EmptyState
                title="No owner notifications yet"
                description="Qualify a lead via simulated customer reply to emit an owner notification."
              />
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {notifications.slice(0, 6).map((note) => (
                  <li key={note.id} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenLead(note.leadId)}
                        className="truncate text-left text-sm font-medium text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {note.subject}
                      </button>
                      <span className="font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap shrink-0 dark:text-slate-400">
                        {formatTimestamp(note.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {note.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

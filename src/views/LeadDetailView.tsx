import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorNotice, LoadingRows } from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import {
  formatConsentStatus,
  formatLeadStatus,
  formatTimestamp,
  formatUrgency,
  leadStatusTextClass,
} from '../lib/format.ts';
import { formatUsdFromCents } from '../shared/domain/pricing.ts';
import type { Conversation, Lead, Message } from '../shared/domain/types.ts';

export function LeadDetailView({
  leadId,
  sessionVersion,
  onBack,
}: {
  leadId: string | null;
  sessionVersion: number;
  onBack: () => void;
}) {
  const [data, setData] = useState<{
    lead: Lead;
    conversation: Conversation | null;
    messages: Message[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!leadId) {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getLeadDetail(leadId);
      setData(response);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load lead details.',
      );
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    void load();
  }, [load, sessionVersion]);

  if (!leadId) {
    return (
      <EmptyState
        title="No lead selected"
        description="Choose a lead from the Lead Inbox to inspect its structured record and simulated conversation history."
        actionLabel="Return to Lead Inbox"
        onAction={onBack}
      />
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[36px] items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white whitespace-nowrap shrink-0"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Lead Inbox
      </button>

      {error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : loading ? (
        <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
          <LoadingRows rows={4} />
        </div>
      ) : data ? (
        <div className="space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {data.lead.id} · Read-only Phase 1 view · Takeover and booking
              actions arrive in Phase 4
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {data.lead.customerName}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {data.lead.serviceRequested} ·{' '}
              <span className="font-mono tabular-nums">
                {data.lead.customerPhone}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Qualification Summary
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {data.lead.summary}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-sm sm:grid-cols-3 dark:border-slate-800">
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Status
                    </dt>
                    <dd
                      className={`mt-1 font-semibold ${leadStatusTextClass(data.lead.status)}`}
                    >
                      {formatLeadStatus(data.lead.status)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Urgency
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                      {formatUrgency(data.lead.urgency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Consent
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                      {formatConsentStatus(data.lead.consentStatus)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Response Time
                    </dt>
                    <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {data.lead.responseTimeSeconds !== null
                        ? `${data.lead.responseTimeSeconds}s`
                        : 'Not contacted'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Human Takeover
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                      {data.lead.humanTakeoverActive ? 'Active' : 'Inactive'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      Recovered Revenue
                    </dt>
                    <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {data.lead.recoveredRevenueCents !== null
                        ? formatUsdFromCents(data.lead.recoveredRevenueCents)
                        : 'Not recorded'}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#0F192B]">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Simulated Thread Preview
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Live SMS off
                </span>
              </div>

              {data.messages.length === 0 ? (
                <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                  No simulated messages logged for this lead.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.messages.map((message) => (
                    <div
                      key={message.id}
                      className={`rounded-md border px-3.5 py-2.5 text-sm ${
                        message.direction === 'outbound'
                          ? 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70'
                          : 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/25'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="capitalize">
                          {message.sender.replace('_', ' ')}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatTimestamp(message.createdAt)}
                        </span>
                      </div>
                      <p className="leading-relaxed text-slate-800 dark:text-slate-200">
                        {message.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

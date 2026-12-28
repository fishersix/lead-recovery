import { ArrowRight, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ErrorNotice, LoadingRows } from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import {
  formatLeadStatus,
  formatTimestamp,
  formatTradeLabel,
  leadStatusTextClass,
} from '../lib/format.ts';
import { formatUsdFromCents } from '../shared/domain/pricing.ts';
import type { ModuleKey, WorkspaceSummary } from '../shared/domain/types.ts';

const DELIVERY_PHASES = [
  {
    number: 'Phase 1',
    title: 'Architecture & Scaffold',
    state: 'Completed',
    note: 'Domain models, DI container, mock providers, REST API, and responsive shell.',
  },
  {
    number: 'Phase 2',
    title: 'Auth, Settings & Compliance',
    state: 'Completed',
    note: 'Business settings, team roles, tenant CRUD, consent and suppression management.',
  },
  {
    number: 'Phase 3',
    title: 'Missed-Call Pipeline & Lab',
    state: 'Completed',
    note: 'Webhook intake, deduplication, 60s simulated SMS, and AI qualification.',
  },
  {
    number: 'Phase 4',
    title: 'Leads, Inbox & Takeover',
    state: 'Pending',
    note: 'Two-way simulated conversations, human takeover, booking, and completion.',
  },
  {
    number: 'Phase 5',
    title: 'Revenue & Subscriptions',
    state: 'Pending',
    note: 'Recovered revenue ledger, reports, CSV export, and mock billing controls.',
  },
  {
    number: 'Phase 6',
    title: 'QA & Production Readiness',
    state: 'Pending',
    note: 'Automated tests, accessibility review, and Supabase migration guide.',
  },
] as const;

export function DashboardView({
  sessionVersion,
  onNavigate,
  onOpenLead,
}: {
  sessionVersion: number;
  onNavigate: (module: ModuleKey) => void;
  onOpenLead: (leadId: string) => void;
}) {
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getWorkspaceSummary();
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load workspace summary.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, sessionVersion]);

  if (error) {
    return <ErrorNotice message={error} onRetry={load} />;
  }

  return (
    <div className="space-y-8">
      {/* Header & Thesis */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Phase 3 Complete · In-memory store · Live messaging disabled
          </p>
          <h1
            className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white"
            style={{ textWrap: 'balance' }}
          >
            {summary ? summary.tenant.name : 'Lead Recovery Workspace'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            We sell response time, not software. Track unanswered calls, verify
            consent before any outreach, and turn urgent inquiries into booked
            jobs.
            {summary ? (
              <>
                {' '}
                Active trade: {formatTradeLabel(summary.tenant.trade)} ·{' '}
                {summary.tenant.serviceArea}.
              </>
            ) : null}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('leads')}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-[#0B1628] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#132238] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1628] dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
        >
          Open Lead Inbox
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Compliance Safeguard Notice */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p>
          <span className="font-semibold">Compliance safeguard active:</span>{' '}
          All telephony, SMS, AI qualification, email, scheduling, and billing
          integrations run through non-network mock adapters. Outbound live SMS
          remains disabled until legal, consent, and carrier registration
          requirements are satisfied.
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <section aria-label="Workspace metrics">
        <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F192B]">
          <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0 sm:odd:border-r lg:odd:border-r-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Seeded Leads
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {loading || !summary ? '—' : summary.metrics.totalLeads}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary
                ? `${summary.metrics.qualifiedLeads} qualified · ${summary.metrics.suppressedLeads} suppressed`
                : 'Tenant-scoped fixture count'}
            </p>
          </div>

          <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg. Response Time
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {loading || !summary
                ? '—'
                : summary.metrics.avgResponseSeconds !== null
                  ? `${summary.metrics.avgResponseSeconds}s`
                  : 'N/A'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Target SLA under 60 seconds
            </p>
          </div>

          <div className="p-5 sm:odd:border-r lg:odd:border-r-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Booked & Completed
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {loading || !summary
                ? '—'
                : summary.metrics.bookedOrCompletedLeads}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Phase 4 enables workflow updates
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Recorded Revenue
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {loading || !summary
                ? '—'
                : formatUsdFromCents(
                    summary.metrics.recordedRecoveredRevenueCents,
                  )}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Completed jobs only (fixture)
            </p>
          </div>
        </div>
      </section>

      {/* Two-column layout: Recent Fixture Leads + Six-Phase Roadmap */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Lead Queue (Fixture Preview)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-xs font-medium text-navy-700 hover:underline whitespace-nowrap shrink-0 dark:text-sky-400"
            >
              View all
            </button>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
            {loading ? (
              <LoadingRows rows={3} />
            ) : summary && summary.recentLeads.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {summary.recentLeads.map((lead) => (
                  <button
                    key={lead.id}
                    type="button"
                    onClick={() => onOpenLead(lead.id)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy-700 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {lead.customerName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {lead.serviceRequested} · {lead.customerPhone}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-xs font-semibold ${leadStatusTextClass(lead.status)}`}
                      >
                        {formatLeadStatus(lead.status)}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {lead.responseTimeSeconds !== null
                          ? `${lead.responseTimeSeconds}s`
                          : formatTimestamp(lead.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No leads recorded in this workspace yet.
              </p>
            )}
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Delivery Phases
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              3 of 6 completed
            </span>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
            <ol className="divide-y divide-slate-200 dark:divide-slate-800">
              {DELIVERY_PHASES.map((phase) => (
                <li key={phase.number} className="px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {phase.number}. {phase.title}
                    </p>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        phase.state === 'Completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {phase.state}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {phase.note}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}

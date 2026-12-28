import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorNotice, LoadingRows } from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import {
  formatConsentStatus,
  formatLeadStatus,
  formatTimestamp,
  leadStatusTextClass,
} from '../lib/format.ts';
import { formatUsdFromCents } from '../shared/domain/pricing.ts';
import type { Lead, LeadStatus } from '../shared/domain/types.ts';

const STATUS_FILTERS: readonly { value: LeadStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'booked', label: 'Booked' },
  { value: 'completed', label: 'Completed' },
  { value: 'suppressed', label: 'Suppressed' },
];

export function LeadsView({
  sessionVersion,
  onOpenLead,
}: {
  sessionVersion: number;
  onOpenLead: (leadId: string) => void;
}) {
  const [status, setStatus] = useState<LeadStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getLeads({ status, search });
      setLeads(response.leads);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load lead inbox.',
      );
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    void load();
  }, [load, sessionVersion]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Read-only scaffold preview · Mutations arrive in Phase 4
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Lead Inbox
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Tenant-scoped recovered inquiries fetched from the server repository
          port.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80"
          role="tablist"
          aria-label="Filter leads by status"
        >
          {STATUS_FILTERS.map((item) => {
            const active = status === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(item.value)}
                className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy-700 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#0F192B] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, phone, service..."
            aria-label="Search leads"
            className="h-10 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
          {loading ? (
            <LoadingRows rows={4} />
          ) : leads.length === 0 ? (
            <EmptyState
              title="No matching leads"
              description="Adjust your status filter or search query to view seeded tenant records."
              actionLabel="Clear filters"
              onAction={() => {
                setStatus('all');
                setSearch('');
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Caller</th>
                    <th className="px-4 py-3">Service Requirement</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Consent</th>
                    <th className="px-4 py-3 text-right">Response</th>
                    <th className="px-4 py-3 text-right">Recorded Rev.</th>
                    <th className="px-4 py-3 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {leads.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => onOpenLead(lead.id)}
                      className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {lead.customerName}
                        </p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {lead.customerPhone}
                        </p>
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-3 text-slate-700 dark:text-slate-300">
                        {lead.serviceRequested}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${leadStatusTextClass(lead.status)}`}
                      >
                        {formatLeadStatus(lead.status)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                        {formatConsentStatus(lead.consentStatus)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {lead.responseTimeSeconds !== null
                          ? `${lead.responseTimeSeconds}s`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap dark:text-slate-100">
                        {lead.recoveredRevenueCents !== null
                          ? formatUsdFromCents(lead.recoveredRevenueCents)
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap dark:text-slate-400">
                        {formatTimestamp(lead.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorNotice, LoadingRows } from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import type { IntegrationConfig } from '../shared/domain/types.ts';

export function IntegrationsView({
  sessionVersion,
}: {
  sessionVersion: number;
}) {
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getIntegrations();
      setIntegrations(response.integrations);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load integration settings.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, sessionVersion]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          8 interchangeable ports · Zero API credentials required in MVP
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Integration Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Every external dependency sits behind a typed adapter interface so
          production vendors can be plugged in without rewriting business logic.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p>
          Live SMS transmission is hard-disabled in the MVP. Missed calls never
          automatically authorize outbound messaging; legal review, consent
          records, suppression enforcement, and carrier registration are
          mandatory prerequisites.
        </p>
      </div>

      {error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
          {loading ? (
            <LoadingRows rows={6} />
          ) : integrations.length === 0 ? (
            <EmptyState
              title="No integration adapters registered"
              description="Integration port configurations will appear here once initialized for this tenant."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Capability</th>
                    <th className="px-4 py-3">Active MVP Adapter</th>
                    <th className="px-4 py-3">Planned Production</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Compliance Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {integrations.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                        {item.label}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.activeAdapter}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.plannedProvider}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                          Mock · Live off
                        </span>
                      </td>
                      <td className="max-w-sm px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.complianceNote}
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

import { useCallback, useEffect, useState } from 'react';
import {
  AccessDeniedState,
  EmptyState,
  ErrorNotice,
  LoadingRows,
} from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import { formatRoleLabel, formatTimestamp } from '../lib/format.ts';
import type { AuditLog } from '../shared/domain/types.ts';

export function ActivityView({ sessionVersion }: { sessionVersion: number }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [scope, setScope] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setForbidden(null);
    try {
      const response = await apiClient.getAuditLogs();
      setLogs(response.logs);
      setScope(response.scope);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(err.message);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load activity history.',
        );
      }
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
          Server-enforced audit trail
          {scope ? ` · Scope: ${scope}` : ''}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Activity History
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Append-only log of sessions, fixture initialization, and role-gated
          workflow events.
        </p>
      </div>

      {forbidden ? (
        <AccessDeniedState
          title="Owner or Platform Admin access required"
          message={forbidden}
        />
      ) : error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
          {loading ? (
            <LoadingRows rows={4} />
          ) : logs.length === 0 ? (
            <EmptyState
              title="No activity recorded"
              description="Audit events will appear here as actions occur in this workspace."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap dark:text-slate-400">
                        {formatTimestamp(entry.createdAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {entry.actorName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatRoleLabel(entry.actorRole)}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-800 whitespace-nowrap dark:text-slate-200">
                        {entry.action}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {entry.details}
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

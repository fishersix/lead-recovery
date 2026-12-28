import { CheckCircle2, Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AccessDeniedState,
  EmptyState,
  ErrorNotice,
  LoadingRows,
} from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import { formatDateOnly, formatTradeLabel } from '../lib/format.ts';
import { formatUsdFromCents } from '../shared/domain/pricing.ts';
import type {
  PlanTier,
  PlatformTenantSummary,
  TradeType,
} from '../shared/domain/types.ts';

const INPUT_CLASS =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export function PlatformAdminView({
  sessionVersion,
  onProfilesChanged,
}: {
  sessionVersion: number;
  onProfilesChanged: () => Promise<void>;
}) {
  const [tenants, setTenants] = useState<PlatformTenantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [trade, setTrade] = useState<TradeType>('electrical');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [businessHoursSummary, setBusinessHoursSummary] = useState(
    'Mon–Fri, 8:00 AM – 6:00 PM',
  );
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [planTier, setPlanTier] = useState<PlanTier>('starter');
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setForbidden(null);
    try {
      const response = await apiClient.getPlatformTenants();
      setTenants(response.tenants);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(err.message);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load platform tenants.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setFeedback(null);
    void load();
  }, [load, sessionVersion]);

  const handleCreateTenant = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    setFeedback(null);
    try {
      const result = await apiClient.createTenant({
        name,
        trade,
        phoneNumber,
        serviceArea,
        businessHoursSummary,
        timezone,
        planTier,
        ownerFullName,
        ownerEmail,
      });
      setName('');
      setPhoneNumber('');
      setServiceArea('');
      setOwnerFullName('');
      setOwnerEmail('');
      setPlanTier('starter');
      setShowCreate(false);
      await Promise.all([load(), onProfilesChanged()]);
      setFeedback(
        `Provisioned "${result.tenant.name}". Its owner account is now selectable in the header role switcher.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to provision tenant.',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (item: PlatformTenantSummary) => {
    const nextStatus =
      item.tenant.status === 'active' ? 'suspended' : 'active';
    setError(null);
    setFeedback(null);
    try {
      await apiClient.updateTenantLifecycle(item.tenant.id, {
        status: nextStatus,
      });
      await Promise.all([load(), onProfilesChanged()]);
      setFeedback(
        `${item.tenant.name} is now ${nextStatus}. Live messaging remains disabled.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update tenant status.',
      );
    }
  };

  const handleChangePlan = async (
    item: PlatformTenantSummary,
    nextTier: PlanTier,
  ) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.updateTenantLifecycle(item.tenant.id, {
        planTier: nextTier,
      });
      await load();
      setFeedback(
        `Updated placeholder plan for ${item.tenant.name} to ${nextTier}.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update tenant plan.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Platform Administrator role only · Server-verified isolation boundary
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Administration
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Provision tenants, manage lifecycle status, and adjust placeholder
            plan tiers. Non-admin roles receive `403` from the server.
          </p>
        </div>

        {!forbidden ? (
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-[#0B1628] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#132238] dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            {showCreate ? 'Close Form' : 'New Tenant'}
          </button>
        ) : null}
      </div>

      {feedback ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/25 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {forbidden ? (
        <AccessDeniedState
          title="Platform Administrator access required"
          message={forbidden}
        />
      ) : (
        <div className="space-y-6">
          {error ? <ErrorNotice message={error} onRetry={load} /> : null}

          {showCreate ? (
            <form
              onSubmit={(event) => void handleCreateTenant(event)}
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]"
            >
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Provision New Service Business Tenant
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  required
                  placeholder="Business name"
                  aria-label="New tenant business name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={INPUT_CLASS}
                />
                <select
                  aria-label="New tenant trade"
                  value={trade}
                  onChange={(e) => setTrade(e.target.value as TradeType)}
                  className={INPUT_CLASS}
                >
                  <option value="plumbing">Plumbing</option>
                  <option value="hvac">HVAC</option>
                  <option value="electrical">Electrical</option>
                  <option value="roofing">Roofing</option>
                  <option value="tree_service">Tree Service</option>
                  <option value="general_contractor">General Contractor</option>
                </select>
                <input
                  required
                  placeholder="(555) 010-4400"
                  aria-label="New tenant phone number"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
                <input
                  required
                  placeholder="Service area (e.g., Seattle Metro)"
                  aria-label="New tenant service area"
                  value={serviceArea}
                  onChange={(e) => setServiceArea(e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  required
                  placeholder="Business hours"
                  aria-label="New tenant business hours"
                  value={businessHoursSummary}
                  onChange={(e) => setBusinessHoursSummary(e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  required
                  placeholder="Timezone"
                  aria-label="New tenant timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  required
                  placeholder="Owner full name"
                  aria-label="Owner full name"
                  value={ownerFullName}
                  onChange={(e) => setOwnerFullName(e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  required
                  type="email"
                  placeholder="Owner email"
                  aria-label="Owner email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
                <select
                  aria-label="Initial plan tier"
                  value={planTier}
                  onChange={(e) => setPlanTier(e.target.value as PlanTier)}
                  className={INPUT_CLASS}
                >
                  <option value="starter">Starter ($99/mo)</option>
                  <option value="professional">Professional ($199/mo)</option>
                  <option value="premium">Premium ($299/mo)</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="h-10 rounded-md bg-[#0B1628] px-4 text-sm font-medium text-white hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  {creating ? 'Provisioning...' : 'Create Tenant'}
                </button>
              </div>
            </form>
          ) : null}

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
            {loading ? (
              <LoadingRows rows={3} />
            ) : tenants.length === 0 ? (
              <EmptyState
                title="No tenants provisioned"
                description="Create a service business workspace to get started."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Business</th>
                      <th className="px-4 py-3">Trade</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Users</th>
                      <th className="px-4 py-3 text-right">Leads</th>
                      <th className="px-4 py-3 text-right">MRR</th>
                      <th className="px-4 py-3 text-right">Created</th>
                      <th className="px-4 py-3 text-right">Lifecycle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {tenants.map((item) => (
                      <tr key={item.tenant.id}>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {item.tenant.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.tenant.serviceArea}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap dark:text-slate-300">
                          {formatTradeLabel(item.tenant.trade)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Plan for ${item.tenant.name}`}
                            value={item.tenant.planTier}
                            onChange={(e) =>
                              void handleChangePlan(
                                item,
                                e.target.value as PlanTier,
                              )
                            }
                            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            <option value="starter">Starter</option>
                            <option value="professional">Professional</option>
                            <option value="premium">Premium</option>
                          </select>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              item.tenant.status === 'active'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {item.tenant.status === 'active'
                              ? 'Active'
                              : 'Suspended'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.userCount}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.leadCount}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatUsdFromCents(item.monthlyPriceCents)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap dark:text-slate-400">
                          {formatDateOnly(item.tenant.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(item)}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            {item.tenant.status === 'active'
                              ? 'Suspend'
                              : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

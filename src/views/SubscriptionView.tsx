import { Check } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  AccessDeniedState,
  ErrorNotice,
  LoadingRows,
} from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import { formatDateOnly } from '../lib/format.ts';
import { formatUsdFromCents } from '../shared/domain/pricing.ts';
import type { PricingPlan, Subscription } from '../shared/domain/types.ts';

export function SubscriptionView({
  sessionVersion,
}: {
  sessionVersion: number;
}) {
  const [data, setData] = useState<{
    subscription: Subscription | null;
    plans: PricingPlan[];
    onboardingFeeCents: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setForbidden(null);
    try {
      const response = await apiClient.getSubscription();
      setData(response);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(err.message);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load subscription information.',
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
          Configurable placeholder pricing · No real payments processed
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Subscription Management
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Plan definitions are centralized in the domain catalog and served
          through the mock billing provider.
        </p>
      </div>

      {forbidden ? (
        <AccessDeniedState
          title="Owner or Platform Admin access required"
          message={forbidden}
        />
      ) : error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : loading ? (
        <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
          <LoadingRows rows={4} />
        </div>
      ) : data ? (
        <div className="space-y-6">
          {data.subscription ? (
            <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#0F192B]">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Current Mock Subscription
                </p>
                <p className="mt-1 text-lg font-semibold capitalize text-slate-900 dark:text-white">
                  {data.subscription.planTier} ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatUsdFromCents(data.subscription.monthlyPriceCents)}
                    /month
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Status: {data.subscription.status} · Onboarding fee:{' '}
                  {formatUsdFromCents(data.onboardingFeeCents)} (
                  {data.subscription.onboardingPaid
                    ? 'Marked paid in fixture'
                    : 'Not yet recorded'}
                  ) · Next mock cycle:{' '}
                  {formatDateOnly(data.subscription.nextBillingDate)}
                </p>
              </div>
              <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0 dark:text-slate-300">
                Plan switching arrives in Phase 5
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {data.plans.map((plan) => {
              const isCurrent = data.subscription?.planTier === plan.tier;
              return (
                <section
                  key={plan.tier}
                  className={`flex flex-col rounded-lg border bg-white p-6 dark:bg-[#0F192B] ${
                    isCurrent
                      ? 'border-[#0B1628] dark:border-sky-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {plan.name}
                    </h2>
                    {isCurrent ? (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Active
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {plan.audience}
                  </p>
                  <p className="mt-5 font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatUsdFromCents(plan.monthlyPriceCents)}
                    <span className="font-sans text-sm font-normal text-slate-500 dark:text-slate-400">
                      /month
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Includes {plan.includedMonthlyEvents.toLocaleString()}{' '}
                    events/mo
                  </p>

                  <ul className="mt-5 space-y-2.5 border-t border-slate-200 pt-5 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                    {plan.highlights.map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

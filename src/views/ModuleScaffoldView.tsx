import type { Tenant } from '../shared/domain/types.ts';
import { formatTradeLabel } from '../lib/format.ts';

interface ScaffoldModuleSpec {
  title: string;
  phaseLabel: string;
  summary: string;
  plannedCapabilities: string[];
  acceptanceChecks: string[];
}

const SPECS: Record<
  'conversations' | 'reports' | 'business_settings' | 'simulation_lab',
  ScaffoldModuleSpec
> = {
  conversations: {
    title: 'Conversations',
    phaseLabel: 'Scheduled for Phase 4',
    summary:
      'Unified two-way SMS thread workspace with simulated customer replies, opt-out recognition, and one-click human takeover.',
    plannedCapabilities: [
      'Tenant-scoped thread list linked directly to Lead records',
      'Simulated inbound/outbound composer marked non-live',
      'Human takeover switch pausing automated follow-ups immediately',
      'Actor and timestamp logged to append-only audit trail',
    ],
    acceptanceChecks: [
      'Automated replies halt immediately once takeover is active',
      'Cross-tenant conversation IDs return 404 from server',
    ],
  },
  reports: {
    title: 'Revenue Reports',
    phaseLabel: 'Scheduled for Phase 5',
    summary:
      'Operational reporting focused on actual recovered revenue from completed jobs, response-time SLA adherence, and lead conversion stages.',
    plannedCapabilities: [
      'Recorded recovered revenue totals summed strictly from completed jobs',
      'Missed-call to qualification to booking conversion breakdown',
      'Response-time SLA distribution (under 60-second target)',
      'Formula-safe CSV export scoped to active tenant',
    ],
    acceptanceChecks: [
      'Zero fabricated ROI or synthetic projections mixed into actual revenue',
      'Employees restricted if owner-only financial reports are enforced',
    ],
  },
  business_settings: {
    title: 'Business Settings',
    phaseLabel: 'Scheduled for Phase 2',
    summary:
      'Configuration console for business hours, trade profile, service areas, team members, consent disclosures, and suppression rules.',
    plannedCapabilities: [
      'Editable business hours, timezone, and service territory',
      'Consent disclosure copy and recovery SMS template editor',
      'Suppression list (STOP / manual DNC) management',
      'Team role assignments within tenant boundaries',
    ],
    acceptanceChecks: [
      'Suppression additions block simulated SMS eligibility immediately',
      'Only Business Owners and Platform Admins can mutate settings',
    ],
  },
  simulation_lab: {
    title: 'Simulation Lab',
    phaseLabel: 'Scheduled for Phase 3',
    summary:
      'End-to-end sandbox for testing the 11-step missed-call recovery pipeline without carrier numbers, credentials, or outbound SMS risk.',
    plannedCapabilities: [
      'Trigger simulated missed, busy, no-answer, and answered call events',
      'Inspect idempotency deduplication, consent checks, and suppression blocks',
      'Dispatch simulated recovery SMS within 60-second SLA tracker',
      'Submit simulated customer replies and inspect AI qualification output',
    ],
    acceptanceChecks: [
      'Duplicate idempotency keys never create duplicate leads or messages',
      'Non-consented or suppressed numbers are blocked with explicit reasons',
    ],
  },
};

export function ModuleScaffoldView({
  moduleKey,
  tenant,
}: {
  moduleKey:
    | 'conversations'
    | 'reports'
    | 'business_settings'
    | 'simulation_lab';
  tenant: Tenant | null;
}) {
  const spec = SPECS[moduleKey];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Phase 1 Scaffold · {spec.phaseLabel}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {spec.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {spec.summary}
        </p>
      </div>

      {moduleKey === 'business_settings' && tenant ? (
        <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Current Tenant Profile (Read-Only Fixture)
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Business Name
              </dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                {tenant.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Trade
              </dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                {formatTradeLabel(tenant.trade)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Phone Number (Mock)
              </dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {tenant.phoneNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Service Area
              </dt>
              <dd className="mt-1 text-slate-800 dark:text-slate-200">
                {tenant.serviceArea}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Business Hours
              </dt>
              <dd className="mt-1 text-slate-800 dark:text-slate-200">
                {tenant.businessHoursSummary}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Live Messaging
              </dt>
              <dd className="mt-1 font-medium text-amber-700 dark:text-amber-400">
                Disabled until compliance approval
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Planned Capabilities
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {spec.plannedCapabilities.map((item) => (
              <li
                key={item}
                className="border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0 dark:border-slate-800"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Acceptance Criteria
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {spec.acceptanceChecks.map((item) => (
              <li
                key={item}
                className="border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0 dark:border-slate-800"
              >
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
            Interactive implementation awaits explicit authorization to proceed
            beyond Phase 1.
          </p>
        </section>
      </div>
    </div>
  );
}

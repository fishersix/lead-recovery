import { CheckCircle2, Lock, ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AccessDeniedState,
  EmptyState,
  ErrorNotice,
  LoadingRows,
} from '../components/States.tsx';
import { apiClient, ApiError } from '../lib/apiClient.ts';
import {
  formatConsentStatus,
  formatRoleLabel,
  formatTimestamp,
} from '../lib/format.ts';
import type {
  ConsentRecord,
  ConsentStatus,
  SuppressionEntry,
  SuppressionReason,
  Tenant,
  TradeType,
  User,
} from '../shared/domain/types.ts';

type SettingsTab = 'profile' | 'team' | 'compliance';

const TRADE_OPTIONS: readonly { value: TradeType; label: string }[] = [
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'hvac', label: 'HVAC' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'roofing', label: 'Roofing' },
  { value: 'tree_service', label: 'Tree Service' },
  { value: 'general_contractor', label: 'General Contractor' },
];

const SUPPRESSION_REASON_LABELS: Record<SuppressionReason, string> = {
  stop_keyword: 'STOP keyword',
  manual_dnc: 'Manual DNC',
  legal_request: 'Legal request',
  carrier_block: 'Carrier block',
};

const INPUT_CLASS =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

const TEXTAREA_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export function BusinessSettingsView({
  sessionVersion,
  currentUser,
  onTenantUpdated,
  onProfilesChanged,
}: {
  sessionVersion: number;
  currentUser: User;
  onTenantUpdated: (tenant: Tenant) => void;
  onProfilesChanged: () => Promise<void>;
}) {
  const canManage =
    currentUser.role === 'BUSINESS_OWNER' ||
    currentUser.role === 'PLATFORM_ADMIN';

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Profile form state
  const [name, setName] = useState('');
  const [trade, setTrade] = useState<TradeType>('plumbing');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [businessHoursSummary, setBusinessHoursSummary] = useState('');
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [smsRecoveryEnabled, setSmsRecoveryEnabled] = useState(true);
  const [recoverySmsTemplate, setRecoverySmsTemplate] = useState('');
  const [consentDisclosure, setConsentDisclosure] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Team state
  const [members, setMembers] = useState<User[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamForbidden, setTeamForbidden] = useState<string | null>(null);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'BUSINESS_OWNER' | 'EMPLOYEE'>('EMPLOYEE');
  const [newMemberTitle, setNewMemberTitle] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  // Compliance state
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [suppressions, setSuppressions] = useState<SuppressionEntry[]>([]);
  const [complianceLoading, setComplianceLoading] = useState(false);
  const [consentPhone, setConsentPhone] = useState('');
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('granted');
  const [consentSource, setConsentSource] = useState('');
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [suppPhone, setSuppPhone] = useState('');
  const [suppReason, setSuppReason] = useState<SuppressionReason>('manual_dnc');
  const [addingSuppression, setAddingSuppression] = useState(false);

  const hydrateTenant = (t: Tenant) => {
    setTenant(t);
    setName(t.name);
    setTrade(t.trade);
    setPhoneNumber(t.phoneNumber);
    setServiceArea(t.serviceArea);
    setBusinessHoursSummary(t.businessHoursSummary);
    setTimezone(t.timezone);
    setSmsRecoveryEnabled(t.smsRecoveryEnabled);
    setRecoverySmsTemplate(t.recoverySmsTemplate);
    setConsentDisclosure(t.consentDisclosure);
  };

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.getSettings();
      hydrateTenant(response.tenant);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load business settings.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTeam = useCallback(async () => {
    setTeamLoading(true);
    setTeamForbidden(null);
    setError(null);
    try {
      const response = await apiClient.getTeam();
      setMembers(response.members);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setTeamForbidden(err.message);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load team members.',
        );
      }
    } finally {
      setTeamLoading(false);
    }
  }, []);

  const loadCompliance = useCallback(async () => {
    setComplianceLoading(true);
    setError(null);
    try {
      const [consentRes, suppRes] = await Promise.all([
        apiClient.getConsents(),
        apiClient.getSuppressions(),
      ]);
      setConsents(consentRes.consents);
      setSuppressions(suppRes.suppressions);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load consent and suppression records.',
      );
    } finally {
      setComplianceLoading(false);
    }
  }, []);

  useEffect(() => {
    setFeedback(null);
    void loadSettings();
  }, [loadSettings, sessionVersion]);

  useEffect(() => {
    setFeedback(null);
    if (tab === 'team') {
      void loadTeam();
    } else if (tab === 'compliance') {
      void loadCompliance();
    }
  }, [tab, loadTeam, loadCompliance, sessionVersion]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSavingProfile(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await apiClient.updateSettings({
        name,
        trade,
        phoneNumber,
        serviceArea,
        businessHoursSummary,
        timezone,
        smsRecoveryEnabled,
        recoverySmsTemplate,
        consentDisclosure,
      });
      hydrateTenant(response.tenant);
      onTenantUpdated(response.tenant);
      setFeedback('Business settings saved and recorded in Activity History.');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save business settings.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddMember = async (event: FormEvent) => {
    event.preventDefault();
    setAddingMember(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.addTeamMember({
        fullName: newMemberName,
        email: newMemberEmail,
        role: newMemberRole,
        title: newMemberTitle,
      });
      setNewMemberName('');
      setNewMemberEmail('');
      setNewMemberTitle('');
      setNewMemberRole('EMPLOYEE');
      await Promise.all([loadTeam(), onProfilesChanged()]);
      setFeedback('Team member added and available in the role switcher.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to add team member.',
      );
    } finally {
      setAddingMember(false);
    }
  };

  const handleToggleMemberActive = async (member: User) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.updateTeamMember(member.id, { active: !member.active });
      await Promise.all([loadTeam(), onProfilesChanged()]);
      setFeedback(
        `${member.fullName} marked ${!member.active ? 'active' : 'deactivated'}.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update team member.',
      );
    }
  };

  const handleChangeMemberRole = async (
    member: User,
    role: 'BUSINESS_OWNER' | 'EMPLOYEE',
  ) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.updateTeamMember(member.id, { role });
      await Promise.all([loadTeam(), onProfilesChanged()]);
      setFeedback(`Updated role for ${member.fullName}.`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update role.',
      );
    }
  };

  const handleRecordConsent = async (event: FormEvent) => {
    event.preventDefault();
    setRecordingConsent(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.recordConsent({
        phoneNumber: consentPhone,
        status: consentStatus,
        source: consentSource,
      });
      setConsentPhone('');
      setConsentSource('');
      await loadCompliance();
      setFeedback('Consent record appended to tenant ledger.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to record consent.',
      );
    } finally {
      setRecordingConsent(false);
    }
  };

  const handleAddSuppression = async (event: FormEvent) => {
    event.preventDefault();
    setAddingSuppression(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.addSuppression({
        phoneNumber: suppPhone,
        reason: suppReason,
      });
      setSuppPhone('');
      await loadCompliance();
      setFeedback(
        'Number added to suppression list. Simulated SMS eligibility is blocked immediately.',
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to add suppression.',
      );
    } finally {
      setAddingSuppression(false);
    }
  };

  const handleRemoveSuppression = async (entry: SuppressionEntry) => {
    setError(null);
    setFeedback(null);
    try {
      await apiClient.removeSuppression(entry.id);
      await loadCompliance();
      setFeedback(
        `Removed ${entry.phoneNumber} from suppression list. Explicit consent is still required.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to remove suppression.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Phase 2 · Tenant-isolated configuration · Live SMS disabled
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Business Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Manage business hours, recovery SMS templates, team roles, consent
          records, and suppression rules within your tenant.
        </p>
      </div>

      {tenant?.status === 'suspended' ? (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 px-4 py-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            This workspace is suspended by Platform Administration. Mutating
            settings, team accounts, or compliance lists is blocked until
            reactivated.
          </p>
        </div>
      ) : null}

      {!canManage ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <p>
            Signed in as Employee. You have read-only visibility into profile
            and compliance lists; settings and team mutations are restricted on
            the server (`403`).
          </p>
        </div>
      ) : null}

      {/* Section tabs */}
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80"
        role="tablist"
        aria-label="Business settings sections"
      >
        {(
          [
            { key: 'profile', label: 'Profile & Hours' },
            { key: 'team', label: 'Team Members' },
            { key: 'compliance', label: 'Consent & Suppression' },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`min-h-[34px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy-700 ${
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

      {error ? <ErrorNotice message={error} /> : null}
      {feedback ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/25 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {tab === 'profile' ? (
        loading ? (
          <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
            <LoadingRows rows={5} />
          </div>
        ) : (
          <form
            onSubmit={(event) => void handleSaveProfile(event)}
            className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F192B]"
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="biz-name"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Business Name
                </label>
                <input
                  id="biz-name"
                  required
                  disabled={!canManage}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="biz-trade"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Trade Category
                </label>
                <select
                  id="biz-trade"
                  disabled={!canManage}
                  value={trade}
                  onChange={(e) => setTrade(e.target.value as TradeType)}
                  className={INPUT_CLASS}
                >
                  {TRADE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="biz-phone"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Business Phone (Mock)
                </label>
                <input
                  id="biz-phone"
                  required
                  disabled={!canManage}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="biz-area"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Service Area
                </label>
                <input
                  id="biz-area"
                  required
                  disabled={!canManage}
                  value={serviceArea}
                  onChange={(e) => setServiceArea(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="biz-hours"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Business Hours
                </label>
                <input
                  id="biz-hours"
                  required
                  disabled={!canManage}
                  value={businessHoursSummary}
                  onChange={(e) => setBusinessHoursSummary(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="biz-tz"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Timezone
                </label>
                <input
                  id="biz-tz"
                  required
                  disabled={!canManage}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={smsRecoveryEnabled}
                    disabled={!canManage}
                    onChange={(e) => setSmsRecoveryEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-navy-700"
                  />
                  Enable simulated recovery SMS workflow
                </label>
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Live carrier SMS remains locked off
                </span>
              </div>

              <div>
                <label
                  htmlFor="sms-template"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Recovery SMS Template (Simulated)
                </label>
                <textarea
                  id="sms-template"
                  rows={3}
                  required
                  disabled={!canManage}
                  value={recoverySmsTemplate}
                  onChange={(e) => setRecoverySmsTemplate(e.target.value)}
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="consent-disclosure"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Consent & Opt-Out Disclosure Copy
                </label>
                <textarea
                  id="consent-disclosure"
                  rows={3}
                  required
                  disabled={!canManage}
                  value={consentDisclosure}
                  onChange={(e) => setConsentDisclosure(e.target.value)}
                  className={TEXTAREA_CLASS}
                />
              </div>
            </div>

            {canManage ? (
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-[#0B1628] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  {savingProfile ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            ) : null}
          </form>
        )
      ) : null}

      {tab === 'team' ? (
        teamForbidden ? (
          <AccessDeniedState
            title="Owner or Platform Admin access required"
            message={teamForbidden}
          />
        ) : (
          <div className="space-y-6">
            <form
              onSubmit={(event) => void handleAddMember(event)}
              className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F192B]"
            >
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Add Team Member
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  required
                  placeholder="Full name"
                  aria-label="Team member full name"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  required
                  type="email"
                  placeholder="Email address"
                  aria-label="Team member email"
                  value={newMemberEmail}
                  onChange={(e) => setNewMemberEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  required
                  placeholder="Job title"
                  aria-label="Team member job title"
                  value={newMemberTitle}
                  onChange={(e) => setNewMemberTitle(e.target.value)}
                  className={INPUT_CLASS}
                />
                <select
                  aria-label="Team member role"
                  value={newMemberRole}
                  onChange={(e) =>
                    setNewMemberRole(
                      e.target.value as 'BUSINESS_OWNER' | 'EMPLOYEE',
                    )
                  }
                  className={INPUT_CLASS}
                >
                  <option value="EMPLOYEE">Employee</option>
                  <option value="BUSINESS_OWNER">Business Owner</option>
                </select>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#0B1628] px-4 text-sm font-medium text-white transition-colors hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <UserPlus className="h-4 w-4" />
                  {addingMember ? 'Adding...' : 'Add'}
                </button>
              </div>
            </form>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
              {teamLoading ? (
                <LoadingRows rows={3} />
              ) : members.length === 0 ? (
                <EmptyState
                  title="No team members"
                  description="Add owners or technicians to manage leads inside this workspace."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Member</th>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {members.map((member) => (
                        <tr key={member.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {member.fullName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {member.email}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                            {member.title}
                          </td>
                          <td className="px-4 py-3">
                            {member.role === 'PLATFORM_ADMIN' ? (
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                {formatRoleLabel(member.role)}
                              </span>
                            ) : (
                              <select
                                aria-label={`Role for ${member.fullName}`}
                                value={member.role}
                                onChange={(e) =>
                                  void handleChangeMemberRole(
                                    member,
                                    e.target.value as
                                      | 'BUSINESS_OWNER'
                                      | 'EMPLOYEE',
                                  )
                                }
                                className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                <option value="EMPLOYEE">Employee</option>
                                <option value="BUSINESS_OWNER">
                                  Business Owner
                                </option>
                              </select>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                member.active
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }`}
                            >
                              {member.active ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {member.id === currentUser.id ? (
                              <span className="text-xs text-slate-400">
                                Current session
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleMemberActive(member)
                                }
                                className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                              >
                                {member.active ? 'Deactivate' : 'Reactivate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )
      ) : null}

      {tab === 'compliance' ? (
        <div className="space-y-8">
          {/* Suppression List */}
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Suppression List (Immediate Block)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Any number added here is immediately blocked from simulated
                outbound SMS eligibility and records a revoked consent entry.
              </p>
            </div>

            {canManage ? (
              <form
                onSubmit={(event) => void handleAddSuppression(event)}
                className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-[#0F192B]"
              >
                <input
                  required
                  placeholder="(555) 123-4567"
                  aria-label="Phone number to suppress"
                  value={suppPhone}
                  onChange={(e) => setSuppPhone(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
                <select
                  aria-label="Suppression reason"
                  value={suppReason}
                  onChange={(e) =>
                    setSuppReason(e.target.value as SuppressionReason)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="manual_dnc">Manual DNC</option>
                  <option value="stop_keyword">STOP keyword</option>
                  <option value="legal_request">Legal request</option>
                  <option value="carrier_block">Carrier block</option>
                </select>
                <button
                  type="submit"
                  disabled={addingSuppression}
                  className="inline-flex h-10 items-center justify-center rounded-md bg-[#0B1628] px-4 text-sm font-medium text-white transition-colors hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  {addingSuppression ? 'Adding...' : 'Add Suppression'}
                </button>
              </form>
            ) : null}

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
              {complianceLoading ? (
                <LoadingRows rows={2} />
              ) : suppressions.length === 0 ? (
                <EmptyState
                  title="No suppressed numbers"
                  description="Numbers that reply STOP or are manually flagged DNC appear here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Phone Number</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-4 py-3">Recorded</th>
                        {canManage ? (
                          <th className="px-4 py-3 text-right">Action</th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {suppressions.map((entry) => (
                        <tr key={entry.id}>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                            {entry.phoneNumber}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-red-700 dark:text-red-400">
                            {SUPPRESSION_REASON_LABELS[entry.reason]}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatTimestamp(entry.createdAt)}
                          </td>
                          {canManage ? (
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleRemoveSuppression(entry)
                                }
                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Consent Ledger */}
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Consent Ledger (Append-Only)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Missed calls never automatically authorize SMS outreach. Record
                documented consent status and source here.
              </p>
            </div>

            {canManage ? (
              <form
                onSubmit={(event) => void handleRecordConsent(event)}
                className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-[#0F192B]"
              >
                <input
                  required
                  placeholder="(555) 123-4567"
                  aria-label="Consent phone number"
                  value={consentPhone}
                  onChange={(e) => setConsentPhone(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
                <select
                  aria-label="Consent status"
                  value={consentStatus}
                  onChange={(e) =>
                    setConsentStatus(e.target.value as ConsentStatus)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="granted">Granted</option>
                  <option value="pending">Pending</option>
                  <option value="denied">Denied</option>
                  <option value="revoked">Revoked</option>
                </select>
                <input
                  required
                  placeholder="Source (e.g., web_intake_form)"
                  aria-label="Consent source"
                  value={consentSource}
                  onChange={(e) => setConsentSource(e.target.value)}
                  className={INPUT_CLASS}
                />
                <button
                  type="submit"
                  disabled={recordingConsent}
                  className="inline-flex h-10 items-center justify-center rounded-md bg-[#0B1628] px-4 text-sm font-medium text-white transition-colors hover:bg-[#132238] disabled:opacity-60 dark:bg-white dark:text-[#0B1628] dark:hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  {recordingConsent ? 'Recording...' : 'Record Consent'}
                </button>
              </form>
            ) : null}

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
              {complianceLoading ? (
                <LoadingRows rows={3} />
              ) : consents.length === 0 ? (
                <EmptyState
                  title="No consent records"
                  description="Append documented consent events to maintain compliance traceability."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Phone Number</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Source</th>
                        <th className="px-4 py-3 text-right">Recorded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {consents.map((entry) => (
                        <tr key={entry.id}>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                            {entry.phoneNumber}
                          </td>
                          <td
                            className={`px-4 py-3 text-xs font-semibold ${
                              entry.status === 'granted'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : entry.status === 'pending'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {formatConsentStatus(entry.status)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                            {entry.source}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatTimestamp(entry.recordedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

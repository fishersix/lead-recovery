import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Building2,
  CreditCard,
  FlaskConical,
  Inbox,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Moon,
  Plug,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { formatRoleLabel } from '../lib/format.ts';
import type { ThemeMode } from '../lib/theme.ts';
import type {
  AuthSessionProfile,
  ModuleKey,
  Tenant,
  User,
} from '../shared/domain/types.ts';

interface NavGroup {
  label: string;
  items: { key: ModuleKey; label: string; icon: typeof LayoutDashboard }[];
}

const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'leads', label: 'Lead Inbox', icon: Inbox },
      { key: 'conversations', label: 'Conversations', icon: MessageSquare },
      { key: 'activity', label: 'Activity History', icon: Activity },
      { key: 'reports', label: 'Revenue Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { key: 'simulation_lab', label: 'Simulation Lab', icon: FlaskConical },
      { key: 'business_settings', label: 'Business Settings', icon: Settings },
      { key: 'integrations', label: 'Integrations', icon: Plug },
      { key: 'subscription', label: 'Subscription', icon: CreditCard },
    ],
  },
  {
    label: 'Governance',
    items: [
      {
        key: 'platform_admin',
        label: 'Platform Admin',
        icon: ShieldCheck,
      },
    ],
  },
];

const MODULE_TITLES: Record<ModuleKey, string> = {
  dashboard: 'Dashboard',
  leads: 'Lead Inbox',
  lead_details: 'Lead Details',
  conversations: 'Conversations',
  activity: 'Activity History',
  reports: 'Revenue Reports',
  business_settings: 'Business Settings',
  integrations: 'Integration Settings',
  subscription: 'Subscription Management',
  simulation_lab: 'Simulation Lab',
  platform_admin: 'Platform Administration',
};

export function AppShell({
  activeModule,
  onSelectModule,
  theme,
  onToggleTheme,
  currentUser,
  currentTenant,
  profiles,
  onSwitchProfile,
  switchingProfile,
  children,
}: {
  activeModule: ModuleKey;
  onSelectModule: (module: ModuleKey) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  currentUser: User | null;
  currentTenant: Tenant | null;
  profiles: AuthSessionProfile[];
  onSwitchProfile: (userId: string) => void;
  switchingProfile: boolean;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col bg-[#0B1628] text-slate-200 dark:bg-[#070D18]">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <button
          type="button"
          onClick={() => {
            onSelectModule('dashboard');
            setMobileOpen(false);
          }}
          className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          Lead Recovery System
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Primary">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-6 last:mb-0">
            <p className="mb-2 px-3 text-xs font-medium text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeModule === item.key ||
                  (item.key === 'leads' && activeModule === 'lead_details');
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectModule(item.key);
                        setMobileOpen(false);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[40px] w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                        isActive
                          ? 'bg-white/12 text-white'
                          : 'text-slate-300 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-4">
        <div className="flex items-start gap-2.5 text-xs text-slate-300">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div className="min-w-0">
            <p className="truncate font-medium text-white">
              {currentTenant ? currentTenant.name : 'Platform Scope'}
            </p>
            <p className="mt-0.5 truncate text-slate-400">
              {currentUser
                ? `${currentUser.fullName} · ${formatRoleLabel(currentUser.role)}`
                : 'Establishing session...'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const activeTitle = MODULE_TITLES[activeModule];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1220] dark:text-slate-100">
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {/* Mobile slide-over navigation */}
      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.button
              type="button"
              aria-label="Dismiss navigation backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-950/60"
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-68 max-w-[82vw] shadow-xl"
            >
              {navContent}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-[#0F192B]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 sm:inline whitespace-nowrap shrink-0 dark:text-slate-400">
                {currentTenant ? currentTenant.name : 'Platform Administration'}
              </span>
              <span
                aria-hidden="true"
                className="hidden text-slate-300 sm:inline dark:text-slate-600"
              >
                /
              </span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {activeTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <label htmlFor="role-switcher" className="sr-only">
              Switch demo role
            </label>
            <select
              id="role-switcher"
              value={currentUser?.id ?? ''}
              disabled={switchingProfile || profiles.length === 0}
              onChange={(event) => onSwitchProfile(event.target.value)}
              className="h-10 max-w-[180px] rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60 sm:max-w-[260px] sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {profiles.map((profile) => (
                <option key={profile.user.id} value={profile.user.id}>
                  {profile.user.fullName} · {formatRoleLabel(profile.user.role)}
                  {profile.tenant ? ` (${profile.tenant.name.split(' ')[0]})` : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

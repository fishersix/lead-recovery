import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell.tsx';
import { ErrorNotice, LoadingRows } from './components/States.tsx';
import { apiClient, ApiError, setAuthToken } from './lib/apiClient.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from './lib/theme.ts';
import type {
  AuthSessionProfile,
  ModuleKey,
  Tenant,
  User,
} from './shared/domain/types.ts';
import { ActivityView } from './views/ActivityView.tsx';
import { BusinessSettingsView } from './views/BusinessSettingsView.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { IntegrationsView } from './views/IntegrationsView.tsx';
import { LeadDetailView } from './views/LeadDetailView.tsx';
import { LeadsView } from './views/LeadsView.tsx';
import { ModuleScaffoldView } from './views/ModuleScaffoldView.tsx';
import { PlatformAdminView } from './views/PlatformAdminView.tsx';
import { SimulationLabView } from './views/SimulationLabView.tsx';
import { SubscriptionView } from './views/SubscriptionView.tsx';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<AuthSessionProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentTenant, setCurrentTenant] = useState<Tenant | null>(null);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [switchingProfile, setSwitchingProfile] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const refreshProfiles = useCallback(async () => {
    const response = await apiClient.getProfiles();
    setProfiles(response.profiles);
  }, []);

  const startSession = useCallback(async (userId: string) => {
    const session = await apiClient.createSession(userId);
    setAuthToken(session.token);
    setCurrentUser(session.user);
    setCurrentTenant(session.tenant);
    setSelectedLeadId(null);
    setSessionVersion((v) => v + 1);
  }, []);

  const bootstrap = useCallback(async () => {
    setBootstrapping(true);
    setBootstrapError(null);
    try {
      const response = await apiClient.getProfiles();
      setProfiles(response.profiles);
      const defaultProfile = response.profiles[0];
      if (!defaultProfile) {
        throw new Error('No demo profiles configured on the server.');
      }
      await startSession(defaultProfile.user.id);
    } catch (err) {
      setBootstrapError(
        err instanceof ApiError
          ? err.message
          : 'Unable to initialize workspace session.',
      );
    } finally {
      setBootstrapping(false);
    }
  }, [startSession]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const handleSwitchProfile = async (userId: string) => {
    if (!userId || userId === currentUser?.id) {
      return;
    }
    setSwitchingProfile(true);
    setBootstrapError(null);
    try {
      await startSession(userId);
    } catch (err) {
      setBootstrapError(
        err instanceof ApiError
          ? err.message
          : 'Unable to switch demo profile.',
      );
    } finally {
      setSwitchingProfile(false);
    }
  };

  const handleOpenLead = (leadId: string) => {
    setSelectedLeadId(leadId);
    setActiveModule('lead_details');
  };

  const renderContent = () => {
    if (bootstrapError) {
      return <ErrorNotice message={bootstrapError} onRetry={bootstrap} />;
    }

    if (bootstrapping || !currentUser) {
      return (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F192B]">
          <LoadingRows rows={6} />
        </div>
      );
    }

    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardView
            sessionVersion={sessionVersion}
            onNavigate={setActiveModule}
            onOpenLead={handleOpenLead}
          />
        );
      case 'leads':
        return (
          <LeadsView
            sessionVersion={sessionVersion}
            onOpenLead={handleOpenLead}
          />
        );
      case 'lead_details':
        return (
          <LeadDetailView
            leadId={selectedLeadId}
            sessionVersion={sessionVersion}
            onBack={() => setActiveModule('leads')}
          />
        );
      case 'activity':
        return <ActivityView sessionVersion={sessionVersion} />;
      case 'integrations':
        return <IntegrationsView sessionVersion={sessionVersion} />;
      case 'subscription':
        return <SubscriptionView sessionVersion={sessionVersion} />;
      case 'business_settings':
        return (
          <BusinessSettingsView
            sessionVersion={sessionVersion}
            currentUser={currentUser}
            onTenantUpdated={(updated) => {
              if (currentTenant?.id === updated.id) {
                setCurrentTenant(updated);
              }
              void refreshProfiles();
            }}
            onProfilesChanged={refreshProfiles}
          />
        );
      case 'platform_admin':
        return (
          <PlatformAdminView
            sessionVersion={sessionVersion}
            onProfilesChanged={refreshProfiles}
          />
        );
      case 'simulation_lab':
        return (
          <SimulationLabView
            sessionVersion={sessionVersion}
            onOpenLead={handleOpenLead}
          />
        );
      case 'conversations':
      case 'reports':
        return (
          <ModuleScaffoldView
            moduleKey={activeModule}
            tenant={currentTenant}
          />
        );
    }
  };

  return (
    <AppShell
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      theme={theme}
      onToggleTheme={() =>
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
      }
      currentUser={currentUser}
      currentTenant={currentTenant}
      profiles={profiles}
      onSwitchProfile={(userId) => void handleSwitchProfile(userId)}
      switchingProfile={switchingProfile}
    >
      {renderContent()}
    </AppShell>
  );
}

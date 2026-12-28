import { AuditService } from '../application/auditService.ts';
import { ManagementService } from '../application/managementService.ts';
import { RecoveryPipelineService } from '../application/recoveryPipelineService.ts';
import { SystemService } from '../application/systemService.ts';
import type { ProviderRegistry } from '../ports/providers.ts';
import type { RepositoryRegistry } from '../ports/repositories.ts';
import { createInMemoryRepositories } from './inMemoryRepositories.ts';
import { createSeededDatabase } from './inMemoryStore.ts';
import { createMockProviders } from './mockProviders.ts';

export interface AppContainer {
  repositories: RepositoryRegistry;
  providers: ProviderRegistry;
  services: {
    audit: AuditService;
    management: ManagementService;
    pipeline: RecoveryPipelineService;
    system: SystemService;
  };
}

export function createAppContainer(): AppContainer {
  const db = createSeededDatabase();
  const repositories = createInMemoryRepositories(db);
  const providers = createMockProviders();
  const audit = new AuditService(repositories.auditLogs);

  return {
    repositories,
    providers,
    services: {
      audit,
      management: new ManagementService(repositories, audit),
      pipeline: new RecoveryPipelineService(repositories, providers, audit),
      system: new SystemService(repositories),
    },
  };
}

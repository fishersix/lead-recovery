/**
 * Netlify Functions adapter stub for Phase 1 architecture readiness.
 *
 * No Docker required.
 * To deploy API routes on Netlify Functions in a production phase:
 *   1. Replace InMemoryRepositoryRegistry with Supabase-backed repositories
 *      (serverless functions do not share long-lived process memory).
 *   2. Install `serverless-http` and wrap the Express app created from
 *      `createApiRouter(createAppContainer())`.
 *   3. Export the wrapped handler below.
 */

export const NETLIFY_API_ADAPTER_STATUS = {
  readyForAdapter: true,
  liveServerlessEnabled: false,
  reason:
    'MVP Phase 1 uses server-side in-memory persistence via server.ts. Swap to Supabase repositories before deploying stateless functions.',
} as const;

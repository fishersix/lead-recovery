# Architectural Decision Records

## ADR-001: Ports-and-Adapters with In-Memory Store First
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** The MVP must operate with zero API credentials, external accounts, paid services, or database provisioning, while remaining ready for Supabase, Twilio, Gemini, Resend, and Stripe.
- **Decision:** Define strict TypeScript repository and provider interfaces under `src/server/ports/`. Provide in-memory and mock implementations under `src/server/infrastructure/`, wired via a single composition root (`container.ts`).
- **Consequences:** Future vendor swaps happen exclusively inside infrastructure adapters without rewriting domain rules or HTTP controllers.

## ADR-002: Explicit Tenant Scoping on Repository Contracts
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Multi-tenant SaaS systems risk cross-tenant data leaks when isolation relies solely on UI filtering.
- **Decision:** Every tenant-owned repository method requires `tenantId` as an explicit parameter sourced from the verified server-side session (`req.auth.tenantId`). Cross-tenant queries are restricted to `PLATFORM_ADMIN` endpoints.
- **Consequences:** Makes tenant boundaries auditable at compile time and enforces isolation at the server layer.

## ADR-003: Live Messaging Hard-Disabled in MVP
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Automated outbound SMS carries regulatory requirements (TCPA, prior express consent, opt-out handling, A2P 10DLC carrier registration). A missed call does not automatically authorize all SMS communications.
- **Decision:** `MockSmsProvider` exposes `liveMessagingEnabled = false` and throws if a live send mode is ever requested during MVP. The UI surfaces this safeguard clearly in Integration Settings and the Simulation Lab.
- **Consequences:** Prevents accidental real-world outreach while preserving full workflow architecture.

## ADR-004: In-Memory Opaque Bearer Sessions (No localStorage Tokens)
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Storing bearer tokens in `localStorage` or `sessionStorage` widens XSS exposure.
- **Decision:** The Express server mints opaque tokens using `crypto.randomBytes(32)` stored in server memory; the React app holds the active token solely in memory and allows seamless switching between demo roles.
- **Consequences:** Refreshing the page establishes a fresh demo session cleanly without persisting credentials in browser storage.

## ADR-005: Configurable Placeholder Pricing Catalog
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Pricing tiers (`Starter $99/mo`, `Professional $199/mo`, `Premium $299/mo`, `Onboarding $149`) are placeholders with no real payment processor.
- **Decision:** Centralize pricing in `src/shared/domain/pricing.ts` and serve it via `/api/workspace/subscription` backed by `MockBillingProvider`.
- **Consequences:** Single source of truth across API and UI; ready to map to Stripe Price IDs in production.

## ADR-006: Netlify-Compatible Deployment Without Docker
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** Docker is explicitly excluded. The app needs both full-stack local execution and a Netlify-compatible path.
- **Decision:** Run Express directly in `server.ts` (`npm run dev` via `tsx`, `npm run start` via `node`) and include `netlify.toml` plus a serverless wrapper entry (`netlify/functions/api.ts`) describing the production function adapter.
- **Consequences:** Zero container overhead; straightforward deployment to Node hosts or Netlify Functions.

## ADR-007: Tailwind v4 Explicit Class-Based Dark Mode
- **Date:** 2026-12-27
- **Status:** Accepted
- **Context:** In Tailwind CSS v4, `dark:*` defaults to `prefers-color-scheme` and ignores `.dark` toggled on `<html>` unless configured.
- **Decision:** Declare `@custom-variant dark (&:where(.dark, .dark *));` immediately after `@import "tailwindcss";` in `src/index.css` and pair all surface, border, and text classes for both light and dark themes.
- **Consequences:** Reliable, flicker-free light/dark switching with WCAG-conscious contrast.

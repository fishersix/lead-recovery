# Implementation Plan

Six sequential delivery phases for the Lead Recovery System (LRS) MVP. Work stops after each phase until explicitly instructed to proceed.

## Phase 1 — Foundation, Architecture & Initial Scaffold (Current)

**Scope:**
- Configure TypeScript strict mode, Tailwind v4 dual-theme tokens, typography, metadata, and Netlify-compatible build config.
- Author all six project documentation files.
- Define domain models, configurable pricing catalog, Zod validation schemas, repository interfaces, and all 8 integration provider interfaces.
- Implement in-memory store, tenant-scoped repositories, mock providers (live messaging hard-disabled), and DI container.
- Stand up Express REST API scaffold with Bearer session verification, RBAC checks, tenant isolation, and initial read endpoints.
- Build responsive, mobile-first light/dark SaaS shell containing navigation for all 11 application modules, Dashboard overview, read-only Lead Inbox/Details preview, Activity History, Integration Settings, Subscription Management, Platform Admin (RBAC-verified), and clean module scaffolds for remaining phases.

**Acceptance Criteria:**
- Project builds (`npm run build`) and passes strict type checking (`npm run lint`) with zero errors.
- No Docker files, external API credentials, or database provisioning required.
- Live messaging is disabled and visibly stated in API responses and UI.
- Tenant isolation and RBAC block unauthorized cross-tenant or admin-only access on the server (`401`/`403`).
- Light and dark themes work cleanly with high contrast across all views.

## Phase 2 — Authentication, Tenant Management & Settings

**Scope:**
- Business onboarding & settings editing (business hours, service areas, trade type, recovery SMS templates, consent copy).
- Team member management (Business Owner & Employee provisioning within tenant).
- Platform Administration tenant CRUD and suspension controls.
- Full consent policy and suppression list management UI and API endpoints.

**Acceptance Criteria:**
- Owners can edit business settings and manage employees only within their tenant.
- Employees receive `403` on owner-only settings and billing mutations.
- Suppression additions immediately block simulated outbound eligibility.

## Phase 3 — Missed-Call Pipeline, Compliance Gate & Simulation Lab

**Scope:**
- End-to-end missed-call webhook intake endpoint with deduplication and idempotency keys.
- Eligibility engine checking unanswered status, business hours, consent record, and suppression list.
- Automated simulated recovery SMS dispatch within 60-second SLA tracking.
- Customer reply simulator and AI-assisted qualification service (structured extraction & summary).
- Interactive Simulation Lab UI stepping through every stage with full audit trail.

**Acceptance Criteria:**
- Duplicate event IDs do not create duplicate leads or duplicate SMS messages.
- Suppressed or non-consented numbers are blocked with explicit recorded reasons.
- Qualified leads emit structured service requirements and owner notification events.

## Phase 4 — Lead Management, Conversations & Human Takeover

**Scope:**
- Full Lead Inbox filtering, sorting, assignment, and status pipeline (`new`, `contacted`, `qualified`, `booked`, `completed`, `lost`, `suppressed`).
- Two-way simulated Conversations view with reply composer.
- One-click Human Takeover pausing automated responses and logging takeover actor/timestamp.
- Booking workflow with mock scheduling slots and completion tracking.

**Acceptance Criteria:**
- Human takeover immediately halts automated follow-ups for that conversation.
- Every status transition, assignment, and takeover emits an append-only audit log entry.
- Lead details reflect live updates from conversations and booking state.

## Phase 5 — Revenue Reports, Subscription Controls & Audit Analytics

**Scope:**
- Actual recovered revenue recording upon job completion.
- Revenue Reports dashboard with timeframe filters, response-time SLA metrics, conversion funnel, and CSV export.
- Subscription plan change simulation (`Starter $99/mo`, `Professional $199/mo`, `Premium $299/mo`, `Onboarding $149`).
- Enhanced Activity History filtering by actor, event type, and date range.

**Acceptance Criteria:**
- Revenue totals strictly sum recorded completed job amounts per tenant.
- CSV export neutralizes formula injection characters and respects tenant scoping.
- Subscription changes update mock billing state and emit audit entries without real payments.

## Phase 6 — QA Hardening, Accessibility & Production Readiness

**Scope:**
- Automated unit and integration test suite covering tenant isolation, RBAC, idempotency, compliance gating, and revenue math.
- Accessibility audit (keyboard navigation, ARIA semantics, contrast, reduced motion).
- Empty, loading, and error state verification across all 11 modules.
- Supabase repository migration guide and Netlify deployment verification checklist.
- Final documentation sync.

**Acceptance Criteria:**
- Automated test suite passes and results are recorded truthfully in `IMPLEMENTATION_STATUS.md`.
- Zero critical security, lint, or build errors.
- Documentation accurately reflects implemented vs. production-pending capabilities.

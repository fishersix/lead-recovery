# Architecture

## Overview

Lead Recovery System follows a modular, interface-driven, ports-and-adapters (hexagonal) architecture. Business rules and application orchestration depend strictly on interfaces rather than concrete storage or third-party vendor SDKs.

## Layer Structure

```text
src/
  shared/
    domain/
      types.ts          # Core domain entities, enums/unions, API DTOs
      pricing.ts        # Configurable placeholder SaaS pricing catalog
      schemas.ts        # Zod schemas shared across API boundaries
  server/
    ports/
      repositories.ts   # Supabase-ready persistence interfaces (tenant-scoped)
      providers.ts      # Interchangeable external provider interfaces
    infrastructure/
      inMemoryStore.ts        # Isolated multi-tenant seed store (MVP only)
      inMemoryRepositories.ts # Tenant-scoped repository implementations
      mockProviders.ts        # Non-network mocks (live SMS hard-disabled)
      container.ts            # Dependency injection composition root
    application/
      tenantContext.ts  # Role & tenant authorization helpers
      auditService.ts   # Append-only audit log writer
      systemService.ts  # Read-side dashboard/module summary orchestration
    http/
      middleware/
        auth.ts         # Bearer session verification, RBAC, error handler
      routes/
        api.ts          # Version-ready REST API routes under /api
  components/           # Reusable UI shell, states, and layout components
  views/                # 11 application module views
  lib/
    apiClient.ts        # Typed browser client using in-memory Bearer token
    theme.ts            # Light / dark theme persistence helper
server.ts               # Express entry point + Vite dev middleware / static dist
netlify/
  functions/
    api.ts              # Netlify serverless adapter stub (no Docker)
```

## Core Workflow (Target Pipeline)

1. **Incoming call event** received via telephony webhook port (`POST /api/webhooks/telephony` — scheduled for Phase 3).
2. **Unanswered detection** identifies missed/no-answer/busy calls.
3. **Eligibility & compliance gate** checks business hours, consent status, suppression list (STOP/DNC), and event deduplication / idempotency key.
4. **Rapid recovery SMS** dispatched via `SmsProvider` within 60 seconds (simulated only in MVP; live messaging disabled).
5. **Inbound customer reply** processed with idempotency safeguards.
6. **AI-assisted qualification** extracts service category, urgency, location, and callback preference via `AiQualificationProvider`.
7. **Structured lead & summary** persisted via `LeadRepository` and `ConversationRepository`.
8. **Owner notification** sent via `NotificationProvider`.
9. **Human takeover** pauses automation and records actor + timestamp in audit logs.
10. **Booking & completion** updates lead lifecycle status and schedules job via `SchedulingProvider`.
11. **Recovered revenue** recorded strictly from verified completed job values (no fabricated ROI).

## Interchangeable Provider Interfaces

| Port Interface | MVP Implementation | Planned Production Provider |
| --- | --- | --- |
| `AuthProvider` | `MockAuthProvider` (in-memory opaque bearer sessions) | Supabase Auth |
| `TelephonyProvider` | `MockTelephonyProvider` | Twilio Voice |
| `SmsProvider` | `MockSmsProvider` (`liveMessagingEnabled: false`) | Twilio Messaging (A2P 10DLC) |
| `AiQualificationProvider` | `MockAiQualificationProvider` (deterministic rules) | Gemini API |
| `NotificationProvider` | `MockNotificationProvider` | Resend + SMS/Push |
| `SchedulingProvider` | `MockSchedulingProvider` | External calendar / FSM adapter |
| `BillingProvider` | `MockBillingProvider` | Stripe |
| Persistence Repositories | `InMemory*Repository` | Supabase PostgreSQL |

## Multi-Tenant Isolation & Security Boundaries

- **Server-side tenant scoping:** Every tenant-owned repository query requires an explicit `tenantId` argument derived from the verified server-side session (`req.auth.tenantId`), never trusted blindly from request bodies or query strings.
- **Role-based access control:**
  - `PLATFORM_ADMIN`: Can view tenant directory and cross-tenant audit logs.
  - `BUSINESS_OWNER`: Full management within assigned `tenantId`; cannot access other tenants or platform tenant directory.
  - `EMPLOYEE`: Operational access within assigned `tenantId`; restricted from billing, integration secrets, and audit logs.
- **Session handling:** Demo sessions use `crypto.randomBytes(32)` opaque tokens held strictly in server memory and React state (never stored in `localStorage` or `sessionStorage`).
- **Compliance guard:** `MockSmsProvider` enforces `liveMessagingEnabled = false` and never transmits outbound messages. Missed call receipt never implies unconditional SMS consent.
- **Deployment without Docker:** Express runs directly in Node (`server.ts`) for local and server hosts; `netlify.toml` and `netlify/functions/api.ts` define the Netlify-compatible build and API routing path.

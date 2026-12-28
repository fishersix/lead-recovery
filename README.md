# Lead Recovery System (LRS)

**Product thesis:** We sell response time, not software.

Lead Recovery System is a multi-tenant B2B SaaS MVP built to help small service businesses—plumbers, HVAC contractors, electricians, roofers, tree service companies, and independent contractors—recover revenue lost from unanswered telephone calls.

The system identifies eligible missed calls, enforces consent and suppression safeguards, initiates rapid follow-up SMS (simulated in the MVP), conducts AI-assisted qualification, delivers structured leads to business owners, supports human takeover, tracks jobs through booking and completion, and records actual recovered revenue.

## Current Phase

**Phase 3 — Missed-Call Pipeline, Compliance Gate & Simulation Lab** (Completed). Includes idempotent telephony webhook intake, business-hours/suppression/consent eligibility checks, simulated 60-second recovery SMS dispatch, STOP opt-out enforcement, deterministic mock AI qualification, owner notifications, and an interactive Simulation Lab.

Subsequent phases (4–6) await explicit instruction.

## Technology Stack

- **Frontend:** React 19, TypeScript (strict mode), Vite, Tailwind CSS 4, Lucide icons, Motion
- **Backend:** Node.js, Express, Zod validation
- **Persistence:** Server-side in-memory store behind Supabase-ready repository interfaces
- **Integrations:** Mock provider implementations behind interchangeable interfaces (Twilio, Gemini, Resend, Supabase, Stripe planned for future production phases)
- **Deployment:** Netlify-compatible build configuration (`netlify.toml`), no Docker

## Key Safeguards

- Multi-tenant isolation enforced on the server for every protected request
- Role-based access control (`PLATFORM_ADMIN`, `BUSINESS_OWNER`, `EMPLOYEE`)
- Consent tracking, suppression checking, webhook deduplication, and idempotency contracts built into domain and repository ports
- **Live messaging is disabled** unconditionally in the MVP until legal, consent, carrier registration (e.g., A2P 10DLC), and provider requirements are satisfied
- Zero external API keys, paid accounts, or database provisioning required to run locally

## Running Locally

```bash
npm install
npm run dev
```

The application serves both the API (`/api/*`) and the React frontend on port `3000`.

## Scripts

- `npm run dev` — Starts Express server with Vite middleware (`tsx server.ts`)
- `npm run build` — Builds the frontend bundle to `dist/`
- `npm run start` — Starts the Node server (`node server.ts`)
- `npm run lint` — Runs TypeScript strict type-checking (`tsc --noEmit`)

## Project Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Modular layered architecture, data flow, and security boundaries
- [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) — Six-phase delivery roadmap and acceptance criteria
- [`IMPLEMENTATION_STATUS.md`](./IMPLEMENTATION_STATUS.md) — Task register and verification log
- [`DECISIONS.md`](./DECISIONS.md) — Architectural decision records (ADRs)
- [`KNOWN_LIMITATIONS.md`](./KNOWN_LIMITATIONS.md) — Current MVP limitations and production prerequisites

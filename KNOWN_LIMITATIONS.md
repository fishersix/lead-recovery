# Known Limitations

## Phase 1 Scaffold Limitations

1. **In-Memory Persistence Only:** All tenant records, leads, sessions, and audit logs live in Node process memory. Restarting the server resets state to initial scaffold fixtures.
2. **Mock External Integrations:** Authentication, Telephony, SMS, AI Qualification, Notifications, Scheduling, and Billing are implemented as non-network mock adapters. No real calls, SMS messages, emails, calendar bookings, or payments occur.
3. **Live Messaging Disabled:** Outbound SMS is intentionally blocked until legal counsel review, explicit consent capture workflows, suppression/opt-out handling, carrier registration (e.g., A2P 10DLC), and Twilio credentials are in place.
4. **Demo Role Switching (No Real Identity Provider):** The scaffold provides server-minted opaque bearer sessions for demo roles (`PLATFORM_ADMIN`, `BUSINESS_OWNER`, `EMPLOYEE`). Production deployment requires replacing `MockAuthProvider` with Supabase Auth (or equivalent SSO/MFA provider).
5. **Sequential Phase Scope:** Interactive human takeover, booking/scheduling actions, lead status pipeline mutations, and revenue recording/reporting are intentionally deferred to Phases 4–5.
6. **Netlify Serverless Adapter Stub:** `netlify/functions/api.ts` documents the serverless boundary without bundling `serverless-http` yet. Deploying to Netlify Functions requires installing an adapter and configuring persistent storage (Supabase), because serverless invocations do not share long-lived process memory.
7. **No Automated Test Suite Yet:** Unit and integration tests are scheduled for Phase 6. No automated test runner has been executed in Phase 1.
8. **No Real Payment Processing:** Pricing plans are configurable placeholder figures displayed for product validation only.

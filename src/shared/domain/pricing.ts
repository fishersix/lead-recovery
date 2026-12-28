import type { PlanTier, PricingPlan } from './types.ts';

export const ONBOARDING_FEE_CENTS = 14900;

export const PRICING_PLANS: readonly PricingPlan[] = [
  {
    tier: 'starter',
    name: 'Starter',
    audience: 'For solo operators and single-truck service businesses',
    monthlyPriceCents: 9900,
    includedMonthlyEvents: 150,
    highlights: [
      'Up to 150 missed-call events per month',
      'Consent and suppression compliance gate',
      'Lead inbox and activity history',
      'Simulated 60-second recovery workflow',
    ],
  },
  {
    tier: 'professional',
    name: 'Professional',
    audience: 'For growing local teams handling daily inbound volume',
    monthlyPriceCents: 19900,
    includedMonthlyEvents: 500,
    highlights: [
      'Up to 500 missed-call events per month',
      'AI-assisted lead qualification and summaries',
      'Human takeover and multi-user assignment',
      'Revenue reports and booking tracking',
    ],
  },
  {
    tier: 'premium',
    name: 'Premium',
    audience: 'For multi-crew contractors managing high-value dispatch',
    monthlyPriceCents: 29900,
    includedMonthlyEvents: 1500,
    highlights: [
      'Up to 1,500 missed-call events per month',
      'Priority routing and escalation rules',
      'Full audit exports and role permissions',
      'Multi-location readiness architecture',
    ],
  },
];

export function getPlanByTier(tier: PlanTier): PricingPlan {
  const match = PRICING_PLANS.find((plan) => plan.tier === tier);
  return match ?? PRICING_PLANS[0];
}

export function formatUsdFromCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

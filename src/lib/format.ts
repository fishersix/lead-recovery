import type {
  ConsentStatus,
  LeadStatus,
  TradeType,
  UrgencyLevel,
  UserRole,
} from '../shared/domain/types.ts';

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'PLATFORM_ADMIN':
      return 'Platform Admin';
    case 'BUSINESS_OWNER':
      return 'Business Owner';
    case 'EMPLOYEE':
      return 'Employee';
  }
}

export function formatTradeLabel(trade: TradeType): string {
  switch (trade) {
    case 'plumbing':
      return 'Plumbing';
    case 'hvac':
      return 'HVAC';
    case 'electrical':
      return 'Electrical';
    case 'roofing':
      return 'Roofing';
    case 'tree_service':
      return 'Tree Service';
    case 'general_contractor':
      return 'General Contractor';
  }
}

export function formatLeadStatus(status: LeadStatus): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'contacted':
      return 'Contacted';
    case 'qualified':
      return 'Qualified';
    case 'booked':
      return 'Booked';
    case 'completed':
      return 'Completed';
    case 'lost':
      return 'Lost';
    case 'suppressed':
      return 'Suppressed';
  }
}

export function leadStatusTextClass(status: LeadStatus): string {
  switch (status) {
    case 'completed':
    case 'booked':
    case 'qualified':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'contacted':
    case 'new':
      return 'text-amber-700 dark:text-amber-400';
    case 'suppressed':
    case 'lost':
      return 'text-red-700 dark:text-red-400';
  }
}

export function formatConsentStatus(status: ConsentStatus): string {
  switch (status) {
    case 'granted':
      return 'Granted';
    case 'pending':
      return 'Pending';
    case 'denied':
      return 'Denied';
    case 'revoked':
      return 'Revoked';
  }
}

export function formatUrgency(urgency: UrgencyLevel): string {
  switch (urgency) {
    case 'emergency':
      return 'Emergency';
    case 'same_day':
      return 'Same day';
    case 'this_week':
      return 'This week';
    case 'flexible':
      return 'Flexible';
  }
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

import { z } from 'zod';

const tradeEnum = z.enum([
  'plumbing',
  'hvac',
  'electrical',
  'roofing',
  'tree_service',
  'general_contractor',
]);

const planTierEnum = z.enum(['starter', 'professional', 'premium']);

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Enter a valid phone number.')
  .max(30, 'Phone number is too long.')
  .regex(/^[0-9+()\-\s.]+$/, 'Phone number contains invalid characters.');

export const createSessionSchema = z.object({
  userId: z.string().min(1).max(100),
});

export const leadQuerySchema = z.object({
  status: z
    .enum([
      'all',
      'new',
      'contacted',
      'qualified',
      'booked',
      'completed',
      'lost',
      'suppressed',
    ])
    .optional()
    .default('all'),
  search: z.string().max(120).optional().default(''),
});

export const tenantIdParamSchema = z.object({
  id: z.string().min(1).max(100),
});

export const updateBusinessSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  trade: tradeEnum,
  phoneNumber: phoneSchema,
  serviceArea: z.string().trim().min(2).max(160),
  businessHoursSummary: z.string().trim().min(2).max(160),
  timezone: z.string().trim().min(2).max(64),
  smsRecoveryEnabled: z.boolean(),
  recoverySmsTemplate: z.string().trim().min(10).max(480),
  consentDisclosure: z.string().trim().min(10).max(480),
});

export const createTeamMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  role: z.enum(['BUSINESS_OWNER', 'EMPLOYEE']),
  title: z.string().trim().min(2).max(100),
});

export const updateTeamMemberSchema = z
  .object({
    role: z.enum(['BUSINESS_OWNER', 'EMPLOYEE']).optional(),
    title: z.string().trim().min(2).max(100).optional(),
    active: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.role !== undefined ||
      data.title !== undefined ||
      data.active !== undefined,
    { message: 'Provide at least one field to update.' },
  );

export const createConsentSchema = z.object({
  phoneNumber: phoneSchema,
  status: z.enum(['granted', 'pending', 'denied', 'revoked']),
  source: z.string().trim().min(2).max(120),
});

export const createSuppressionSchema = z.object({
  phoneNumber: phoneSchema,
  reason: z.enum([
    'stop_keyword',
    'manual_dnc',
    'legal_request',
    'carrier_block',
  ]),
});

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  trade: tradeEnum,
  phoneNumber: phoneSchema,
  serviceArea: z.string().trim().min(2).max(160),
  businessHoursSummary: z.string().trim().min(2).max(160),
  timezone: z.string().trim().min(2).max(64),
  planTier: planTierEnum,
  ownerFullName: z.string().trim().min(2).max(100),
  ownerEmail: z.string().trim().email().max(160),
});

export const updateTenantLifecycleSchema = z
  .object({
    status: z.enum(['active', 'suspended']).optional(),
    planTier: planTierEnum.optional(),
  })
  .refine((data) => data.status !== undefined || data.planTier !== undefined, {
    message: 'Provide status or planTier to update.',
  });

export const simulateCallEventSchema = z.object({
  externalEventId: z.string().trim().min(3).max(100),
  idempotencyKey: z.string().trim().min(3).max(120),
  fromPhone: phoneSchema,
  callerName: z.string().trim().max(100).optional().default(''),
  outcome: z.enum(['answered', 'missed', 'no_answer', 'busy', 'voicemail']),
  durationSeconds: z.number().finite().min(0).max(3600).default(0),
  withinBusinessHours: z.boolean().default(true),
  recordOptInConsent: z.boolean().default(false),
});

export const simulateCustomerReplySchema = z.object({
  leadId: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1, 'Enter a customer reply message.').max(600),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type LeadQueryInput = z.infer<typeof leadQuerySchema>;
export type UpdateBusinessSettingsInput = z.infer<
  typeof updateBusinessSettingsSchema
>;
export type CreateTeamMemberInput = z.infer<typeof createTeamMemberSchema>;
export type UpdateTeamMemberInput = z.infer<typeof updateTeamMemberSchema>;
export type CreateConsentInput = z.infer<typeof createConsentSchema>;
export type CreateSuppressionInput = z.infer<typeof createSuppressionSchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantLifecycleInput = z.infer<
  typeof updateTenantLifecycleSchema
>;
export type SimulateCallEventInput = z.infer<typeof simulateCallEventSchema>;
export type SimulateCustomerReplyInput = z.infer<
  typeof simulateCustomerReplySchema
>;

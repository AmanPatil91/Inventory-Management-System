import { z } from 'zod';

export const DASHBOARD_PERIODS = Object.freeze([
  'today',
  'daily',
  'last_7_days',
  'weekly',
  'last_30_days',
  'last_90_days',
  'monthly',
  'current_month',
  'previous_month',
  'current_year',
  'financial_year',
  'all_time',
  'yearly',
  'custom',
]);

export const dashboardQuerySchema = {
  query: z.object({
    period: z.enum(DASHBOARD_PERIODS).optional().default('last_30_days'),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
};

import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

export const REPORT_TYPES = Object.freeze([
  'sales',
  'purchases',
  'inventory',
  'movements',
  'low-stock',
  'customer-outstanding',
  'supplier-outstanding',
  'profit-summary',
]);

export const reportQuerySchema = {
  params: z.object({
    type: z.enum(REPORT_TYPES),
  }),
  query: paginationSchema.extend({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    product: objectIdSchema.optional(),
    category: objectIdSchema.optional(),
    customer: objectIdSchema.optional(),
    supplier: objectIdSchema.optional(),
    paymentStatus: z.enum(['unpaid', 'partial', 'paid', 'all']).optional().default('all'),
    format: z.enum(['json', 'csv']).optional().default('json'),
  }),
};

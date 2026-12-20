import { z } from 'zod';
import { objectIdSchema } from '../../shared/validators/common.js';

export const EXPORT_RESOURCES = Object.freeze([
  'products',
  'category-products',
  'stock-summary',
  'inventory',
  'low-stock',
  'out-of-stock',
  'movements',
  'sales',
  'customer-sales',
  'purchases',
  'supplier-purchases',
  'customer-outstanding',
  'supplier-outstanding',
  'profit-summary',
  'audit-logs',
]);

export const EXPORT_FORMATS = Object.freeze(['csv', 'xlsx', 'pdf']);

export const exportResourceSchema = {
  params: z.object({
    resource: z.enum(EXPORT_RESOURCES),
  }),
  query: z.object({
    format: z.enum(EXPORT_FORMATS).optional().default('csv'),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    category: objectIdSchema.optional(),
    customer: objectIdSchema.optional(),
    supplier: objectIdSchema.optional(),
    product: objectIdSchema.optional(),
    paymentStatus: z.enum(['unpaid', 'partial', 'paid', 'all']).optional().default('all'),
    search: z.string().trim().max(120).optional().default(''),
    limit: z.coerce.number().int().min(1).max(5000).optional().default(1000),
  }),
};

export const exportDocumentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

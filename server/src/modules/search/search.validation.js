import { z } from 'zod';

export const SEARCH_TYPES = Object.freeze([
  'all',
  'products',
  'categories',
  'customers',
  'suppliers',
  'purchases',
  'sales',
  'inventory',
  'audit-logs',
]);

export const searchQuerySchema = {
  query: z.object({
    q: z.string().trim().max(120).optional().default(''),
    type: z.enum(SEARCH_TYPES).optional().default('all'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
};

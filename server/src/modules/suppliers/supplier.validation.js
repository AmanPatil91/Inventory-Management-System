import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .default('')
  .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Invalid email address');

export const createSupplierSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
      companyName: z.string().trim().max(160).optional().default(''),
      phone: z.string().trim().max(30).optional().default(''),
      email: optionalEmail,
      address: z.string().trim().max(500).optional().default(''),
      gstin: z
        .string()
        .trim()
        .max(20)
        .optional()
        .default('')
        .transform((v) => v.toUpperCase()),
      openingPayableBalance: z.coerce
        .number()
        .min(0, 'Opening payable balance cannot be negative')
        .optional()
        .default(0),
      notes: z.string().trim().max(1000).optional().default(''),
      isActive: z.boolean().optional().default(true),
    })
    .strict(),
};

export const updateSupplierSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      companyName: z.string().trim().max(160).optional(),
      phone: z.string().trim().max(30).optional(),
      email: z
        .string()
        .trim()
        .toLowerCase()
        .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Invalid email address')
        .optional(),
      address: z.string().trim().max(500).optional(),
      gstin: z
        .string()
        .trim()
        .max(20)
        .transform((v) => v.toUpperCase())
        .optional(),
      notes: z.string().trim().max(1000).optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const supplierStatusSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({ isActive: z.boolean() }).strict(),
};

export const supplierIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const listSuppliersSchema = {
  query: paginationSchema.extend({
    status: z.enum(['active', 'inactive', 'all']).optional().default('all'),
  }),
};

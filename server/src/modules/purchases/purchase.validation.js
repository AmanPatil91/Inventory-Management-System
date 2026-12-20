import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

const purchaseItemInput = z.object({
  product: objectIdSchema,
  quantity: z.coerce.number().int('Quantity must be a whole number').positive('Quantity must be greater than zero'),
  purchaseRate: z.coerce.number().min(0, 'Purchase rate cannot be negative'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative').optional().default(0),
  taxPercentage: z.coerce.number().min(0).max(100).optional().default(0),
});

export const createPurchaseSchema = {
  body: z
    .object({
      supplier: objectIdSchema,
      purchaseDate: z.string().optional(),
      items: z.array(purchaseItemInput).min(1, 'At least one item is required'),
      notes: z.string().trim().max(1000).optional().default(''),
    })
    .strict(),
};

export const updatePurchaseSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      supplier: objectIdSchema.optional(),
      purchaseDate: z.string().optional(),
      items: z.array(purchaseItemInput).min(1, 'At least one item is required').optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const recordPaymentSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      amount: z.coerce.number().positive('Payment amount must be greater than zero'),
      method: z.enum(['cash', 'bank_transfer', 'card', 'upi', 'cheque', 'other']).optional().default('bank_transfer'),
      reference: z.string().trim().max(120).optional().default(''),
      notes: z.string().trim().max(500).optional().default(''),
    })
    .strict(),
};

export const cancelPurchaseSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      reason: z.string().trim().min(3, 'Cancellation reason must be at least 3 characters').max(500),
    })
    .strict(),
};

export const purchaseIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const listPurchasesSchema = {
  query: paginationSchema.extend({
    status: z.enum(['draft', 'received', 'cancelled', 'all']).optional().default('all'),
    paymentStatus: z.enum(['unpaid', 'partial', 'paid', 'all']).optional().default('all'),
    supplier: objectIdSchema.optional(),
  }),
};

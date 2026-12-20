import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

const saleItemInput = z.object({
  product: objectIdSchema,
  quantity: z.coerce.number().int('Quantity must be a whole number').positive('Quantity must be greater than zero'),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative').optional().default(0),
  taxPercentage: z.coerce.number().min(0).max(100).optional().default(0),
});

export const createSaleSchema = {
  body: z
    .object({
      customer: objectIdSchema,
      invoiceDate: z.string().optional(),
      items: z.array(saleItemInput).min(1, 'At least one item is required'),
      notes: z.string().trim().max(1000).optional().default(''),
    })
    .strict(),
};

export const updateSaleSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      customer: objectIdSchema.optional(),
      invoiceDate: z.string().optional(),
      items: z.array(saleItemInput).min(1, 'At least one item is required').optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const recordSalePaymentSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      amount: z.coerce.number().positive('Payment amount must be greater than zero'),
      method: z.enum(['cash', 'bank_transfer', 'card', 'upi', 'cheque', 'other']).optional().default('cash'),
      reference: z.string().trim().max(120).optional().default(''),
      notes: z.string().trim().max(500).optional().default(''),
    })
    .strict(),
};

export const cancelSaleSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      reason: z.string().trim().min(3, 'Cancellation reason must be at least 3 characters').max(500),
    })
    .strict(),
};

export const saleIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const listSalesSchema = {
  query: paginationSchema.extend({
    status: z.enum(['draft', 'completed', 'cancelled', 'all']).optional().default('all'),
    paymentStatus: z.enum(['unpaid', 'partial', 'paid', 'all']).optional().default('all'),
    customer: objectIdSchema.optional(),
  }),
};

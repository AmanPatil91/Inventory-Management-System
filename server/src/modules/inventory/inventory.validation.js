import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';
import { MOVEMENT_TYPES } from './stockMovement.model.js';

export const openingStockSchema = {
  body: z
    .object({
      productId: objectIdSchema,
      quantity: z.coerce
        .number()
        .int('Quantity must be a whole number')
        .positive('Quantity must be greater than zero'),
      reason: z
        .string()
        .trim()
        .min(3, 'Reason must be at least 3 characters')
        .max(500, 'Reason must be at most 500 characters')
        .default('Opening stock entry'),
    })
    .strict(),
};

export const adjustStockSchema = {
  body: z
    .object({
      productId: objectIdSchema,
      quantity: z.coerce
        .number()
        .int('Quantity must be a whole number')
        .positive('Quantity must be greater than zero'),
      type: z.enum([MOVEMENT_TYPES.MANUAL_INCREASE, MOVEMENT_TYPES.MANUAL_DECREASE]),
      reason: z
        .string()
        .trim()
        .min(3, 'Reason must be at least 3 characters')
        .max(500, 'Reason must be at most 500 characters'),
    })
    .strict(),
};

export const reverseMovementSchema = {
  params: z.object({
    movementId: objectIdSchema,
  }),
  body: z
    .object({
      reason: z
        .string()
        .trim()
        .min(3, 'Reason must be at least 3 characters')
        .max(500, 'Reason must be at most 500 characters'),
    })
    .strict(),
};

export const productStockParamSchema = {
  params: z.object({
    productId: objectIdSchema,
  }),
};

export const listStockSchema = {
  query: paginationSchema.extend({
    category: objectIdSchema.optional(),
    stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock']).optional(),
  }),
};

export const listMovementsSchema = {
  query: paginationSchema.extend({
    productId: objectIdSchema.optional(),
    movementType: z.enum(Object.values(MOVEMENT_TYPES)).optional(),
    performedBy: objectIdSchema.optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
};

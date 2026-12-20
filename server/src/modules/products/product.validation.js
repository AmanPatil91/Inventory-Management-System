import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

const optionalBarcode = z
  .string()
  .trim()
  .max(64, 'Barcode must be at most 64 characters')
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

const optionalImageUrl = z
  .string()
  .trim()
  .max(500, 'Image URL must be at most 500 characters')
  .optional()
  .default('')
  .refine(
    (val) => !val || val.startsWith('https://') || val.startsWith('http://') || val.startsWith('/'),
    'Image URL must start with http://, https://, or /'
  );

// Note: `.strict()` explicitly prevents direct modification of `currentStock` or `hasTransactionHistory`.
export const createProductSchema = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Product name must be at least 2 characters')
        .max(160, 'Product name must be at most 160 characters'),
      sku: z
        .string()
        .trim()
        .min(1, 'SKU is required')
        .max(64, 'SKU must be at most 64 characters')
        .transform((val) => val.toUpperCase()),
      barcode: optionalBarcode,
      category: objectIdSchema,
      description: z
        .string()
        .trim()
        .max(1000, 'Description must be at most 1000 characters')
        .optional()
        .default(''),
      unit: z
        .string()
        .trim()
        .min(1, 'Unit is required')
        .max(32, 'Unit must be at most 32 characters')
        .default('pcs'),
      purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative'),
      sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
      taxPercentage: z.coerce
        .number()
        .min(0, 'Tax percentage cannot be negative')
        .max(100, 'Tax percentage cannot exceed 100')
        .optional()
        .default(0),
      minimumStockLevel: z.coerce
        .number()
        .int('Minimum stock level must be a whole number')
        .min(0, 'Minimum stock level cannot be negative')
        .optional()
        .default(0),
      imageUrl: optionalImageUrl,
      isActive: z.boolean().optional().default(true),
    })
    .strict(),
};

export const updateProductSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Product name must be at least 2 characters')
        .max(160, 'Product name must be at most 160 characters')
        .optional(),
      sku: z
        .string()
        .trim()
        .min(1, 'SKU is required')
        .max(64, 'SKU must be at most 64 characters')
        .transform((val) => val.toUpperCase())
        .optional(),
      barcode: optionalBarcode.nullable(),
      category: objectIdSchema.optional(),
      description: z
        .string()
        .trim()
        .max(1000, 'Description must be at most 1000 characters')
        .optional(),
      unit: z.string().trim().min(1).max(32).optional(),
      purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative').optional(),
      sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative').optional(),
      taxPercentage: z.coerce
        .number()
        .min(0, 'Tax percentage cannot be negative')
        .max(100, 'Tax percentage cannot exceed 100')
        .optional(),
      minimumStockLevel: z.coerce
        .number()
        .int('Minimum stock level must be a whole number')
        .min(0, 'Minimum stock level cannot be negative')
        .optional(),
      imageUrl: z
        .string()
        .trim()
        .max(500, 'Image URL must be at most 500 characters')
        .refine(
          (val) => !val || val.startsWith('https://') || val.startsWith('http://') || val.startsWith('/'),
          'Image URL must start with http://, https://, or /'
        )
        .optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const updateProductStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      isActive: z.boolean(),
    })
    .strict(),
};

export const productIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listProductsSchema = {
  query: paginationSchema.extend({
    category: objectIdSchema.optional(),
    stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock']).optional(),
    status: z.enum(['active', 'inactive', 'all']).optional().default('all'),
    sort: z
      .enum(['name', '-name', 'sku', '-sku', 'sellingPrice', '-sellingPrice', 'createdAt', '-createdAt'])
      .optional()
      .default('-createdAt'),
  }),
};

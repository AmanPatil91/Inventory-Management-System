import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

export const createCategorySchema = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Category name must be at least 2 characters')
        .max(80, 'Category name must be at most 80 characters'),
      description: z
        .string()
        .trim()
        .max(500, 'Description must be at most 500 characters')
        .optional()
        .default(''),
      isActive: z.boolean().optional().default(true),
    })
    .strict(),
};

export const updateCategorySchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Category name must be at least 2 characters')
        .max(80, 'Category name must be at most 80 characters')
        .optional(),
      description: z
        .string()
        .trim()
        .max(500, 'Description must be at most 500 characters')
        .optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const categoryIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listCategoriesSchema = {
  query: paginationSchema.extend({
    isActive: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === 'true')),
  }),
};

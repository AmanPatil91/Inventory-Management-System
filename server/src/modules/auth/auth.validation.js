import { z } from 'zod';
import { ROLES } from '../../shared/constants/index.js';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

export const registerSchema = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be at most 100 characters'),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  }).strict(), // rejects any unexpected field such as `role` or `isActive`
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const updateRoleSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    role: z.enum(Object.values(ROLES), {
      message: `Role must be one of: ${Object.values(ROLES).join(', ')}`,
    }),
  }),
};

export const updateStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
};

export const listUsersSchema = {
  query: paginationSchema,
};

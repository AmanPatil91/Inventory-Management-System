import { z } from 'zod';
import { IMPORT_MODULES } from './importTemplates.js';

export const importModuleParamSchema = {
  params: z.object({
    module: z.enum(IMPORT_MODULES),
  }),
};

export const importPreviewSchema = {
  params: z.object({
    module: z.enum(IMPORT_MODULES),
  }),
  body: z.object({
    filename: z.string().trim().max(255).optional().default('import.csv'),
    csvContent: z
      .string()
      .min(1, 'CSV content is required')
      .max(5 * 1024 * 1024, 'CSV file exceeds maximum allowed size of 5 MB'),
    columnMapping: z.record(z.string(), z.string()).optional().default({}),
  }),
};

export const listHistorySchema = {
  query: z.object({
    module: z.enum(IMPORT_MODULES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

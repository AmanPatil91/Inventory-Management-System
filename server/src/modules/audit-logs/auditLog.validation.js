import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

export const listAuditLogsSchema = {
  query: paginationSchema.extend({
    user: objectIdSchema.optional(),
    module: z.string().trim().lowercase().optional(),
    action: z.string().trim().uppercase().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
};

export const auditLogIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

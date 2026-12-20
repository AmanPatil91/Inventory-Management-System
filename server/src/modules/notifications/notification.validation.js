import { z } from 'zod';
import { objectIdSchema, paginationSchema } from '../../shared/validators/common.js';

export const listNotificationsSchema = {
  query: paginationSchema.extend({
    unreadOnly: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
  }),
};

export const notificationIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

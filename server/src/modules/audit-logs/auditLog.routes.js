import { Router } from 'express';
import { ROLES } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { auditLogIdParamSchema, listAuditLogsSchema } from './auditLog.validation.js';
import * as auditLogController from './auditLog.controller.js';

const router = Router();

// Strictly Admin-only and strictly READ-ONLY (no POST/PUT/PATCH/DELETE endpoints)
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validateRequest(listAuditLogsSchema), auditLogController.listAuditLogs);
router.get('/:id', validateRequest(auditLogIdParamSchema), auditLogController.getAuditLogById);

export default router;

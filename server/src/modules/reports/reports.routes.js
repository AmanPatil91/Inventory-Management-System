import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { reportQuerySchema } from './reports.validation.js';
import * as reportsController from './reports.controller.js';

const router = Router();
router.use(authenticate);

router.get(
  '/:type',
  authorizePermission(PERMISSIONS.REPORTS_VIEW),
  validateRequest(reportQuerySchema),
  reportsController.getReport
);

export default router;

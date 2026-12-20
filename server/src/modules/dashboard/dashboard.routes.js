import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { dashboardQuerySchema } from './dashboard.validation.js';
import * as dashboardController from './dashboard.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', authorizePermission(PERMISSIONS.DASHBOARD_VIEW), validateRequest(dashboardQuerySchema), dashboardController.getDashboard);

export default router;

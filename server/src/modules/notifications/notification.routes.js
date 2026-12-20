import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import { listNotificationsSchema, notificationIdParamSchema } from './notification.validation.js';
import * as notificationController from './notification.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', authorizePermission(PERMISSIONS.NOTIFICATIONS_VIEW), validateRequest(listNotificationsSchema), notificationController.listNotifications);
router.post('/sync', authorizePermission(PERMISSIONS.NOTIFICATIONS_VIEW), notificationController.syncNotifications);
router.patch('/read-all', authorizePermission(PERMISSIONS.NOTIFICATIONS_VIEW), notificationController.markAllAsRead);
router.patch('/:id/read', authorizePermission(PERMISSIONS.NOTIFICATIONS_VIEW), validateRequest(notificationIdParamSchema), notificationController.markAsRead);

export default router;

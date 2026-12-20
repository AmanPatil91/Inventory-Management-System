import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isTestEnv } from '../../config/environment.js';
import { ROLES, PERMISSIONS } from '../../shared/constants/index.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize, authorizePermission } from '../../middlewares/authorize.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import * as authController from './auth.controller.js';
import {
  registerSchema,
  loginSchema,
  updateRoleSchema,
  updateStatusSchema,
  listUsersSchema,
} from './auth.validation.js';

const router = Router();

// Stricter rate limit for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv,
  message: {
    success: false,
    statusCode: 429,
    message: 'Too many authentication attempts. Please try again later.',
    errors: [],
  },
});

// Public auth endpoints
router.post('/register', authLimiter, validateRequest(registerSchema), authController.register);
router.post('/login', authLimiter, validateRequest(loginSchema), authController.login);
router.post('/logout', authController.logout);

// Protected current-user endpoint
router.get('/me', authenticate, authController.me);

// Admin-only user & role management endpoints
router.get(
  '/users',
  authenticate,
  authorize(ROLES.ADMIN),
  authorizePermission(PERMISSIONS.USERS_VIEW),
  validateRequest(listUsersSchema),
  authController.listUsers
);

router.patch(
  '/users/:id/role',
  authenticate,
  authorize(ROLES.ADMIN),
  authorizePermission(PERMISSIONS.USERS_MANAGE),
  validateRequest(updateRoleSchema),
  authController.updateUserRole
);

router.patch(
  '/users/:id/status',
  authenticate,
  authorize(ROLES.ADMIN),
  authorizePermission(PERMISSIONS.USERS_MANAGE),
  validateRequest(updateStatusSchema),
  authController.updateUserStatus
);

export default router;

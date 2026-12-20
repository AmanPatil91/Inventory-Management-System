import { getPermissionsForRole } from '../shared/constants/index.js';
import { ApiError } from '../shared/utils/ApiError.js';

/**
 * Role-based authorization middleware.
 * Ensures the authenticated user holds one of the allowed roles.
 */
export const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
    return next(ApiError.forbidden('You do not have permission to perform this action'));
  }

  return next();
};

/**
 * Permission-based authorization middleware.
 * Ensures the authenticated user has all required permissions.
 */
export const authorizePermission = (...requiredPermissions) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  const userPermissions = req.user.permissions || getPermissionsForRole(req.user.role);
  const hasAll = requiredPermissions.every((perm) => userPermissions.includes(perm));

  if (!hasAll) {
    return next(ApiError.forbidden('You do not have the required permission for this action'));
  }

  return next();
};

import { isProduction } from '../../config/environment.js';
import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as authService from './auth.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function setAuthCookie(res, token) {
  res.cookie('token', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie('token', {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/',
  });
}

export const register = asyncHandler(async (req, res) => {
  const { user, permissions, token } = await authService.registerUser(req.body);
  setAuthCookie(res, token);
  await logAuditEvent({
    req,
    user,
    action: 'REGISTER',
    module: 'auth',
    entityId: user.id,
    entityName: user.email,
    newValues: { name: user.name, email: user.email, role: user.role },
    description: `User registered: ${user.email}`,
  });
  return ApiResponse.created({ user, permissions, token }, 'Account created successfully').send(res);
});

export const login = asyncHandler(async (req, res) => {
  const { user, permissions, token } = await authService.loginUser(req.body);
  setAuthCookie(res, token);
  await logAuditEvent({
    req,
    user,
    action: 'LOGIN',
    module: 'auth',
    entityId: user.id,
    entityName: user.email,
    description: `User signed in: ${user.email}`,
  });
  return ApiResponse.ok({ user, permissions, token }, 'Signed in successfully').send(res);
});

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  if (req.user) {
    await logAuditEvent({
      req,
      action: 'LOGOUT',
      module: 'auth',
      entityId: req.user.id,
      entityName: req.user.email,
      description: `User signed out: ${req.user.email}`,
    });
  }
  return ApiResponse.ok(null, 'Signed out successfully').send(res);
});

export const me = asyncHandler(async (req, res) => {
  const { user, permissions } = await authService.getCurrentUser(req.user.id);
  return ApiResponse.ok({ user, permissions }, 'Authenticated user retrieved').send(res);
});

export const listUsers = asyncHandler(async (req, res) => {
  const { users, meta } = await authService.listUsers(req.query);
  return ApiResponse.ok({ users }, 'Users retrieved successfully', meta).send(res);
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const result = await authService.updateUserRole(req.params.id, req.body.role, req.user.id);
  await logAuditEvent({
    req,
    action: 'ROLE_CHANGED',
    module: 'users',
    entityId: result.user.id,
    entityName: result.user.email,
    newValues: { role: result.user.role },
    description: `Updated role for ${result.user.email} to ${result.user.role}`,
  });
  return ApiResponse.ok(result, 'User role updated successfully').send(res);
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const result = await authService.updateUserStatus(req.params.id, req.body.isActive, req.user.id);
  await logAuditEvent({
    req,
    action: 'STATUS_CHANGED',
    module: 'users',
    entityId: result.user.id,
    entityName: result.user.email,
    newValues: { isActive: result.user.isActive },
    description: `${result.user.isActive ? 'Activated' : 'Deactivated'} user ${result.user.email}`,
  });
  return ApiResponse.ok(result, 'User status updated successfully').send(res);
});

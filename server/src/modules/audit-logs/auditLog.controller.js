import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as auditLogService from './auditLog.service.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { logs, meta } = await auditLogService.listAuditLogs(req.query);
  return ApiResponse.ok({ logs }, 'Audit logs retrieved', meta).send(res);
});

export const getAuditLogById = asyncHandler(async (req, res) => {
  const log = await auditLogService.getAuditLogById(req.params.id);
  return ApiResponse.ok({ log }, 'Audit log retrieved').send(res);
});

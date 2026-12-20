import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as supplierService from './supplier.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.body);
  await logAuditEvent({ req, action: 'CREATE', module: 'suppliers', entityId: supplier.id, entityName: supplier.name, newValues: req.body, description: `Created supplier "${supplier.name}"` });
  return ApiResponse.created({ supplier }, 'Supplier created successfully').send(res);
});

export const listSuppliers = asyncHandler(async (req, res) => {
  const { suppliers, meta } = await supplierService.listSuppliers(req.query);
  return ApiResponse.ok({ suppliers }, 'Suppliers retrieved successfully', meta).send(res);
});

export const getSupplierById = asyncHandler(async (req, res) => {
  const data = await supplierService.getSupplierById(req.params.id);
  return ApiResponse.ok(data, 'Supplier retrieved successfully').send(res);
});

export const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplier(req.params.id, req.body);
  await logAuditEvent({ req, action: 'UPDATE', module: 'suppliers', entityId: supplier.id, entityName: supplier.name, newValues: req.body, description: `Updated supplier "${supplier.name}"` });
  return ApiResponse.ok({ supplier }, 'Supplier updated successfully').send(res);
});

export const updateSupplierStatus = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplierStatus(req.params.id, req.body.isActive);
  await logAuditEvent({ req, action: supplier.isActive ? 'ACTIVATE' : 'DEACTIVATE', module: 'suppliers', entityId: supplier.id, entityName: supplier.name, newValues: { isActive: supplier.isActive }, description: `${supplier.isActive ? 'Activated' : 'Deactivated'} supplier "${supplier.name}"` });
  return ApiResponse.ok({ supplier }, 'Supplier status updated successfully').send(res);
});

export const deleteSupplier = asyncHandler(async (req, res) => {
  const { action, supplier, message } = await supplierService.deleteOrDeactivateSupplier(req.params.id);
  await logAuditEvent({ req, action: action === 'deactivated' ? 'DEACTIVATE' : 'DELETE', module: 'suppliers', entityId: supplier.id, entityName: supplier.name, description: `${action === 'deactivated' ? 'Deactivated' : 'Deleted'} supplier "${supplier.name}"` });
  return ApiResponse.ok({ action, supplier }, message).send(res);
});

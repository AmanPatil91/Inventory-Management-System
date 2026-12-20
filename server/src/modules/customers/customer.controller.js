import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as customerService from './customer.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer(req.body);
  await logAuditEvent({ req, action: 'CREATE', module: 'customers', entityId: customer.id, entityName: customer.name, newValues: req.body, description: `Created customer "${customer.name}"` });
  return ApiResponse.created({ customer }, 'Customer created successfully').send(res);
});

export const listCustomers = asyncHandler(async (req, res) => {
  const { customers, meta } = await customerService.listCustomers(req.query);
  return ApiResponse.ok({ customers }, 'Customers retrieved successfully', meta).send(res);
});

export const getCustomerById = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerById(req.params.id);
  return ApiResponse.ok(data, 'Customer retrieved successfully').send(res);
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer(req.params.id, req.body);
  await logAuditEvent({ req, action: 'UPDATE', module: 'customers', entityId: customer.id, entityName: customer.name, newValues: req.body, description: `Updated customer "${customer.name}"` });
  return ApiResponse.ok({ customer }, 'Customer updated successfully').send(res);
});

export const updateCustomerStatus = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomerStatus(req.params.id, req.body.isActive);
  await logAuditEvent({ req, action: customer.isActive ? 'ACTIVATE' : 'DEACTIVATE', module: 'customers', entityId: customer.id, entityName: customer.name, newValues: { isActive: customer.isActive }, description: `${customer.isActive ? 'Activated' : 'Deactivated'} customer "${customer.name}"` });
  return ApiResponse.ok({ customer }, 'Customer status updated successfully').send(res);
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  const { action, customer, message } = await customerService.deleteOrDeactivateCustomer(req.params.id);
  await logAuditEvent({ req, action: action === 'deactivated' ? 'DEACTIVATE' : 'DELETE', module: 'customers', entityId: customer.id, entityName: customer.name, description: `${action === 'deactivated' ? 'Deactivated' : 'Deleted'} customer "${customer.name}"` });
  return ApiResponse.ok({ action, customer }, message).send(res);
});

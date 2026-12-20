import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as inventoryService from './inventory.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const getSummary = asyncHandler(async (_req, res) => {
  const summary = await inventoryService.getStockSummary();
  return ApiResponse.ok({ summary }, 'Inventory summary retrieved').send(res);
});

export const listStock = asyncHandler(async (req, res) => {
  const { items, meta } = await inventoryService.listStock(req.query);
  return ApiResponse.ok({ items }, 'Inventory stock retrieved', meta).send(res);
});

export const listLowStock = asyncHandler(async (req, res) => {
  const { items, meta } = await inventoryService.listLowStock(req.query);
  return ApiResponse.ok({ items }, 'Low stock alerts retrieved', meta).send(res);
});

export const getProductStock = asyncHandler(async (req, res) => {
  const data = await inventoryService.getProductStock(req.params.productId);
  return ApiResponse.ok(data, 'Product stock retrieved').send(res);
});

export const listMovements = asyncHandler(async (req, res) => {
  const { movements, meta } = await inventoryService.listMovements(req.query);
  return ApiResponse.ok({ movements }, 'Stock movements retrieved', meta).send(res);
});

export const recordOpeningStock = asyncHandler(async (req, res) => {
  const result = await inventoryService.recordOpeningStock({
    ...req.body,
    performedBy: req.user.id,
  });
  await logAuditEvent({
    req,
    action: 'OPENING_STOCK',
    module: 'inventory',
    entityId: req.body.productId,
    previousValues: { quantity: result.movement.previousStock },
    newValues: { quantity: result.movement.newStock, reason: req.body.reason },
    description: `Recorded opening stock (+${req.body.quantity})`,
  });
  return ApiResponse.created(result, 'Opening stock recorded').send(res);
});

export const adjustStock = asyncHandler(async (req, res) => {
  const result = await inventoryService.adjustStock({
    ...req.body,
    performedBy: req.user.id,
  });
  await logAuditEvent({
    req,
    action: 'ADJUST',
    module: 'inventory',
    entityId: req.body.productId,
    previousValues: { quantity: result.movement.previousStock },
    newValues: { quantity: result.movement.newStock, type: req.body.type, reason: req.body.reason },
    description: `Stock adjustment (${req.body.type}: ${req.body.quantity})`,
  });
  return ApiResponse.created(result, 'Stock adjusted successfully').send(res);
});

export const reverseMovement = asyncHandler(async (req, res) => {
  const result = await inventoryService.reverseMovement({
    movementId: req.params.movementId,
    reason: req.body.reason,
    performedBy: req.user.id,
  });
  await logAuditEvent({
    req,
    action: 'REVERSE',
    module: 'inventory',
    entityId: req.params.movementId,
    previousValues: { quantity: result.movement.previousStock },
    newValues: { quantity: result.movement.newStock, reason: req.body.reason },
    description: `Reversed stock movement ${req.params.movementId}`,
  });
  return ApiResponse.created(result, 'Stock movement reversed successfully').send(res);
});

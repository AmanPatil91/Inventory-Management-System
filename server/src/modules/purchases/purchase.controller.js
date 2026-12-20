import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as purchaseService from './purchase.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const createPurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.createPurchaseDraft(req.body, req.user.id);
  await logAuditEvent({ req, action: 'CREATE', module: 'purchases', entityId: purchase.id, entityName: purchase.purchaseNumber, newValues: { grandTotal: purchase.grandTotal, status: purchase.status }, description: `Created purchase draft ${purchase.purchaseNumber}` });
  return ApiResponse.created({ purchase }, 'Purchase draft created').send(res);
});

export const updatePurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.updatePurchaseDraft(req.params.id, req.body);
  await logAuditEvent({ req, action: 'UPDATE', module: 'purchases', entityId: purchase.id, entityName: purchase.purchaseNumber, newValues: { grandTotal: purchase.grandTotal }, description: `Updated purchase draft ${purchase.purchaseNumber}` });
  return ApiResponse.ok({ purchase }, 'Purchase draft updated').send(res);
});

export const receivePurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.receivePurchase(req.params.id, req.user.id);
  await logAuditEvent({ req, action: 'RECEIVE', module: 'purchases', entityId: purchase.id, entityName: purchase.purchaseNumber, newValues: { status: purchase.status, grandTotal: purchase.grandTotal }, description: `Received purchase ${purchase.purchaseNumber}` });
  return ApiResponse.ok({ purchase }, 'Purchase received and stock updated').send(res);
});

export const recordPayment = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.recordSupplierPayment(req.params.id, req.body, req.user.id);
  await logAuditEvent({ req, action: 'PAYMENT_RECORDED', module: 'purchases', entityId: purchase.id, entityName: purchase.purchaseNumber, newValues: { amount: req.body.amount, method: req.body.method, paymentStatus: purchase.paymentStatus }, description: `Recorded supplier payment of ${req.body.amount} on ${purchase.purchaseNumber}` });
  return ApiResponse.ok({ purchase }, 'Supplier payment recorded').send(res);
});

export const cancelPurchase = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.cancelPurchase(req.params.id, req.body, req.user.id);
  await logAuditEvent({ req, action: 'CANCEL', module: 'purchases', entityId: purchase.id, entityName: purchase.purchaseNumber, newValues: { status: purchase.status, reason: req.body.reason }, description: `Cancelled purchase ${purchase.purchaseNumber}` });
  return ApiResponse.ok({ purchase }, 'Purchase cancelled').send(res);
});

export const listPurchases = asyncHandler(async (req, res) => {
  const { purchases, meta } = await purchaseService.listPurchases(req.query);
  return ApiResponse.ok({ purchases }, 'Purchases retrieved', meta).send(res);
});

export const getPurchaseById = asyncHandler(async (req, res) => {
  const purchase = await purchaseService.getPurchaseById(req.params.id);
  return ApiResponse.ok({ purchase }, 'Purchase retrieved').send(res);
});

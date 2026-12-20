import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as saleService from './sale.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const createSale = asyncHandler(async (req, res) => {
  const sale = await saleService.createSaleDraft(req.body, req.user.id);
  await logAuditEvent({ req, action: 'CREATE', module: 'sales', entityId: sale.id, entityName: sale.invoiceNumber, newValues: { grandTotal: sale.grandTotal, status: sale.status }, description: `Created draft invoice ${sale.invoiceNumber}` });
  return ApiResponse.created({ sale }, 'Draft invoice created').send(res);
});

export const updateSale = asyncHandler(async (req, res) => {
  const sale = await saleService.updateSaleDraft(req.params.id, req.body);
  await logAuditEvent({ req, action: 'UPDATE', module: 'sales', entityId: sale.id, entityName: sale.invoiceNumber, newValues: { grandTotal: sale.grandTotal }, description: `Updated draft invoice ${sale.invoiceNumber}` });
  return ApiResponse.ok({ sale }, 'Draft invoice updated').send(res);
});

export const completeSale = asyncHandler(async (req, res) => {
  const sale = await saleService.completeSale(req.params.id, req.user.id);
  await logAuditEvent({ req, action: 'COMPLETE', module: 'sales', entityId: sale.id, entityName: sale.invoiceNumber, newValues: { status: sale.status, grandTotal: sale.grandTotal }, description: `Completed sale ${sale.invoiceNumber}` });
  return ApiResponse.ok({ sale }, 'Sale completed and stock updated').send(res);
});

export const recordPayment = asyncHandler(async (req, res) => {
  const sale = await saleService.recordCustomerPayment(req.params.id, req.body, req.user.id);
  await logAuditEvent({ req, action: 'PAYMENT_RECORDED', module: 'sales', entityId: sale.id, entityName: sale.invoiceNumber, newValues: { amount: req.body.amount, method: req.body.method, paymentStatus: sale.paymentStatus }, description: `Recorded customer payment of ${req.body.amount} on ${sale.invoiceNumber}` });
  return ApiResponse.ok({ sale }, 'Customer payment recorded').send(res);
});

export const cancelSale = asyncHandler(async (req, res) => {
  const sale = await saleService.cancelSale(req.params.id, req.body, req.user.id);
  await logAuditEvent({ req, action: 'CANCEL', module: 'sales', entityId: sale.id, entityName: sale.invoiceNumber, newValues: { status: sale.status, reason: req.body.reason }, description: `Cancelled invoice ${sale.invoiceNumber}` });
  return ApiResponse.ok({ sale }, 'Invoice cancelled').send(res);
});

export const listSales = asyncHandler(async (req, res) => {
  const { sales, meta } = await saleService.listSales(req.query);
  return ApiResponse.ok({ sales }, 'Invoices retrieved', meta).send(res);
});

export const getSaleById = asyncHandler(async (req, res) => {
  const sale = await saleService.getSaleById(req.params.id);
  return ApiResponse.ok({ sale }, 'Invoice retrieved').send(res);
});

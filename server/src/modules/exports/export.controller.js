import { PERMISSIONS } from '../../shared/constants/index.js';
import { ApiError } from '../../shared/utils/ApiError.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { Sale } from '../sales/sale.model.js';
import { Purchase } from '../purchases/purchase.model.js';
import { collectExportDataset } from './export.service.js';
import {
  generateCsvBuffer,
  generateDocumentPdfBuffer,
  generatePdfBuffer,
  generateXlsxBuffer,
} from './export.generators.js';

const MIME = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

export const exportResource = asyncHandler(async (req, res) => {
  const { resource } = req.params;
  const format = req.query.format || 'csv';

  const dataset = await collectExportDataset(req.user, resource, req.query);

  let buffer;
  if (format === 'xlsx') {
    buffer = await generateXlsxBuffer(dataset);
  } else if (format === 'pdf') {
    buffer = await generatePdfBuffer(dataset);
  } else {
    buffer = generateCsvBuffer(dataset.columns, dataset.rows);
  }

  res.setHeader('Content-Type', MIME[format]);
  res.setHeader('Content-Disposition', `attachment; filename="${dataset.filename}.${format}"`);
  return res.status(200).send(buffer);
});

export const exportInvoicePdf = asyncHandler(async (req, res) => {
  if (!req.user.permissions?.includes(PERMISSIONS.SALES_VIEW)) {
    throw ApiError.forbidden('You do not have permission to export invoices');
  }
  const sale = await Sale.findById(req.params.id).populate(
    'customer',
    'name companyName address phone email gstin'
  );
  if (!sale) throw ApiError.notFound('Invoice not found');

  const buffer = await generateDocumentPdfBuffer({
    kind: 'Invoice',
    docNumber: sale.invoiceNumber,
    date: sale.invoiceDate ? new Date(sale.invoiceDate).toISOString().slice(0, 10) : '',
    partyLabel: 'Bill To',
    party: sale.customer,
    items: sale.items.map((i) => ({ ...i.toObject?.() ?? i, rate: i.sellingPrice })),
    totals: sale,
    status: sale.status,
    paymentStatus: sale.paymentStatus,
    notes: sale.notes,
  });

  res.setHeader('Content-Type', MIME.pdf);
  res.setHeader('Content-Disposition', `attachment; filename="${sale.invoiceNumber}.pdf"`);
  return res.status(200).send(buffer);
});

export const exportPurchaseOrderPdf = asyncHandler(async (req, res) => {
  if (!req.user.permissions?.includes(PERMISSIONS.PURCHASES_VIEW)) {
    throw ApiError.forbidden('You do not have permission to export purchase orders');
  }
  const purchase = await Purchase.findById(req.params.id).populate(
    'supplier',
    'name companyName address phone email gstin'
  );
  if (!purchase) throw ApiError.notFound('Purchase order not found');

  const buffer = await generateDocumentPdfBuffer({
    kind: 'Purchase Order',
    docNumber: purchase.purchaseNumber,
    date: purchase.purchaseDate ? new Date(purchase.purchaseDate).toISOString().slice(0, 10) : '',
    partyLabel: 'Supplier',
    party: purchase.supplier,
    items: purchase.items.map((i) => ({ ...i.toObject?.() ?? i, rate: i.purchaseRate })),
    totals: purchase,
    status: purchase.status,
    paymentStatus: purchase.paymentStatus,
    notes: purchase.notes,
  });

  res.setHeader('Content-Type', MIME.pdf);
  res.setHeader('Content-Disposition', `attachment; filename="${purchase.purchaseNumber}.pdf"`);
  return res.status(200).send(buffer);
});

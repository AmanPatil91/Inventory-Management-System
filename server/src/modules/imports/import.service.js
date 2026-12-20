import mongoose from 'mongoose';
import { PERMISSIONS, getPermissionsForRole } from '../../shared/constants/index.js';
import { ApiError } from '../../shared/utils/ApiError.js';
import { calcDocumentTotals, calcLineTotals, fromCents, toCents } from '../../shared/utils/money.js';
import { Category, toSlug } from '../categories/category.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { Customer } from '../customers/customer.model.js';
import { Product } from '../products/product.model.js';
import { Purchase } from '../purchases/purchase.model.js';
import { Sale } from '../sales/sale.model.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';
import { parseCsv, sanitizeCell } from './csvParser.js';
import { MODULE_SCHEMAS } from './importTemplates.js';
import { ImportHistory } from './importHistory.model.js';

const MAX_ROWS = 5000;

const MODULE_MANAGE_PERMISSION = Object.freeze({
  categories: PERMISSIONS.CATEGORIES_MANAGE,
  suppliers: PERMISSIONS.SUPPLIERS_MANAGE,
  customers: PERMISSIONS.CUSTOMERS_MANAGE,
  purchases: PERMISSIONS.PURCHASES_MANAGE,
  sales: PERMISSIONS.SALES_MANAGE,
});

export function assertImportPermission(user, module) {
  const perm = MODULE_MANAGE_PERMISSION[module];
  if (!perm) throw ApiError.badRequest(`Unsupported import module: ${module}`);
  const perms = user?.permissions || getPermissionsForRole(user?.role);
  if (!perms.includes(perm)) {
    throw ApiError.forbidden(`You do not have permission to import ${module}`);
  }
}

const MODULE_HEADER_ALIASES = Object.freeze({
  categories: {
    category_name: 'name',
    status: 'isActive',
  },
  suppliers: {
    supplier_name: 'name',
    company_name: 'companyName',
    opening_payable: 'openingPayableBalance',
    status: 'isActive',
  },
  customers: {
    customer_name: 'name',
    company_name: 'companyName',
    opening_receivable: 'openingReceivableBalance',
    status: 'isActive',
  },
  purchases: {
    purchase_number: 'purchaseNumber',
    supplier_name: 'supplierName',
    supplier_email: 'supplierEmail',
    purchase_date: 'purchaseDate',
    unit_price: 'purchaseRate',
    purchase_rate: 'purchaseRate',
    tax_percent: 'taxPercentage',
    tax_percentage: 'taxPercentage',
    payment_status: 'paymentStatus',
  },
  sales: {
    invoice_number: 'invoiceNumber',
    sale_id: 'invoiceNumber',
    customer_name: 'customerName',
    customer_email: 'customerEmail',
    customer_id: 'customerName',
    invoice_date: 'invoiceDate',
    sale_date: 'invoiceDate',
    product_id: 'productId',
    product_name: 'productName',
    unit_price: 'sellingPrice',
    unit_price_inr: 'sellingPrice',
    selling_price: 'sellingPrice',
    total_amount_inr: 'totalAmount',
    total_amount: 'totalAmount',
    tax_percent: 'taxPercentage',
    tax_percentage: 'taxPercentage',
    payment_status: 'paymentStatus',
    sale_status: 'saleStatus',
  },
});

function normalizeHeaderKey(header) {
  return String(header || '').trim().toLowerCase();
}

function buildEffectiveMapping(module, columnMapping = {}) {
  const normalized = {};
  for (const [k, v] of Object.entries(MODULE_HEADER_ALIASES[module] || {})) {
    normalized[normalizeHeaderKey(k)] = v;
  }
  for (const [k, v] of Object.entries(columnMapping || {})) {
    normalized[normalizeHeaderKey(k)] = v;
  }
  return normalized;
}

function resolveMappedKey(header, mapping = {}) {
  const norm = normalizeHeaderKey(header);
  return mapping[norm] || header;
}

function applyColumnMapping(rawObj, mapping = {}) {
  if (!mapping || Object.keys(mapping).length === 0) return rawObj;
  const mapped = {};
  for (const [key, val] of Object.entries(rawObj)) {
    const target = resolveMappedKey(key, mapping);
    mapped[target] = val;
  }
  return mapped;
}

function parseBool(val, defaultVal = true) {
  if (val === undefined || val === null || val === '') return defaultVal;
  const norm = String(val).trim().toLowerCase();
  if (['true', '1', 'yes', 'active'].includes(norm)) return true;
  if (['false', '0', 'no', 'inactive'].includes(norm)) return false;
  return null;
}

function parseDateStrict(val) {
  const s = sanitizeCell(val);
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function isValidEmail(email) {
  return !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parseAndCheckHeaders(module, csvContent, columnMapping) {
  const schema = MODULE_SCHEMAS[module];
  if (!schema) throw ApiError.badRequest(`Unsupported import module: ${module}`);

  let parsed;
  try {
    parsed = parseCsv(csvContent);
  } catch (err) {
    throw ApiError.badRequest(err.message);
  }

  if (parsed.records.length === 0) {
    throw ApiError.badRequest('CSV file contains headers only — no data rows found');
  }
  if (parsed.records.length > MAX_ROWS) {
    throw ApiError.badRequest(`CSV file exceeds maximum of ${MAX_ROWS} rows`);
  }

  const effectiveMapping = buildEffectiveMapping(module, columnMapping);
  const effectiveHeaders = parsed.headers.map((h) => resolveMappedKey(h, effectiveMapping));
  const missingHeaders = schema.requiredHeaders.filter((req) => !effectiveHeaders.includes(req));
  if (missingHeaders.length > 0) {
    throw ApiError.badRequest(
      `Missing required CSV column(s): ${missingHeaders.join(', ')}`,
      missingHeaders.map((h) => ({ field: h, message: `Column "${h}" is required` }))
    );
  }

  const records = parsed.records.map((r) => ({
    rowNumber: r.rowNumber,
    data: applyColumnMapping(r.data, effectiveMapping),
  }));

  return { headers: parsed.headers, requiredHeaders: schema.requiredHeaders, optionalHeaders: schema.optionalHeaders, records };
}

async function validateRows(module, records) {
  const errors = [];
  const validRows = [];
  const seenKeys = new Set();

  if (module === 'categories') {
    const existing = await Category.find({}).select('slug name');
    const existingSlugs = new Set(existing.map((c) => c.slug));

    for (const { rowNumber, data } of records) {
      const name = sanitizeCell(data.name);
      const description = sanitizeCell(data.description);
      const isActive = parseBool(data.isActive, true);
      const rowErrors = [];

      if (name.length < 2) rowErrors.push('Name must be at least 2 characters');
      if (isActive === null) rowErrors.push('isActive must be true or false');

      const slug = toSlug(name);
      if (slug && existingSlugs.has(slug)) rowErrors.push(`Duplicate category already exists: "${name}"`);
      if (slug && seenKeys.has(slug)) rowErrors.push(`Duplicate category in CSV: "${name}"`);

      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, message: rowErrors.join('; ') });
      } else {
        seenKeys.add(slug);
        validRows.push({ rowNumber, name, slug, description, isActive });
      }
    }
    return { validRows, errors, groupedDocs: validRows };
  }

  if (module === 'suppliers' || module === 'customers') {
    const Model = module === 'suppliers' ? Supplier : Customer;
    const balanceField = module === 'suppliers' ? 'openingPayableBalance' : 'openingReceivableBalance';
    const existing = await Model.find({}).select('name email');
    const existingEmails = new Set(existing.filter((x) => x.email).map((x) => x.email.toLowerCase()));
    const existingNames = new Set(existing.map((x) => x.name.toLowerCase()));

    for (const { rowNumber, data } of records) {
      const name = sanitizeCell(data.name);
      const companyName = sanitizeCell(data.companyName);
      const phone = sanitizeCell(data.phone);
      const email = sanitizeCell(data.email).toLowerCase();
      const address = sanitizeCell(data.address);
      const gstin = sanitizeCell(data.gstin).toUpperCase();
      const notes = sanitizeCell(data.notes);
      const rawBal = sanitizeCell(data[balanceField]);
      const balance = rawBal === '' ? 0 : Number(rawBal);
      const isActive = parseBool(data.isActive, true);
      const rowErrors = [];

      if (name.length < 2) rowErrors.push('Name must be at least 2 characters');
      if (!isValidEmail(email)) rowErrors.push(`Invalid email: "${email}"`);
      if (Number.isNaN(balance) || balance < 0) rowErrors.push(`${balanceField} must be a non-negative number`);
      if (isActive === null) rowErrors.push('isActive must be true or false');

      const dupKey = email || `name:${name.toLowerCase()}`;
      if (email && existingEmails.has(email)) rowErrors.push(`Duplicate ${module.slice(0, -1)} email exists: "${email}"`);
      else if (!email && name && existingNames.has(name.toLowerCase())) rowErrors.push(`Duplicate ${module.slice(0, -1)} name exists: "${name}"`);
      if (seenKeys.has(dupKey)) rowErrors.push(`Duplicate entry inside CSV: "${email || name}"`);

      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, message: rowErrors.join('; ') });
      } else {
        seenKeys.add(dupKey);
        validRows.push({
          rowNumber,
          name,
          companyName,
          phone,
          email,
          address,
          gstin,
          [balanceField]: fromCents(toCents(balance)),
          notes,
          isActive,
        });
      }
    }
    return { validRows, errors, groupedDocs: validRows };
  }

  // Purchases or Sales (multi-row grouped by document number, ALWAYS imported as drafts)
  const isPurchase = module === 'purchases';
  const docNumKey = isPurchase ? 'purchaseNumber' : 'invoiceNumber';
  const dateKey = isPurchase ? 'purchaseDate' : 'invoiceDate';
  const rateKey = isPurchase ? 'purchaseRate' : 'sellingPrice';
  const partyEmailKey = isPurchase ? 'supplierEmail' : 'customerEmail';
  const partyNameKey = isPurchase ? 'supplierName' : 'customerName';

  const PartyModel = isPurchase ? Supplier : Customer;
  const DocModel = isPurchase ? Purchase : Sale;

  const [parties, products, existingDocs] = await Promise.all([
    PartyModel.find({}).select('name email'),
    Product.find({}).select('name sku unit taxPercentage'),
    DocModel.find({}).select(docNumKey),
  ]);

  const partyByEmail = new Map(parties.filter((p) => p.email).map((p) => [p.email.toLowerCase(), p]));
  const partyByName = new Map(parties.map((p) => [p.name.toLowerCase(), p]));
  const productBySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
  const existingDocNumbers = new Set(existingDocs.map((d) => String(d[docNumKey]).toUpperCase()));

  const grouped = new Map();

  for (const { rowNumber, data } of records) {
    const docNumber = sanitizeCell(data[docNumKey]).toUpperCase();
    const partyEmail = sanitizeCell(data[partyEmailKey]).toLowerCase();
    const partyName = sanitizeCell(data[partyNameKey]).toLowerCase();
    const parsedDate = parseDateStrict(data[dateKey]);
    const sku = sanitizeCell(data.sku).toUpperCase();
    const qty = Number(data.quantity);
    const rate = Number(data[rateKey]);
    const discount = data.discount === '' || data.discount === undefined ? 0 : Number(data.discount);
    const totalAmount = data.totalAmount === '' || data.totalAmount === undefined ? undefined : Number(data.totalAmount);
    const taxPct = data.taxPercentage === '' || data.taxPercentage === undefined ? undefined : Number(data.taxPercentage);
    const notes = sanitizeCell(data.notes);
    const rowErrors = [];

    if (!docNumber) rowErrors.push(`${docNumKey} is required`);
    else if (existingDocNumbers.has(docNumber)) rowErrors.push(`Duplicate ${docNumKey} already exists: "${docNumber}"`);

    const party = (partyEmail && partyByEmail.get(partyEmail)) || (partyName && partyByName.get(partyName));
    if (!party) {
      rowErrors.push(`Unknown ${isPurchase ? 'supplier' : 'customer'}: "${partyEmail || partyName || '(blank)'}"`);
    }

    if (!parsedDate) rowErrors.push(`Invalid date: "${data[dateKey]}"`);

    const product = productBySku.get(sku);
    if (!product) rowErrors.push(`Unknown product SKU: "${sku || '(blank)'}"`);

    if (!Number.isInteger(qty) || qty <= 0) rowErrors.push('Quantity must be a positive whole number');
    if (Number.isNaN(rate) || rate < 0) rowErrors.push(`${rateKey} must be a non-negative number`);
    if (Number.isNaN(discount) || discount < 0) rowErrors.push('Discount must be non-negative');
    if (totalAmount !== undefined && (Number.isNaN(totalAmount) || totalAmount < 0)) {
      rowErrors.push('totalAmount must be a non-negative number');
    }
    if (taxPct !== undefined && (Number.isNaN(taxPct) || taxPct < 0 || taxPct > 100)) {
      rowErrors.push('taxPercentage must be between 0 and 100');
    }

    if (rowErrors.length > 0) {
      errors.push({ row: rowNumber, message: rowErrors.join('; ') });
      continue;
    }

    const effectiveTaxPct = taxPct ?? product.taxPercentage ?? 0;
    const calc = calcLineTotals({ quantity: qty, rate, discount, taxPercentage: effectiveTaxPct });

    const item = {
      product: product._id,
      sku: product.sku,
      name: product.name,
      unit: product.unit || 'pcs',
      quantity: qty,
      [rateKey]: fromCents(toCents(rate)),
      discount: calc.discount,
      taxPercentage: effectiveTaxPct,
      taxAmount: calc.taxAmount,
      lineSubtotal: calc.lineSubtotal,
      lineTotal: calc.lineTotal,
      _calc: calc,
    };

    validRows.push({ rowNumber, [docNumKey]: docNumber, sku, quantity: qty, [rateKey]: fromCents(toCents(rate)), party: party.name, lineTotal: calc.lineTotal });

    if (!grouped.has(docNumber)) {
      grouped.set(docNumber, {
        [docNumKey]: docNumber,
        [isPurchase ? 'supplier' : 'customer']: party._id,
        [dateKey]: parsedDate,
        notes,
        items: [],
        calcs: [],
      });
    }
    const group = grouped.get(docNumber);
    group.items.push(item);
    group.calcs.push(calc);
  }

  const groupedDocs = [...grouped.values()].map((g) => {
    const totals = calcDocumentTotals(g.calcs);
    return {
      [docNumKey]: g[docNumKey],
      [isPurchase ? 'supplier' : 'customer']: g[isPurchase ? 'supplier' : 'customer'],
      [dateKey]: g[dateKey],
      items: g.items.map(({ _calc, ...rest }) => rest),
      subtotal: totals.subtotal,
      totalDiscount: totals.totalDiscount,
      totalTax: totals.totalTax,
      grandTotal: totals.grandTotal,
      paidAmount: 0,
      dueAmount: totals.grandTotal,
      paymentStatus: 'unpaid',
      status: 'draft', // STRICT: imported purchases & sales ALWAYS start as draft (no inventory mutation)
      payments: [],
      notes: g.notes,
    };
  });

  return { validRows, errors, groupedDocs };
}

export async function previewImport(user, module, { csvContent, columnMapping = {} }) {
  assertImportPermission(user, module);
  const { headers, requiredHeaders, optionalHeaders, records } = parseAndCheckHeaders(module, csvContent, columnMapping);
  const { validRows, errors, groupedDocs } = await validateRows(module, records);

  return {
    module,
    headers,
    requiredHeaders,
    optionalHeaders,
    totalRows: records.length,
    validCount: validRows.length,
    failedCount: errors.length,
    documentsToCreate: groupedDocs.length,
    previewRows: validRows.slice(0, 50),
    errors,
  };
}

export async function commitImport(user, module, { filename = 'import.csv', csvContent, columnMapping = {} }, req = null) {
  assertImportPermission(user, module);
  const { records } = parseAndCheckHeaders(module, csvContent, columnMapping);
  const { validRows, errors, groupedDocs } = await validateRows(module, records);

  // Strict safety rule for transactional documents: never create partial POs/invoices if errors exist
  if ((module === 'purchases' || module === 'sales') && errors.length > 0) {
    await ImportHistory.create({
      module,
      filename,
      uploadedBy: user.id,
      totalRows: records.length,
      successCount: 0,
      failedCount: errors.length,
      status: 'failed',
      errors: errors.slice(0, 100),
    });
    throw ApiError.badRequest(
      `Import aborted: ${errors.length} row error(s) detected. Fix all errors before importing ${module}.`,
      errors.slice(0, 50)
    );
  }

  let createdCount = 0;

  if (groupedDocs.length > 0) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (module === 'categories') {
          await Category.insertMany(
            groupedDocs.map((d) => ({ name: d.name, slug: d.slug, description: d.description, isActive: d.isActive })),
            { session }
          );
          createdCount = groupedDocs.length;
        } else if (module === 'suppliers') {
          await Supplier.insertMany(
            groupedDocs.map((d) => ({
              name: d.name,
              companyName: d.companyName,
              phone: d.phone,
              email: d.email,
              address: d.address,
              gstin: d.gstin,
              openingPayableBalance: d.openingPayableBalance,
              outstandingPayableBalance: d.openingPayableBalance,
              notes: d.notes,
              isActive: d.isActive,
              hasTransactionHistory: false,
            })),
            { session }
          );
          createdCount = groupedDocs.length;
        } else if (module === 'customers') {
          await Customer.insertMany(
            groupedDocs.map((d) => ({
              name: d.name,
              companyName: d.companyName,
              phone: d.phone,
              email: d.email,
              address: d.address,
              gstin: d.gstin,
              openingReceivableBalance: d.openingReceivableBalance,
              outstandingReceivableBalance: d.openingReceivableBalance,
              notes: d.notes,
              isActive: d.isActive,
              hasTransactionHistory: false,
            })),
            { session }
          );
          createdCount = groupedDocs.length;
        } else if (module === 'purchases') {
          await Purchase.insertMany(
            groupedDocs.map((d) => ({ ...d, createdBy: user.id })),
            { session }
          );
          createdCount = groupedDocs.length;
        } else if (module === 'sales') {
          await Sale.insertMany(
            groupedDocs.map((d) => ({ ...d, createdBy: user.id })),
            { session }
          );
          createdCount = groupedDocs.length;
        }
      });
    } finally {
      await session.endSession();
    }
  }

  const status = createdCount === 0 ? 'failed' : errors.length > 0 ? 'partial' : 'completed';

  const history = await ImportHistory.create({
    module,
    filename,
    uploadedBy: user.id,
    totalRows: records.length,
    successCount: validRows.length,
    failedCount: errors.length,
    status,
    errors: errors.slice(0, 100),
  });

  await logAuditEvent({
    req,
    action: 'CSV_IMPORT',
    module,
    entityId: history._id?.toString(),
    entityName: filename,
    newValues: { totalRows: records.length, successCount: validRows.length, failedCount: errors.length, documentsCreated: createdCount },
    description: `Imported ${createdCount} ${module} record(s) from ${filename}`,
  });

  return {
    module,
    filename,
    totalRows: records.length,
    successCount: validRows.length,
    failedCount: errors.length,
    documentsCreated: createdCount,
    status,
    errors,
    historyId: history._id?.toString(),
  };
}

export async function listImportHistory({ module, page = 1, limit = 20 } = {}) {
  const filter = {};
  if (module) filter.module = module;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    ImportHistory.find(filter)
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ImportHistory.countDocuments(filter),
  ]);

  return {
    history: items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

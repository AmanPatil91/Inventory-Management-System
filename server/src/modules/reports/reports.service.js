import { fromCents, toCents } from '../../shared/utils/money.js';
import { Product, computeStockStatus } from '../products/product.model.js';
import { Sale } from '../sales/sale.model.js';
import { Purchase } from '../purchases/purchase.model.js';
import { Customer } from '../customers/customer.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { StockMovement } from '../inventory/stockMovement.model.js';

function roundMoney(val) {
  return fromCents(toCents(val || 0));
}

function buildDateFilter(startDate, endDate) {
  if (!startDate && !endDate) return null;
  const f = {};
  if (startDate) {
    const s = new Date(startDate);
    s.setHours(0, 0, 0, 0);
    f.$gte = s;
  }
  if (endDate) {
    const e = new Date(endDate);
    e.setHours(23, 59, 59, 999);
    f.$lte = e;
  }
  return f;
}

export function csvEscape(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(columns, rows) {
  const header = columns.map((c) => csvEscape(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => csvEscape(row[c.key])).join(','));
  return [header, ...body].join('\n');
}

export async function generateReport(type, query = {}) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 50);
  const skip = (page - 1) * limit;
  const dateFilter = buildDateFilter(query.startDate, query.endDate);

  if (type === 'sales') {
    const filter = { status: 'completed' };
    if (dateFilter) filter.invoiceDate = dateFilter;
    if (query.customer) filter.customer = query.customer;
    if (query.paymentStatus && query.paymentStatus !== 'all') filter.paymentStatus = query.paymentStatus;
    if (query.product) filter['items.product'] = query.product;
    if (query.search) {
      filter.invoiceNumber = { $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }

    const [docs, total] = await Promise.all([
      Sale.find(filter).populate('customer', 'name').sort({ invoiceDate: -1 }).skip(skip).limit(limit),
      Sale.countDocuments(filter),
    ]);

    let revenueCents = 0;
    let collectedCents = 0;
    let dueCents = 0;
    const rows = docs.map((s) => {
      revenueCents += toCents(s.grandTotal);
      collectedCents += toCents(s.paidAmount);
      dueCents += toCents(s.dueAmount);
      return {
        invoiceNumber: s.invoiceNumber,
        date: s.invoiceDate?.toISOString?.().slice(0, 10) || '',
        customer: s.customer?.name || '—',
        grandTotal: roundMoney(s.grandTotal),
        paidAmount: roundMoney(s.paidAmount),
        dueAmount: roundMoney(s.dueAmount),
        paymentStatus: s.paymentStatus,
      };
    });

    return {
      title: 'Sales Report',
      columns: [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'date', label: 'Date' },
        { key: 'customer', label: 'Customer' },
        { key: 'grandTotal', label: 'Revenue' },
        { key: 'paidAmount', label: 'Cash Collected' },
        { key: 'dueAmount', label: 'Due' },
        { key: 'paymentStatus', label: 'Payment Status' },
      ],
      rows,
      summary: {
        revenue: fromCents(revenueCents),
        cashCollected: fromCents(collectedCents),
        pendingDue: fromCents(dueCents),
      },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  if (type === 'purchases') {
    const filter = { status: 'received' };
    if (dateFilter) filter.purchaseDate = dateFilter;
    if (query.supplier) filter.supplier = query.supplier;
    if (query.paymentStatus && query.paymentStatus !== 'all') filter.paymentStatus = query.paymentStatus;
    if (query.product) filter['items.product'] = query.product;

    const [docs, total] = await Promise.all([
      Purchase.find(filter).populate('supplier', 'name').sort({ purchaseDate: -1 }).skip(skip).limit(limit),
      Purchase.countDocuments(filter),
    ]);

    let totalCents = 0;
    let paidCents = 0;
    let dueCents = 0;
    const rows = docs.map((p) => {
      totalCents += toCents(p.grandTotal);
      paidCents += toCents(p.paidAmount);
      dueCents += toCents(p.dueAmount);
      return {
        purchaseNumber: p.purchaseNumber,
        date: p.purchaseDate?.toISOString?.().slice(0, 10) || '',
        supplier: p.supplier?.name || '—',
        grandTotal: roundMoney(p.grandTotal),
        paidAmount: roundMoney(p.paidAmount),
        dueAmount: roundMoney(p.dueAmount),
        paymentStatus: p.paymentStatus,
      };
    });

    return {
      title: 'Purchase Report',
      columns: [
        { key: 'purchaseNumber', label: 'PO #' },
        { key: 'date', label: 'Date' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'grandTotal', label: 'Total' },
        { key: 'paidAmount', label: 'Paid' },
        { key: 'dueAmount', label: 'Due' },
        { key: 'paymentStatus', label: 'Payment Status' },
      ],
      rows,
      summary: {
        totalPurchases: fromCents(totalCents),
        cashPaid: fromCents(paidCents),
        pendingDue: fromCents(dueCents),
      },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  if (type === 'inventory' || type === 'low-stock') {
    const filter = { isActive: true };
    if (query.category) filter.category = query.category;
    if (query.product) filter._id = query.product;
    if (type === 'low-stock') {
      filter.$expr = { $lte: ['$currentStock', '$minimumStockLevel'] };
    }

    const [docs, total] = await Promise.all([
      Product.find(filter).populate('category', 'name').sort({ name: 1 }).skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);

    let valuationCents = 0;
    const rows = docs.map((p) => {
      const valueCents = Math.round(toCents(p.purchasePrice) * Number(p.currentStock || 0));
      valuationCents += valueCents;
      return {
        name: p.name,
        sku: p.sku,
        category: p.category?.name || '—',
        currentStock: p.currentStock || 0,
        minimumStockLevel: p.minimumStockLevel || 0,
        unitCost: roundMoney(p.purchasePrice),
        valuation: fromCents(valueCents),
        stockStatus: computeStockStatus(p.currentStock || 0, p.minimumStockLevel || 0),
      };
    });

    return {
      title: type === 'low-stock' ? 'Low-Stock Report' : 'Inventory Valuation Report',
      columns: [
        { key: 'name', label: 'Product' },
        { key: 'sku', label: 'SKU' },
        { key: 'category', label: 'Category' },
        { key: 'currentStock', label: 'Qty' },
        { key: 'minimumStockLevel', label: 'Min Level' },
        { key: 'unitCost', label: 'Unit Cost' },
        { key: 'valuation', label: 'Cost Valuation' },
        { key: 'stockStatus', label: 'Status' },
      ],
      rows,
      summary: { totalValuation: fromCents(valuationCents), productCount: total },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  if (type === 'movements') {
    const filter = {};
    if (query.product) filter.product = query.product;
    if (dateFilter) filter.timestamp = dateFilter;

    const [docs, total] = await Promise.all([
      StockMovement.find(filter)
        .populate('product', 'name sku')
        .populate('performedBy', 'name')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit),
      StockMovement.countDocuments(filter),
    ]);

    const rows = docs.map((m) => ({
      date: m.timestamp?.toISOString?.().slice(0, 10) || '',
      product: m.product?.name || '—',
      movementType: m.movementType,
      change: `${m.direction === 'in' ? '+' : '-'}${m.quantity}`,
      previousStock: m.previousStock,
      newStock: m.newStock,
      user: m.performedBy?.name || '—',
      reason: m.reason,
    }));

    return {
      title: 'Stock Movement Report',
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'product', label: 'Product' },
        { key: 'movementType', label: 'Type' },
        { key: 'change', label: 'Change' },
        { key: 'previousStock', label: 'Prev' },
        { key: 'newStock', label: 'New' },
        { key: 'user', label: 'User' },
        { key: 'reason', label: 'Reason' },
      ],
      rows,
      summary: { totalMovements: total },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  if (type === 'customer-outstanding') {
    const filter = { outstandingReceivableBalance: { $gt: 0 } };
    if (query.customer) filter._id = query.customer;

    const [docs, total] = await Promise.all([
      Customer.find(filter).sort({ outstandingReceivableBalance: -1 }).skip(skip).limit(limit),
      Customer.countDocuments(filter),
    ]);

    let totalCents = 0;
    const rows = docs.map((c) => {
      totalCents += toCents(c.outstandingReceivableBalance);
      return {
        name: c.name,
        companyName: c.companyName || '—',
        phone: c.phone || '—',
        email: c.email || '—',
        outstanding: roundMoney(c.outstandingReceivableBalance),
      };
    });

    return {
      title: 'Customer Outstanding Report',
      columns: [
        { key: 'name', label: 'Customer' },
        { key: 'companyName', label: 'Company' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'outstanding', label: 'Outstanding Receivable' },
      ],
      rows,
      summary: { totalReceivable: fromCents(totalCents) },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  if (type === 'supplier-outstanding') {
    const filter = { outstandingPayableBalance: { $gt: 0 } };
    if (query.supplier) filter._id = query.supplier;

    const [docs, total] = await Promise.all([
      Supplier.find(filter).sort({ outstandingPayableBalance: -1 }).skip(skip).limit(limit),
      Supplier.countDocuments(filter),
    ]);

    let totalCents = 0;
    const rows = docs.map((s) => {
      totalCents += toCents(s.outstandingPayableBalance);
      return {
        name: s.name,
        companyName: s.companyName || '—',
        phone: s.phone || '—',
        email: s.email || '—',
        outstanding: roundMoney(s.outstandingPayableBalance),
      };
    });

    return {
      title: 'Supplier Outstanding Report',
      columns: [
        { key: 'name', label: 'Supplier' },
        { key: 'companyName', label: 'Company' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'outstanding', label: 'Outstanding Payable' },
      ],
      rows,
      summary: { totalPayable: fromCents(totalCents) },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  // profit-summary: strictly distinguishes Revenue, COGS, Gross Profit, and Cash Collected
  const salesFilter = { status: 'completed' };
  if (dateFilter) salesFilter.invoiceDate = dateFilter;

  const sales = await Sale.find(salesFilter);
  const products = await Product.find({}).select('purchasePrice');
  const costMap = new Map(products.map((p) => [String(p._id), toCents(p.purchasePrice)]));

  let revenueCents = 0;
  let cashCollectedCents = 0;
  let cogsCents = 0;

  for (const sale of sales) {
    revenueCents += toCents(sale.grandTotal);
    cashCollectedCents += toCents(sale.paidAmount);
    for (const item of sale.items || []) {
      const unitCostCents = costMap.get(String(item.product)) ?? 0;
      cogsCents += Math.round(unitCostCents * Number(item.quantity || 0));
    }
  }

  const grossProfitCents = revenueCents - cogsCents;
  const rows = [
    { metric: 'Revenue (Completed Sales)', amount: fromCents(revenueCents) },
    { metric: 'Cost of Goods Sold (COGS)', amount: fromCents(cogsCents) },
    { metric: 'Gross Profit', amount: fromCents(grossProfitCents) },
    { metric: 'Cash Collected (Paid)', amount: fromCents(cashCollectedCents) },
    { metric: 'Pending Receivables (Unpaid)', amount: fromCents(revenueCents - cashCollectedCents) },
  ];

  return {
    title: 'Profit Summary',
    columns: [
      { key: 'metric', label: 'Metric' },
      { key: 'amount', label: 'Amount' },
    ],
    rows,
    summary: {
      revenue: fromCents(revenueCents),
      cogs: fromCents(cogsCents),
      grossProfit: fromCents(grossProfitCents),
      cashCollected: fromCents(cashCollectedCents),
      unpaidInvoicesAmount: fromCents(revenueCents - cashCollectedCents),
    },
    meta: { page: 1, limit: rows.length, total: rows.length, totalPages: 1 },
  };
}

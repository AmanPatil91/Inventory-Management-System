import { PERMISSIONS, ROLES, getPermissionsForRole } from '../../shared/constants/index.js';
import { ApiError } from '../../shared/utils/ApiError.js';
import { fromCents, toCents } from '../../shared/utils/money.js';
import { Product, computeStockStatus } from '../products/product.model.js';
import { Sale } from '../sales/sale.model.js';
import { Purchase } from '../purchases/purchase.model.js';
import { AuditLog } from '../audit-logs/auditLog.model.js';
import { generateReport } from '../reports/reports.service.js';

function assertPermission(user, perm) {
  const perms = user?.permissions || getPermissionsForRole(user?.role);
  if (!perms.includes(perm)) {
    throw ApiError.forbidden('You do not have permission to export this data');
  }
}

function roundMoney(v) {
  return fromCents(toCents(v || 0));
}

export async function collectExportDataset(user, resource, query = {}) {
  const limit = Number(query.limit || 1000);
  const filters = {
    startDate: query.startDate,
    endDate: query.endDate,
    paymentStatus: query.paymentStatus,
    search: query.search,
  };

  if (resource === 'audit-logs') {
    if (user?.role !== ROLES.ADMIN) {
      throw ApiError.forbidden('Only Administrators can export audit logs');
    }
    const docs = await AuditLog.find({}).sort({ timestamp: -1 }).limit(limit);
    return {
      title: 'Audit Logs Export',
      filename: 'audit-logs',
      filters,
      columns: [
        { key: 'timestamp', label: 'Timestamp' },
        { key: 'userName', label: 'User' },
        { key: 'module', label: 'Module' },
        { key: 'action', label: 'Action' },
        { key: 'entityName', label: 'Entity' },
        { key: 'ipAddress', label: 'IP Address' },
        { key: 'description', label: 'Description' },
      ],
      rows: docs.map((d) => ({
        timestamp: d.timestamp?.toISOString?.() || '',
        userName: d.userName || 'System',
        module: d.module,
        action: d.action,
        entityName: d.entityName || '',
        ipAddress: d.ipAddress || '',
        description: d.description,
      })),
      summary: { totalRecords: docs.length },
    };
  }

  if (resource === 'products' || resource === 'category-products' || resource === 'stock-summary') {
    assertPermission(user, PERMISSIONS.PRODUCTS_VIEW);
    const filter = {};
    if (query.category) filter.category = query.category;
    const docs = await Product.find(filter).populate('category', 'name').sort({ name: 1 }).limit(limit);
    return {
      title: resource === 'category-products' ? 'Category-wise Products' : resource === 'stock-summary' ? 'Stock Summary' : 'Product Listing',
      filename: resource,
      filters,
      columns: [
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Product' },
        { key: 'category', label: 'Category' },
        { key: 'currentStock', label: 'Stock', type: 'number' },
        { key: 'minimumStockLevel', label: 'Min Level', type: 'number' },
        { key: 'purchasePrice', label: 'Cost', type: 'currency' },
        { key: 'sellingPrice', label: 'Price', type: 'currency' },
        { key: 'stockStatus', label: 'Status' },
      ],
      rows: docs.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category?.name || '—',
        currentStock: p.currentStock || 0,
        minimumStockLevel: p.minimumStockLevel || 0,
        purchasePrice: roundMoney(p.purchasePrice),
        sellingPrice: roundMoney(p.sellingPrice),
        stockStatus: computeStockStatus(p.currentStock || 0, p.minimumStockLevel || 0),
      })),
      summary: { totalProducts: docs.length },
    };
  }

  if (resource === 'out-of-stock') {
    assertPermission(user, PERMISSIONS.INVENTORY_VIEW);
    const docs = await Product.find({ isActive: true, currentStock: { $lte: 0 } })
      .populate('category', 'name')
      .sort({ name: 1 })
      .limit(limit);
    return {
      title: 'Out-of-Stock Products',
      filename: 'out-of-stock',
      filters,
      columns: [
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Product' },
        { key: 'category', label: 'Category' },
        { key: 'minimumStockLevel', label: 'Min Level', type: 'number' },
      ],
      rows: docs.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category?.name || '—',
        minimumStockLevel: p.minimumStockLevel || 0,
      })),
      summary: { outOfStockCount: docs.length },
    };
  }

  if (resource === 'customer-sales') {
    assertPermission(user, PERMISSIONS.REPORTS_VIEW);
    const sales = await Sale.find({ status: 'completed' }).populate('customer', 'name').limit(limit);
    const byCust = new Map();
    for (const s of sales) {
      const key = s.customer?.name || 'Unknown';
      const cur = byCust.get(key) || { customer: key, orders: 0, revenueCents: 0, paidCents: 0 };
      cur.orders += 1;
      cur.revenueCents += toCents(s.grandTotal);
      cur.paidCents += toCents(s.paidAmount);
      byCust.set(key, cur);
    }
    const rows = [...byCust.values()].map((r) => ({
      customer: r.customer,
      orders: r.orders,
      revenue: fromCents(r.revenueCents),
      cashCollected: fromCents(r.paidCents),
      due: fromCents(r.revenueCents - r.paidCents),
    }));
    return {
      title: 'Customer-wise Sales Report',
      filename: 'customer-sales',
      filters,
      columns: [
        { key: 'customer', label: 'Customer' },
        { key: 'orders', label: 'Orders', type: 'number' },
        { key: 'revenue', label: 'Revenue', type: 'currency' },
        { key: 'cashCollected', label: 'Collected', type: 'currency' },
        { key: 'due', label: 'Due', type: 'currency' },
      ],
      rows,
      summary: { totalCustomers: rows.length },
    };
  }

  if (resource === 'supplier-purchases') {
    assertPermission(user, PERMISSIONS.REPORTS_VIEW);
    const purchases = await Purchase.find({ status: 'received' }).populate('supplier', 'name').limit(limit);
    const bySup = new Map();
    for (const p of purchases) {
      const key = p.supplier?.name || 'Unknown';
      const cur = bySup.get(key) || { supplier: key, orders: 0, totalCents: 0, paidCents: 0 };
      cur.orders += 1;
      cur.totalCents += toCents(p.grandTotal);
      cur.paidCents += toCents(p.paidAmount);
      bySup.set(key, cur);
    }
    const rows = [...bySup.values()].map((r) => ({
      supplier: r.supplier,
      orders: r.orders,
      total: fromCents(r.totalCents),
      paid: fromCents(r.paidCents),
      due: fromCents(r.totalCents - r.paidCents),
    }));
    return {
      title: 'Supplier-wise Purchases Report',
      filename: 'supplier-purchases',
      filters,
      columns: [
        { key: 'supplier', label: 'Supplier' },
        { key: 'orders', label: 'POs', type: 'number' },
        { key: 'total', label: 'Total Purchased', type: 'currency' },
        { key: 'paid', label: 'Paid', type: 'currency' },
        { key: 'due', label: 'Due', type: 'currency' },
      ],
      rows,
      summary: { totalSuppliers: rows.length },
    };
  }

  // Delegate standard report types directly to existing reports.service.js
  assertPermission(user, PERMISSIONS.REPORTS_VIEW);
  const report = await generateReport(resource, { ...query, page: 1, limit });
  const typedColumns = report.columns.map((c) => ({
    ...c,
    type: ['grandTotal', 'paidAmount', 'dueAmount', 'unitCost', 'valuation', 'outstanding', 'amount'].includes(c.key)
      ? 'currency'
      : ['currentStock', 'minimumStockLevel', 'previousStock', 'newStock'].includes(c.key)
        ? 'number'
        : 'text',
  }));
  return {
    title: report.title,
    filename: resource,
    filters,
    columns: typedColumns,
    rows: report.rows,
    summary: report.summary,
  };
}

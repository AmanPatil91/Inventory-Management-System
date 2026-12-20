import { PERMISSIONS, ROLES, getPermissionsForRole } from '../../shared/constants/index.js';
import { Product } from '../products/product.model.js';
import { Category } from '../categories/category.model.js';
import { Customer } from '../customers/customer.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { Purchase } from '../purchases/purchase.model.js';
import { Sale } from '../sales/sale.model.js';
import { AuditLog } from '../audit-logs/auditLog.model.js';

export function escapeRegex(input) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function userHasPermission(user, perm) {
  const perms = user?.permissions || getPermissionsForRole(user?.role);
  return perms.includes(perm);
}

export async function runGlobalSearch(user, { q = '', type = 'all', page = 1, limit = 10 } = {}) {
  const trimmed = String(q || '').trim();
  if (!trimmed) {
    return {
      query: '',
      type,
      groups: [],
      totalResults: 0,
      meta: { page, limit },
    };
  }

  const regex = new RegExp(escapeRegex(trimmed), 'i');
  const skip = (page - 1) * limit;
  const shouldSearch = (target) => type === 'all' || type === target;

  const tasks = [];

  if (shouldSearch('products') && userHasPermission(user, PERMISSIONS.PRODUCTS_VIEW)) {
    tasks.push(
      Product.find({
        $or: [{ name: regex }, { sku: regex }, { barcode: regex }],
      })
        .select('name sku barcode sellingPrice currentStock unit')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'products',
          label: 'Products',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: d.name,
            subtitle: `SKU: ${d.sku}${d.barcode ? ` · Barcode: ${d.barcode}` : ''} · Stock: ${d.currentStock ?? 0} ${d.unit || 'pcs'}`,
            path: `/products/${d._id.toString()}`,
          })),
        }))
    );
  }

  if (shouldSearch('categories') && userHasPermission(user, PERMISSIONS.CATEGORIES_VIEW)) {
    tasks.push(
      Category.find({ $or: [{ name: regex }, { description: regex }] })
        .select('name description')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'categories',
          label: 'Categories',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: d.name,
            subtitle: d.description || 'Category',
            path: '/categories',
          })),
        }))
    );
  }

  if (shouldSearch('customers') && userHasPermission(user, PERMISSIONS.CUSTOMERS_VIEW)) {
    tasks.push(
      Customer.find({
        $or: [{ name: regex }, { companyName: regex }, { phone: regex }, { email: regex }, { gstin: regex }],
      })
        .select('name companyName phone email')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'customers',
          label: 'Customers',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: d.name,
            subtitle: d.companyName || d.phone || d.email || 'Customer',
            path: `/customers/${d._id.toString()}`,
          })),
        }))
    );
  }

  if (shouldSearch('suppliers') && userHasPermission(user, PERMISSIONS.SUPPLIERS_VIEW)) {
    tasks.push(
      Supplier.find({
        $or: [{ name: regex }, { companyName: regex }, { phone: regex }, { email: regex }, { gstin: regex }],
      })
        .select('name companyName phone email')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'suppliers',
          label: 'Suppliers',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: d.name,
            subtitle: d.companyName || d.phone || d.email || 'Supplier',
            path: `/suppliers/${d._id.toString()}`,
          })),
        }))
    );
  }

  if (shouldSearch('purchases') && userHasPermission(user, PERMISSIONS.PURCHASES_VIEW)) {
    tasks.push(
      Purchase.find({ purchaseNumber: regex })
        .select('purchaseNumber status grandTotal')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'purchases',
          label: 'Purchases',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: d.purchaseNumber,
            subtitle: `Status: ${d.status} · Total: $${Number(d.grandTotal || 0).toFixed(2)}`,
            path: `/purchases/${d._id.toString()}`,
          })),
        }))
    );
  }

  if (shouldSearch('sales') && userHasPermission(user, PERMISSIONS.SALES_VIEW)) {
    tasks.push(
      Sale.find({ invoiceNumber: regex })
        .select('invoiceNumber status grandTotal')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'sales',
          label: 'Sales & Invoices',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: d.invoiceNumber,
            subtitle: `Status: ${d.status} · Total: $${Number(d.grandTotal || 0).toFixed(2)}`,
            path: `/sales/${d._id.toString()}`,
          })),
        }))
    );
  }

  if (shouldSearch('inventory') && userHasPermission(user, PERMISSIONS.INVENTORY_VIEW)) {
    tasks.push(
      Product.find({
        $or: [{ name: regex }, { sku: regex }, { barcode: regex }],
      })
        .select('name sku currentStock minimumStockLevel unit')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'inventory',
          label: 'Inventory',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: `${d.name} (${d.sku})`,
            subtitle: `Stock: ${d.currentStock ?? 0} ${d.unit || 'pcs'} (Min: ${d.minimumStockLevel ?? 0})`,
            path: `/inventory/products/${d._id.toString()}`,
          })),
        }))
    );
  }

  // Audit logs strictly restricted to Admin role
  if (shouldSearch('audit-logs') && user?.role === ROLES.ADMIN) {
    tasks.push(
      AuditLog.find({
        $or: [
          { description: regex },
          { entityName: regex },
          { userName: regex },
          { action: regex },
          { module: regex },
        ],
      })
        .select('action module entityName userName description')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .then((docs) => ({
          module: 'audit-logs',
          label: 'Audit Logs',
          items: docs.map((d) => ({
            id: d._id.toString(),
            title: `${d.action} · ${d.module}`,
            subtitle: d.description || `${d.userName || 'System'}`,
            path: '/audit-logs',
          })),
        }))
    );
  }

  const results = await Promise.all(tasks);
  const groups = results.filter((group) => group.items.length > 0);
  const totalResults = groups.reduce((sum, g) => sum + g.items.length, 0);

  return {
    query: trimmed,
    type,
    groups,
    totalResults,
    meta: { page, limit },
  };
}

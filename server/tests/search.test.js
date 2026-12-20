import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Category } from '../src/modules/categories/category.model.js';
import { Customer } from '../src/modules/customers/customer.model.js';
import { Supplier } from '../src/modules/suppliers/supplier.model.js';
import { Purchase } from '../src/modules/purchases/purchase.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { escapeRegex } from '../src/modules/search/search.service.js';
import { ROLES } from '../src/shared/constants/index.js';

const adminId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();
const adminToken = jwt.sign({ sub: adminId.toString(), role: ROLES.ADMIN }, env.JWT_SECRET, { expiresIn: '1h' });
const staffToken = jwt.sign({ sub: staffId.toString(), role: ROLES.STAFF }, env.JWT_SECRET, { expiresIn: '1h' });

function makeQuery(result) {
  const q = {
    select() { return q; },
    sort() { return q; },
    skip() { return q; },
    limit() { return q; },
    then(res, rej) { return Promise.resolve(result).then(res, rej); },
  };
  return q;
}

describe('Global Search API', () => {
  beforeEach(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(
        String(id) === adminId.toString()
          ? { _id: adminId, name: 'Admin', email: 'a@example.com', role: ROLES.ADMIN, isActive: true }
          : { _id: staffId, name: 'Staff', email: 's@example.com', role: ROLES.STAFF, isActive: true }
      )
    );

    jest.spyOn(Product, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), name: 'Barcode Scanner', sku: 'BS-1', currentStock: 5, unit: 'pcs' }])
    );
    jest.spyOn(Category, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), name: 'Electronics', description: 'Devices' }])
    );
    jest.spyOn(Customer, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), name: 'Jane Buyer', companyName: 'Buyer Co' }])
    );
    jest.spyOn(Supplier, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), name: 'Acme Supply', companyName: 'Acme Corp' }])
    );
    jest.spyOn(Purchase, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), purchaseNumber: 'PO-2026-001', status: 'received', grandTotal: 500 }])
    );
    jest.spyOn(Sale, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), invoiceNumber: 'INV-2026-001', status: 'completed', grandTotal: 250 }])
    );
    jest.spyOn(AuditLog, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), action: 'CREATE', module: 'products', description: 'Created Scanner' }])
    );
  });

  test('escapeRegex neutralizes regex metacharacters', () => {
    expect(escapeRegex('a(b)[c]*+?^$\\')).toBe('a\\(b\\)\\[c\\]\\*\\+\\?\\^\\$\\\\');
  });

  test('Requires authentication', async () => {
    const res = await request(app).get('/api/search?q=scanner');
    expect(res.status).toBe(401);
  });

  test('Empty query returns empty groups cleanly', async () => {
    const res = await request(app)
      .get('/api/search?q=')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.groups).toEqual([]);
    expect(res.body.data.totalResults).toBe(0);
  });

  test('Admin searches across all 8 modules including audit logs', async () => {
    const res = await request(app)
      .get('/api/search?q=scan&type=all&page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const modules = res.body.data.groups.map((g) => g.module);
    expect(modules).toContain('products');
    expect(modules).toContain('categories');
    expect(modules).toContain('customers');
    expect(modules).toContain('suppliers');
    expect(modules).toContain('purchases');
    expect(modules).toContain('sales');
    expect(modules).toContain('inventory');
    expect(modules).toContain('audit-logs');
  });

  test('RBAC prevents staff from seeing suppliers, purchases, or audit logs in global search', async () => {
    const res = await request(app)
      .get('/api/search?q=scan&type=all')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    const modules = res.body.data.groups.map((g) => g.module);
    expect(modules).toContain('products');
    expect(modules).not.toContain('suppliers');
    expect(modules).not.toContain('purchases');
    expect(modules).not.toContain('audit-logs');
  });

  test('Supports module-specific search and special characters', async () => {
    const res = await request(app)
      .get('/api/search?q=' + encodeURIComponent('BS-1 (pro)+') + '&type=products')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.groups).toHaveLength(1);
    expect(res.body.data.groups[0].module).toBe('products');
  });
});

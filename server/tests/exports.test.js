import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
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
    populate() { return q; },
    then(res, rej) { return Promise.resolve(result).then(res, rej); },
  };
  return q;
}

describe('Centralized Export System (CSV / XLSX / PDF)', () => {
  const sampleProducts = [
    {
      _id: new mongoose.Types.ObjectId(),
      sku: 'BS-1',
      name: 'Barcode Scanner',
      category: { name: 'Electronics' },
      currentStock: 10,
      minimumStockLevel: 5,
      purchasePrice: 25,
      sellingPrice: 50,
    },
  ];

  beforeEach(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(
        String(id) === adminId.toString()
          ? { _id: adminId, name: 'Admin', email: 'a@example.com', role: ROLES.ADMIN, isActive: true }
          : { _id: staffId, name: 'Staff', email: 's@example.com', role: ROLES.STAFF, isActive: true }
      )
    );
    jest.spyOn(Product, 'find').mockImplementation(() => makeQuery(sampleProducts));
    jest.spyOn(AuditLog, 'find').mockImplementation(() =>
      makeQuery([
        {
          timestamp: new Date('2026-12-20T12:00:00Z'),
          userName: 'Admin',
          module: 'products',
          action: 'CREATE',
          entityName: 'Scanner',
          ipAddress: '127.0.0.1',
          description: 'Created Scanner',
        },
      ])
    );
    jest.spyOn(Sale, 'findById').mockImplementation(() =>
      makeQuery({
        _id: new mongoose.Types.ObjectId(),
        invoiceNumber: 'INV-2026-0001',
        invoiceDate: new Date('2026-12-20'),
        customer: { name: 'Jane Buyer', companyName: 'Buyer LLC', phone: '555-0100', email: 'jane@buyer.com' },
        items: [{ name: 'Barcode Scanner', sku: 'BS-1', unit: 'pcs', quantity: 2, sellingPrice: 50, discount: 0, taxAmount: 10, lineTotal: 110 }],
        totalDiscount: 0,
        subtotal: 100,
        totalTax: 10,
        grandTotal: 110,
        paidAmount: 50,
        dueAmount: 60,
        status: 'completed',
        paymentStatus: 'partial',
        notes: 'Thank you for your business',
      })
    );
  });

  test('Exports products as CSV, XLSX, and PDF with proper headers and binary signatures', async () => {
    const csvRes = await request(app)
      .get('/api/exports/products?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('SKU,Product,Category');
    expect(csvRes.text).toContain('Barcode Scanner');

    const xlsxRes = await request(app)
      .get('/api/exports/products?format=xlsx')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toMatch(/spreadsheetml\.sheet/);
    expect(xlsxRes.body.slice(0, 2).toString()).toBe('PK'); // valid ZIP/XLSX

    const pdfRes = await request(app)
      .get('/api/exports/products?format=pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toMatch(/application\/pdf/);
    expect(pdfRes.body.slice(0, 5).toString()).toBe('%PDF-');
  });

  test('Exports individual invoice PDF using dedicated invoice template', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .get(`/api/exports/invoice/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toContain('INV-2026-0001.pdf');
    expect(res.body.slice(0, 5).toString()).toBe('%PDF-');
  });

  test('RBAC restricts audit-logs and financial exports properly', async () => {
    const staffAudit = await request(app)
      .get('/api/exports/audit-logs?format=csv')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffAudit.status).toBe(403);

    const adminAudit = await request(app)
      .get('/api/exports/audit-logs?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAudit.status).toBe(200);
    expect(adminAudit.text).toContain('Created Scanner');

    const staffReport = await request(app)
      .get('/api/exports/profit-summary?format=pdf')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffReport.status).toBe(403);
  });

  test('Handles empty datasets cleanly across CSV and PDF', async () => {
    jest.spyOn(Product, 'find').mockImplementation(() => makeQuery([]));

    const csvRes = await request(app)
      .get('/api/exports/products?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);

    const pdfRes = await request(app)
      .get('/api/exports/products?format=pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.body.slice(0, 5).toString()).toBe('%PDF-');
  });

  test('Handles large datasets (250 rows) cleanly in XLSX and PDF', async () => {
    const many = Array.from({ length: 250 }, (_, i) => ({
      _id: new mongoose.Types.ObjectId(),
      sku: `SKU-${i}`,
      name: `Product ${i}`,
      category: { name: 'Bulk' },
      currentStock: i,
      minimumStockLevel: 5,
      purchasePrice: 10.5,
      sellingPrice: 19.99,
    }));
    jest.spyOn(Product, 'find').mockImplementation(() => makeQuery(many));

    const xlsxRes = await request(app)
      .get('/api/exports/products?format=xlsx')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.body.slice(0, 2).toString()).toBe('PK');

    const pdfRes = await request(app)
      .get('/api/exports/products?format=pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.body.slice(0, 5).toString()).toBe('%PDF-');
  });
});

import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Category } from '../src/modules/categories/category.model.js';
import { Supplier } from '../src/modules/suppliers/supplier.model.js';
import { Customer } from '../src/modules/customers/customer.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Purchase } from '../src/modules/purchases/purchase.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { Inventory } from '../src/modules/inventory/inventory.model.js';
import { ImportHistory } from '../src/modules/imports/importHistory.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { ROLES } from '../src/shared/constants/index.js';

const adminId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();
const supplierId = new mongoose.Types.ObjectId();
const customerId = new mongoose.Types.ObjectId();
const productId = new mongoose.Types.ObjectId();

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

describe('CSV Import System', () => {
  let insertedCategories;
  let insertedSuppliers;
  let insertedCustomers;
  let insertedPurchases;
  let insertedSales;
  let historyRecords;
  let inventorySpy;

  beforeEach(() => {
    insertedCategories = [];
    insertedSuppliers = [];
    insertedCustomers = [];
    insertedPurchases = [];
    insertedSales = [];
    historyRecords = [];

    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(
        String(id) === adminId.toString()
          ? { _id: adminId, name: 'Admin User', email: 'admin@example.com', role: ROLES.ADMIN, isActive: true }
          : { _id: staffId, name: 'Staff User', email: 'staff@example.com', role: ROLES.STAFF, isActive: true }
      )
    );

    jest.spyOn(mongoose, 'startSession').mockImplementation(async () => ({
      withTransaction: async (fn) => fn(),
      endSession: jest.fn().mockResolvedValue(undefined),
    }));

    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);

    jest.spyOn(ImportHistory, 'create').mockImplementation(async (doc) => {
      const saved = { _id: new mongoose.Types.ObjectId(), ...doc };
      historyRecords.push(saved);
      return saved;
    });
    jest.spyOn(ImportHistory, 'find').mockImplementation(() => makeQuery(historyRecords));
    jest.spyOn(ImportHistory, 'countDocuments').mockResolvedValue(0);

    jest.spyOn(Category, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), name: 'Existing Cat', slug: 'existing-cat' }])
    );
    jest.spyOn(Category, 'insertMany').mockImplementation(async (docs) => {
      insertedCategories.push(...docs);
      return docs;
    });

    jest.spyOn(Supplier, 'find').mockImplementation(() =>
      makeQuery([{ _id: supplierId, name: 'Acme Supply', email: 'sales@acme.example' }])
    );
    jest.spyOn(Supplier, 'insertMany').mockImplementation(async (docs) => {
      insertedSuppliers.push(...docs);
      return docs;
    });

    jest.spyOn(Customer, 'find').mockImplementation(() =>
      makeQuery([{ _id: customerId, name: 'Jane Buyer', email: 'jane@buyer.example' }])
    );
    jest.spyOn(Customer, 'insertMany').mockImplementation(async (docs) => {
      insertedCustomers.push(...docs);
      return docs;
    });

    jest.spyOn(Product, 'find').mockImplementation(() =>
      makeQuery([{ _id: productId, name: 'Barcode Scanner', sku: 'BS-100', unit: 'pcs', taxPercentage: 10 }])
    );

    jest.spyOn(Purchase, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), purchaseNumber: 'PO-EXIST-001' }])
    );
    jest.spyOn(Purchase, 'insertMany').mockImplementation(async (docs) => {
      insertedPurchases.push(...docs);
      return docs;
    });

    jest.spyOn(Sale, 'find').mockImplementation(() =>
      makeQuery([{ _id: new mongoose.Types.ObjectId(), invoiceNumber: 'INV-EXIST-001' }])
    );
    jest.spyOn(Sale, 'insertMany').mockImplementation(async (docs) => {
      insertedSales.push(...docs);
      return docs;
    });

    inventorySpy = jest.spyOn(Inventory, 'findOneAndUpdate').mockResolvedValue(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('Downloads sample CSV templates for all 5 modules', async () => {
    for (const mod of ['categories', 'suppliers', 'customers', 'purchases', 'sales']) {
      const res = await request(app)
        .get(`/api/imports/templates/${mod}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.text.split('\n').length).toBeGreaterThanOrEqual(2);
    }
  });

  test('Rejects unauthenticated (401) and unauthorized staff (403) imports', async () => {
    const unauth = await request(app)
      .post('/api/imports/categories/preview')
      .send({ filename: 'cats.csv', csvContent: 'name\nBooks' });
    expect(unauth.status).toBe(401);

    for (const mod of ['categories', 'suppliers', 'customers', 'purchases']) {
      const forbidden = await request(app)
        .post(`/api/imports/${mod}/preview`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ filename: `${mod}.csv`, csvContent: 'name\nTest' });
      expect(forbidden.status).toBe(403);
    }
  });

  test('Validates malformed CSV, empty/header-only CSV, and missing required columns', async () => {
    const badQuote = await request(app)
      .post('/api/imports/categories/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'bad.csv', csvContent: 'name\n"Unclosed quote' });
    expect(badQuote.status).toBe(400);

    const headerOnly = await request(app)
      .post('/api/imports/categories/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'empty.csv', csvContent: 'name,description\n' });
    expect(headerOnly.status).toBe(400);
    expect(headerOnly.body.message).toMatch(/no data rows/i);

    const missingCols = await request(app)
      .post('/api/imports/purchases/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'missing.csv', csvContent: 'purchaseNumber,sku\nPO-1,BS-100' });
    expect(missingCols.status).toBe(400);
    expect(missingCols.body.message).toMatch(/Missing required CSV column/i);
  });

  test('Imports valid categories and flags duplicates in preview/commit', async () => {
    const csv = [
      'name,description,isActive',
      'Electronics,"Devices, cables, and more",true',
      'Existing Cat,Already in DB,true',
      'Electronics,Duplicate in same CSV,true',
    ].join('\n');

    const preview = await request(app)
      .post('/api/imports/categories/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'categories.csv', csvContent: csv });
    expect(preview.status).toBe(200);
    expect(preview.body.data.validCount).toBe(1);
    expect(preview.body.data.failedCount).toBe(2);

    const commit = await request(app)
      .post('/api/imports/categories/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'categories.csv', csvContent: csv });
    expect(commit.status).toBe(201);
    expect(commit.body.data.documentsCreated).toBe(1);
    expect(commit.body.data.status).toBe('partial');
    expect(insertedCategories).toHaveLength(1);
    expect(insertedCategories[0].description).toBe('Devices, cables, and more');
  });

  test('Imports suppliers and customers while rejecting duplicates and invalid fields', async () => {
    const supCsv = [
      'name,companyName,phone,email,openingPayableBalance',
      'New Vendor,Vendor Co,555-1234,vendor@new.example,150.50',
      'Acme Supply,Acme Corp,555-0001,sales@acme.example,0',
      'Bad Vendor,Co,555-0002,not-an-email,-5',
    ].join('\n');

    const supRes = await request(app)
      .post('/api/imports/suppliers/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'suppliers.csv', csvContent: supCsv });
    expect(supRes.status).toBe(201);
    expect(supRes.body.data.documentsCreated).toBe(1);
    expect(supRes.body.data.failedCount).toBe(2);
    expect(insertedSuppliers[0].outstandingPayableBalance).toBe(150.5);

    const custCsv = [
      'name,companyName,phone,email,openingReceivableBalance',
      'Alice Buyer,Alice Co,555-9999,alice@buyer.example,200',
      'Jane Buyer,Jane Co,555-8888,jane@buyer.example,0',
    ].join('\n');

    const custRes = await request(app)
      .post('/api/imports/customers/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'customers.csv', csvContent: custCsv });
    expect(custRes.status).toBe(201);
    expect(custRes.body.data.documentsCreated).toBe(1);
    expect(custRes.body.data.failedCount).toBe(1);
    expect(insertedCustomers[0].outstandingReceivableBalance).toBe(200);
  });

  test('Groups purchase rows sharing purchaseNumber into ONE draft PO without touching inventory', async () => {
    const csv = [
      'purchaseNumber,supplierEmail,supplierName,purchaseDate,sku,quantity,purchaseRate,discount,taxPercentage,notes',
      'PO-IMP-100,sales@acme.example,Acme Supply,2026-12-20,BS-100,4,25,0,10,Batch A',
      'PO-IMP-100,sales@acme.example,Acme Supply,2026-12-20,BS-100,6,25,10,10,Batch A',
    ].join('\n');

    const res = await request(app)
      .post('/api/imports/purchases/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'purchases.csv', csvContent: csv });

    expect(res.status).toBe(201);
    expect(res.body.data.documentsCreated).toBe(1);
    expect(insertedPurchases).toHaveLength(1);
    expect(insertedPurchases[0].status).toBe('draft');
    expect(insertedPurchases[0].items).toHaveLength(2);
    expect(insertedPurchases[0].subtotal).toBe(240);
    expect(insertedPurchases[0].totalDiscount).toBe(10);
    expect(insertedPurchases[0].totalTax).toBe(24);
    expect(insertedPurchases[0].grandTotal).toBe(264);
    expect(inventorySpy).not.toHaveBeenCalled();
  });

  test('Groups sales rows sharing invoiceNumber into ONE draft invoice without touching inventory', async () => {
    const csv = [
      'invoiceNumber,customerEmail,customerName,invoiceDate,sku,quantity,sellingPrice,discount,taxPercentage,notes',
      'INV-IMP-200,jane@buyer.example,Jane Buyer,2026-12-20,BS-100,2,50,0,10,Order 1',
      'INV-IMP-200,jane@buyer.example,Jane Buyer,2026-12-20,BS-100,1,50,5,10,Order 1',
    ].join('\n');

    const res = await request(app)
      .post('/api/imports/sales/commit')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ filename: 'sales.csv', csvContent: csv });

    expect(res.status).toBe(201);
    expect(res.body.data.documentsCreated).toBe(1);
    expect(insertedSales).toHaveLength(1);
    expect(insertedSales[0].status).toBe('draft');
    expect(insertedSales[0].items).toHaveLength(2);
    expect(inventorySpy).not.toHaveBeenCalled();
  });

  test('Aborts transactional purchase/sale import when any row has errors', async () => {
    const badPoCsv = [
      'purchaseNumber,supplierEmail,purchaseDate,sku,quantity,purchaseRate',
      'PO-EXIST-001,sales@acme.example,2026-12-20,BS-100,5,20',
      'PO-BAD-1,unknown@vendor.example,not-a-date,UNKNOWN-SKU,-3,-10',
    ].join('\n');

    const poRes = await request(app)
      .post('/api/imports/purchases/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'bad-po.csv', csvContent: badPoCsv });
    expect(poRes.status).toBe(400);
    expect(poRes.body.message).toMatch(/Import aborted/i);
    expect(insertedPurchases).toHaveLength(0);
    expect(historyRecords[0].status).toBe('failed');

    const badSaleCsv = [
      'invoiceNumber,customerEmail,invoiceDate,sku,quantity,sellingPrice',
      'INV-EXIST-001,nobody@customer.example,2026-12-20,NO-SKU,0,10',
    ].join('\n');

    const saleRes = await request(app)
      .post('/api/imports/sales/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'bad-sale.csv', csvContent: badSaleCsv });
    expect(saleRes.status).toBe(400);
    expect(insertedSales).toHaveLength(0);
  });

  test('Handles large CSV import (250 rows)', async () => {
    const rows = ['name,description,isActive'];
    for (let i = 1; i <= 250; i += 1) {
      rows.push(`Category ${i},Auto generated ${i},true`);
    }

    const res = await request(app)
      .post('/api/imports/categories/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'large.csv', csvContent: rows.join('\n') });
    expect(res.status).toBe(201);
    expect(res.body.data.totalRows).toBe(250);
    expect(res.body.data.documentsCreated).toBe(250);
    expect(insertedCategories).toHaveLength(250);
  });

  test('Rolls back and does not record completed history when transaction fails', async () => {
    jest.spyOn(Category, 'insertMany').mockRejectedValue(new Error('DB write failure'));

    const res = await request(app)
      .post('/api/imports/categories/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'fail.csv', csvContent: 'name\nNew Category' });

    expect(res.status).toBe(500);
    expect(historyRecords).toHaveLength(0);
  });

  test('Imports 50 sales rows using sale_id, sale_date, unit_price_inr aliases and validates duplicates/invalid values', async () => {
    const cusId = new mongoose.Types.ObjectId();
    jest.spyOn(Customer, 'find').mockImplementation(() =>
      makeQuery([
        { _id: customerId, name: 'Jane Buyer', email: 'jane@buyer.example' },
        { _id: cusId, name: 'CUS001', email: 'cus001@example.com' },
      ])
    );

    const rows = [
      'sale_id,sale_date,product_id,sku,product_name,customer_id,quantity,unit_price_inr,total_amount_inr,payment_status,sale_status',
    ];
    for (let i = 1; i <= 50; i += 1) {
      const id = `SAL${String(i).padStart(5, '0')}`;
      const qty = (i % 5) + 1;
      const price = 110;
      const total = qty * price;
      rows.push(`${id},2026-12-05,PRD001,BS-100,Barcode Scanner,CUS001,${qty},${price}.0,${total}.0,PAID,COMPLETED`);
    }

    const res = await request(app)
      .post('/api/imports/sales/commit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'sales.csv', csvContent: rows.join('\n') });

    expect(res.status).toBe(201);
    expect(res.body.data.totalRows).toBe(50);
    expect(res.body.data.documentsCreated).toBe(50);
    expect(insertedSales).toHaveLength(50);
    expect(insertedSales[0].invoiceNumber).toBe('SAL00001');
    expect(insertedSales[0].invoiceDate).toBeInstanceOf(Date);
    expect(insertedSales[0].items[0].product.toString()).toBe(productId.toString());
    expect(insertedSales[0].items[0].quantity).toBe(2);
    expect(insertedSales[0].items[0].sellingPrice).toBe(110);
    expect(insertedSales[0].status).toBe('draft');
    expect(inventorySpy).not.toHaveBeenCalled();

    // Duplicate invoice check + invalid date + invalid total_amount_inr + missing required value
    const badCsv = [
      'sale_id,sale_date,product_id,sku,product_name,customer_id,quantity,unit_price_inr,total_amount_inr,payment_status,sale_status',
      'INV-EXIST-001,2026-12-05,PRD001,BS-100,Barcode Scanner,CUS001,2,110.0,220.0,PAID,COMPLETED',
      'SAL90001,not-a-date,PRD001,BS-100,Barcode Scanner,CUS001,2,110.0,abc,PAID,COMPLETED',
      ',2026-12-05,PRD001,BS-100,Barcode Scanner,CUS001,2,110.0,220.0,PAID,COMPLETED',
    ].join('\n');

    const badRes = await request(app)
      .post('/api/imports/sales/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ filename: 'bad-sales.csv', csvContent: badCsv });
    expect(badRes.status).toBe(200);
    expect(badRes.body.data.validCount).toBe(0);
    expect(badRes.body.data.failedCount).toBe(3);
    expect(badRes.body.data.errors[0].message).toMatch(/Duplicate invoiceNumber/i);
    expect(badRes.body.data.errors[1].message).toMatch(/Invalid date/i);
    expect(badRes.body.data.errors[1].message).toMatch(/totalAmount/i);
    expect(badRes.body.data.errors[2].message).toMatch(/invoiceNumber is required/i);
  });

  test('Lists import history via GET /api/imports/history', async () => {
    historyRecords.push({
      _id: new mongoose.Types.ObjectId(),
      module: 'categories',
      filename: 'cats.csv',
      totalRows: 2,
      successCount: 2,
      failedCount: 0,
      status: 'completed',
    });
    jest.spyOn(ImportHistory, 'countDocuments').mockResolvedValue(1);

    const res = await request(app)
      .get('/api/imports/history?module=categories')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.history).toHaveLength(1);
    expect(res.body.meta.total).toBe(1);
  });
});

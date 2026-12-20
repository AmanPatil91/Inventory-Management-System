import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Customer } from '../src/modules/customers/customer.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Inventory } from '../src/modules/inventory/inventory.model.js';
import { StockMovement } from '../src/modules/inventory/stockMovement.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { ROLES } from '../src/shared/constants/index.js';

const staffId = new mongoose.Types.ObjectId();
const customerId = new mongoose.Types.ObjectId();
const productId = new mongoose.Types.ObjectId();
const staffToken = jwt.sign({ sub: staffId.toString(), role: ROLES.STAFF }, env.JWT_SECRET, { expiresIn: '1h' });

let customerRec;
let productRec;
let inventoryStore;
let movementsStore;
let salesStore;
let failMovement;

function makeQuery(fn) {
  const q = {
    select() { return q; },
    sort() { return q; },
    skip() { return q; },
    limit() { return q; },
    populate() { return q; },
    session() { return q; },
    then(res, rej) { return Promise.resolve(fn()).then(res, rej); },
  };
  return q;
}

function wrapSale(rec) {
  return {
    ...rec,
    async populate() { return this; },
    async save() {
      const idx = salesStore.findIndex((s) => s._id.toString() === this._id.toString());
      if (idx >= 0) {
        salesStore[idx] = { ...salesStore[idx], ...this, payments: [...this.payments] };
      }
      return this;
    },
    toJSON() {
      const { _id, save: _s, populate: _p, toJSON: _t, ...rest } = this;
      return { id: _id.toString(), ...rest };
    },
  };
}

describe('Sales & Invoicing Module', () => {
  beforeEach(() => {
    customerRec = {
      _id: customerId,
      name: 'Jane Buyer',
      outstandingReceivableBalance: 0,
      hasTransactionHistory: false,
    };
    productRec = {
      _id: productId,
      name: 'Scanner',
      sku: 'SC-100',
      unit: 'pcs',
      sellingPrice: 100,
      taxPercentage: 10,
      currentStock: 10,
      hasTransactionHistory: false,
    };
    inventoryStore = new Map([[productId.toString(), { _id: new mongoose.Types.ObjectId(), product: productId, quantity: 10 }]]);
    movementsStore = [];
    salesStore = [];
    failMovement = false;
    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);

    jest.spyOn(mongoose, 'startSession').mockImplementation(async () => ({
      async withTransaction(fn) {
        const preStock = productRec.currentStock;
        const preInv = inventoryStore.get(productId.toString())?.quantity;
        const preBal = customerRec.outstandingReceivableBalance;
        const preMovLen = movementsStore.length;
        try {
          return await fn();
        } catch (err) {
          if (err.statusCode !== 409) {
            productRec.currentStock = preStock;
            if (preInv !== undefined) inventoryStore.get(productId.toString()).quantity = preInv;
            customerRec.outstandingReceivableBalance = preBal;
            movementsStore.length = preMovLen;
          }
          throw err;
        }
      },
      async endSession() {},
    }));

    jest.spyOn(User, 'findById').mockImplementation(() =>
      makeQuery(() => ({ _id: staffId, name: 'Staff', email: 's@example.com', role: ROLES.STAFF, isActive: true }))
    );
    jest.spyOn(Customer, 'findById').mockImplementation((id) =>
      makeQuery(() => (String(id) === customerId.toString() ? customerRec : null))
    );
    jest.spyOn(Customer, 'updateOne').mockImplementation(async (_f, update) => {
      if (update.$inc?.outstandingReceivableBalance) {
        customerRec.outstandingReceivableBalance =
          Math.round((customerRec.outstandingReceivableBalance + update.$inc.outstandingReceivableBalance) * 100) / 100;
      }
      if (update.$set) Object.assign(customerRec, update.$set);
      return { modifiedCount: 1 };
    });

    jest.spyOn(Product, 'findById').mockImplementation((id) =>
      makeQuery(() => (String(id) === productId.toString() ? productRec : null))
    );
    jest.spyOn(Product, 'updateOne').mockImplementation(async (_f, update) => {
      if (update.$set) Object.assign(productRec, update.$set);
      return { modifiedCount: 1 };
    });

    jest.spyOn(Inventory, 'findOne').mockImplementation((filter) =>
      makeQuery(() => inventoryStore.get(String(filter.product)) || null)
    );
    jest.spyOn(Inventory, 'findOneAndUpdate').mockImplementation((filter, update) =>
      makeQuery(() => {
        const key = String(filter.product);
        const existing = inventoryStore.get(key);
        const cur = existing ? existing.quantity : 0;
        if (filter.quantity?.$gte !== undefined && cur < filter.quantity.$gte) return null;
        const next = { ...existing, quantity: cur + (update.$inc?.quantity || 0) };
        inventoryStore.set(key, next);
        return next;
      })
    );

    jest.spyOn(StockMovement, 'create').mockImplementation(async (docs) => {
      if (failMovement) throw new Error('Simulated ledger failure');
      const created = docs.map((d) => ({ _id: new mongoose.Types.ObjectId(), ...d }));
      movementsStore.push(...created);
      return created;
    });

    jest.spyOn(Sale, 'create').mockImplementation(async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data, payments: [], createdAt: new Date() };
      salesStore.push(rec);
      return wrapSale(rec);
    });
    jest.spyOn(Sale, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = salesStore.find((s) => s._id.toString() === String(id));
        return found ? wrapSale(found) : null;
      })
    );
  });

  test('Draft invoice does not reduce stock; unique invoice numbers generated', async () => {
    const d1 = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customer: customerId.toString(),
        items: [{ product: productId.toString(), quantity: 3, sellingPrice: 100, discount: 0, taxPercentage: 10 }],
      });
    const d2 = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customer: customerId.toString(),
        items: [{ product: productId.toString(), quantity: 2, sellingPrice: 100, discount: 0, taxPercentage: 10 }],
      });

    expect(d1.status).toBe(201);
    expect(d2.status).toBe(201);
    expect(d1.body.data.sale.invoiceNumber).not.toBe(d2.body.data.sale.invoiceNumber);
    expect(d1.body.data.sale.grandTotal).toBe(330);
    expect(productRec.currentStock).toBe(10);
    expect(customerRec.outstandingReceivableBalance).toBe(0);
  });

  test('Sale completion, duplicate completion blocked, partial/full payment, and cancellation reversal', async () => {
    const draft = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customer: customerId.toString(),
        items: [{ product: productId.toString(), quantity: 4, sellingPrice: 100, discount: 0, taxPercentage: 10 }],
      });
    const id = draft.body.data.sale.id;

    const completed = await request(app)
      .post(`/api/sales/${id}/complete`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(completed.status).toBe(200);
    expect(productRec.currentStock).toBe(6);
    expect(customerRec.outstandingReceivableBalance).toBe(440);
    expect(movementsStore).toHaveLength(1);

    // Duplicate completion blocked
    const dup = await request(app)
      .post(`/api/sales/${id}/complete`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(dup.status).toBe(409);

    // Partial payment
    const p1 = await request(app)
      .post(`/api/sales/${id}/payments`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ amount: 200, method: 'cash' });
    expect(p1.status).toBe(200);
    expect(p1.body.data.sale.paymentStatus).toBe('partial');
    expect(p1.body.data.sale.dueAmount).toBe(240);
    expect(customerRec.outstandingReceivableBalance).toBe(240);

    // Cancel completed sale -> returns stock (6 -> 10) & reverses unpaid due (240 -> 0)
    const cancel = await request(app)
      .post(`/api/sales/${id}/cancel`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Customer returned order' });
    expect(cancel.status).toBe(200);
    expect(productRec.currentStock).toBe(10);
    expect(customerRec.outstandingReceivableBalance).toBe(0);
  });

  test('Prevents overselling on insufficient stock and concurrent sales', async () => {
    const s1 = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ customer: customerId.toString(), items: [{ product: productId.toString(), quantity: 7, sellingPrice: 100 }] });
    const s2 = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ customer: customerId.toString(), items: [{ product: productId.toString(), quantity: 7, sellingPrice: 100 }] });

    const [r1, r2] = await Promise.all([
      request(app).post(`/api/sales/${s1.body.data.sale.id}/complete`).set('Authorization', `Bearer ${staffToken}`),
      request(app).post(`/api/sales/${s2.body.data.sale.id}/complete`).set('Authorization', `Bearer ${staffToken}`),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);
    expect(productRec.currentStock).toBe(3);
  });

  test('Rolls back sale completion when ledger write fails', async () => {
    const draft = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ customer: customerId.toString(), items: [{ product: productId.toString(), quantity: 5, sellingPrice: 100 }] });

    failMovement = true;
    const failed = await request(app)
      .post(`/api/sales/${draft.body.data.sale.id}/complete`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(failed.status).toBe(500);
    expect(productRec.currentStock).toBe(10);
    expect(customerRec.outstandingReceivableBalance).toBe(0);
  });
});

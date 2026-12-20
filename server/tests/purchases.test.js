import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Supplier } from '../src/modules/suppliers/supplier.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Inventory } from '../src/modules/inventory/inventory.model.js';
import { StockMovement } from '../src/modules/inventory/stockMovement.model.js';
import { Purchase } from '../src/modules/purchases/purchase.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { ROLES } from '../src/shared/constants/index.js';

const managerId = new mongoose.Types.ObjectId();
const supplierId = new mongoose.Types.ObjectId();
const productId = new mongoose.Types.ObjectId();
const managerToken = jwt.sign({ sub: managerId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, { expiresIn: '1h' });

let supplierRec;
let productRec;
let inventoryStore;
let movementsStore;
let purchasesStore;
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

function wrapPurchase(rec) {
  return {
    ...rec,
    async populate() { return this; },
    async save() {
      const idx = purchasesStore.findIndex((p) => p._id.toString() === this._id.toString());
      if (idx >= 0) {
        purchasesStore[idx] = {
          ...purchasesStore[idx],
          ...this,
          payments: [...this.payments],
        };
      }
      return this;
    },
    toJSON() {
      const { _id, save: _s, populate: _p, toJSON: _t, ...rest } = this;
      return { id: _id.toString(), ...rest };
    },
  };
}

describe('Purchase Management Module', () => {
  beforeEach(() => {
    supplierRec = {
      _id: supplierId,
      name: 'Acme Supply',
      companyName: 'Acme Corp',
      outstandingPayableBalance: 0,
      hasTransactionHistory: false,
    };
    productRec = {
      _id: productId,
      name: 'Scanner',
      sku: 'SC-100',
      unit: 'pcs',
      purchasePrice: 50,
      taxPercentage: 10,
      currentStock: 0,
      hasTransactionHistory: false,
    };
    inventoryStore = new Map();
    movementsStore = [];
    purchasesStore = [];
    failMovement = false;
    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);

    jest.spyOn(mongoose, 'startSession').mockImplementation(async () => ({
      async withTransaction(fn) {
        const snap = {
          stock: productRec.currentStock,
          payable: supplierRec.outstandingPayableBalance,
          inv: new Map([...inventoryStore.entries()].map(([k, v]) => [k, { ...v }])),
          movLen: movementsStore.length,
          poStates: purchasesStore.map((p) => ({ ...p, payments: [...p.payments] })),
        };
        try {
          return await fn();
        } catch (err) {
          productRec.currentStock = snap.stock;
          supplierRec.outstandingPayableBalance = snap.payable;
          inventoryStore = snap.inv;
          movementsStore.length = snap.movLen;
          purchasesStore = snap.poStates;
          throw err;
        }
      },
      async endSession() {},
    }));

    jest.spyOn(User, 'findById').mockImplementation(() =>
      makeQuery(() => ({ _id: managerId, name: 'Manager', email: 'm@example.com', role: ROLES.MANAGER, isActive: true }))
    );
    jest.spyOn(Supplier, 'findById').mockImplementation((id) =>
      makeQuery(() => (String(id) === supplierId.toString() ? supplierRec : null))
    );
    jest.spyOn(Supplier, 'updateOne').mockImplementation(async (_f, update) => {
      if (update.$inc?.outstandingPayableBalance) {
        supplierRec.outstandingPayableBalance =
          Math.round((supplierRec.outstandingPayableBalance + update.$inc.outstandingPayableBalance) * 100) / 100;
      }
      if (update.$set) Object.assign(supplierRec, update.$set);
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
    jest.spyOn(Inventory, 'findOneAndUpdate').mockImplementation((filter, update, opts = {}) =>
      makeQuery(() => {
        const key = String(filter.product);
        const existing = inventoryStore.get(key);
        const cur = existing ? existing.quantity : 0;
        if (filter.quantity?.$gte !== undefined && cur < filter.quantity.$gte) return null;
        if (!existing && !opts.upsert) return null;
        const next = { _id: existing?._id || new mongoose.Types.ObjectId(), product: filter.product, quantity: cur + (update.$inc?.quantity || 0) };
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

    jest.spyOn(Purchase, 'create').mockImplementation(async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data, payments: [], createdAt: new Date() };
      purchasesStore.push(rec);
      return wrapPurchase(rec);
    });
    jest.spyOn(Purchase, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = purchasesStore.find((p) => p._id.toString() === String(id));
        return found ? wrapPurchase(found) : null;
      })
    );
  });

  test('Draft purchase does not affect stock or supplier balance; invalid quantity rejected', async () => {
    const bad = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        supplier: supplierId.toString(),
        items: [{ product: productId.toString(), quantity: 0, purchaseRate: 50 }],
      });
    expect(bad.status).toBe(400);

    const draft = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        supplier: supplierId.toString(),
        items: [{ product: productId.toString(), quantity: 10, purchaseRate: 50, discount: 0, taxPercentage: 10 }],
      });
    expect(draft.status).toBe(201);
    expect(draft.body.data.purchase.status).toBe('draft');
    expect(draft.body.data.purchase.subtotal).toBe(500);
    expect(draft.body.data.purchase.totalTax).toBe(50);
    expect(draft.body.data.purchase.grandTotal).toBe(550);
    expect(productRec.currentStock).toBe(0);
    expect(supplierRec.outstandingPayableBalance).toBe(0);
  });

  test('Receive, duplicate receive blocked, partial/full payment, and cancellation reversal', async () => {
    const draft = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        supplier: supplierId.toString(),
        items: [{ product: productId.toString(), quantity: 10, purchaseRate: 50, discount: 0, taxPercentage: 10 }],
      });
    const id = draft.body.data.purchase.id;

    // Receive
    const recv = await request(app)
      .post(`/api/purchases/${id}/receive`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(recv.status).toBe(200);
    expect(recv.body.data.purchase.status).toBe('received');
    expect(productRec.currentStock).toBe(10);
    expect(supplierRec.outstandingPayableBalance).toBe(550);
    expect(movementsStore).toHaveLength(1);

    // Duplicate receive blocked
    const dupRecv = await request(app)
      .post(`/api/purchases/${id}/receive`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(dupRecv.status).toBe(409);

    // Partial payment
    const pay1 = await request(app)
      .post(`/api/purchases/${id}/payments`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ amount: 200, method: 'bank_transfer' });
    expect(pay1.status).toBe(200);
    expect(pay1.body.data.purchase.paymentStatus).toBe('partial');
    expect(pay1.body.data.purchase.dueAmount).toBe(350);
    expect(supplierRec.outstandingPayableBalance).toBe(350);

    // Cancel received purchase -> reverses stock (10 -> 0) and unpaid due (350 -> 0)
    const cancel = await request(app)
      .post(`/api/purchases/${id}/cancel`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Defective shipment returned' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.purchase.status).toBe('cancelled');
    expect(productRec.currentStock).toBe(0);
    expect(supplierRec.outstandingPayableBalance).toBe(0);
    expect(movementsStore).toHaveLength(2);
  });

  test('Full payment marks purchase as paid and rolls back failed receive transaction', async () => {
    const draft = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        supplier: supplierId.toString(),
        items: [{ product: productId.toString(), quantity: 4, purchaseRate: 25, discount: 0, taxPercentage: 0 }],
      });
    const id = draft.body.data.purchase.id;

    // Force failure inside receive transaction -> rollback
    failMovement = true;
    const failedRecv = await request(app)
      .post(`/api/purchases/${id}/receive`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(failedRecv.status).toBe(500);
    expect(productRec.currentStock).toBe(0);
    expect(supplierRec.outstandingPayableBalance).toBe(0);
    expect(purchasesStore[0].status).toBe('draft');

    // Retry cleanly and pay in full
    failMovement = false;
    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);
    await request(app).post(`/api/purchases/${id}/receive`).set('Authorization', `Bearer ${managerToken}`);
    const fullPay = await request(app)
      .post(`/api/purchases/${id}/payments`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ amount: 100, method: 'cash' });
    expect(fullPay.status).toBe(200);
    expect(fullPay.body.data.purchase.paymentStatus).toBe('paid');
    expect(fullPay.body.data.purchase.dueAmount).toBe(0);
    expect(supplierRec.outstandingPayableBalance).toBe(0);
  });
});

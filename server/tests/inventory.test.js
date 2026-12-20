import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Inventory } from '../src/modules/inventory/inventory.model.js';
import { StockMovement, MOVEMENT_TYPES } from '../src/modules/inventory/stockMovement.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { completeSaleStock, receivePurchaseStock } from '../src/modules/inventory/inventory.service.js';
import { ROLES } from '../src/shared/constants/index.js';

const managerId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();
const productId = new mongoose.Types.ObjectId();

const managerToken = jwt.sign({ sub: managerId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, {
  expiresIn: '1h',
});
const staffToken = jwt.sign({ sub: staffId.toString(), role: ROLES.STAFF }, env.JWT_SECRET, {
  expiresIn: '1h',
});

let productRecord;
let inventoryStore;
let movementsStore;
let shouldFailMovementCreate;

function makeQuery(resultFn) {
  const query = {
    select() { return query; },
    sort() { return query; },
    skip() { return query; },
    limit() { return query; },
    populate() { return query; },
    session() { return query; },
    then(resolve, reject) {
      return Promise.resolve(resultFn()).then(resolve, reject);
    },
  };
  return query;
}

describe('Inventory Management Engine', () => {
  beforeEach(() => {
    productRecord = {
      _id: productId,
      name: 'Barcode Scanner',
      sku: 'BS-100',
      unit: 'pcs',
      purchasePrice: 25,
      sellingPrice: 50,
      minimumStockLevel: 5,
      currentStock: 0,
      hasTransactionHistory: false,
      isActive: true,
      toJSON() {
        return {
          id: this._id.toString(),
          name: this.name,
          sku: this.sku,
          unit: this.unit,
          purchasePrice: this.purchasePrice,
          sellingPrice: this.sellingPrice,
          minimumStockLevel: this.minimumStockLevel,
          currentStock: this.currentStock,
          hasTransactionHistory: this.hasTransactionHistory,
          isActive: this.isActive,
        };
      },
    };
    inventoryStore = new Map();
    movementsStore = [];
    shouldFailMovementCreate = false;
    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);

    // Transactional session mock: tracks mutations per session so a failed read/check
    // does not clobber another concurrent transaction's committed write.
    jest.spyOn(mongoose, 'startSession').mockImplementation(async () => {
      return {
        async withTransaction(fn) {
          const preInventory = inventoryStore.get(productId.toString())?.quantity;
          const preProductStock = productRecord.currentStock;
          const preHistory = productRecord.hasTransactionHistory;
          const preMovLen = movementsStore.length;
          try {
            return await fn();
          } catch (err) {
            if (err.statusCode !== 409) {
              // Write failure rollback
              productRecord.currentStock = preProductStock;
              productRecord.hasTransactionHistory = preHistory;
              if (preInventory !== undefined) {
                inventoryStore.get(productId.toString()).quantity = preInventory;
              }
              movementsStore.length = preMovLen;
            }
            throw err;
          }
        },
        async endSession() {},
      };
    });

    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        if (String(id) === managerId.toString()) {
          return { _id: managerId, name: 'Manager', email: 'm@example.com', role: ROLES.MANAGER, isActive: true };
        }
        if (String(id) === staffId.toString()) {
          return { _id: staffId, name: 'Staff', email: 's@example.com', role: ROLES.STAFF, isActive: true };
        }
        return null;
      })
    );

    jest.spyOn(Product, 'findById').mockImplementation((id) =>
      makeQuery(() => (String(id) === productId.toString() ? productRecord : null))
    );
    jest.spyOn(Product, 'find').mockImplementation(() => makeQuery(() => [productRecord]));
    jest.spyOn(Product, 'countDocuments').mockResolvedValue(1);
    jest.spyOn(Product, 'updateOne').mockImplementation(async (filter, update) => {
      if (String(filter._id) === productId.toString() && update.$set) {
        Object.assign(productRecord, update.$set);
      }
      return { modifiedCount: 1 };
    });

    jest.spyOn(Inventory, 'findOne').mockImplementation((filter) =>
      makeQuery(() => inventoryStore.get(String(filter.product)) || null)
    );
    jest.spyOn(Inventory, 'findOneAndUpdate').mockImplementation((filter, update, options = {}) =>
      makeQuery(() => {
        const key = String(filter.product);
        const existing = inventoryStore.get(key);
        const currentQty = existing ? existing.quantity : 0;

        // Enforce atomic conditional check `quantity: { $gte: X }`
        if (filter.quantity && typeof filter.quantity.$gte === 'number') {
          if (currentQty < filter.quantity.$gte) return null;
        }
        if (!existing && !options.upsert) return null;

        const incQty = update.$inc?.quantity ?? 0;
        const nextQty = currentQty + incQty;
        const nextDoc = {
          _id: existing?._id || new mongoose.Types.ObjectId(),
          product: filter.product,
          quantity: nextQty,
          lastMovementAt: update.$set?.lastMovementAt || new Date(),
          lastUpdatedBy: update.$set?.lastUpdatedBy || null,
          toJSON() {
            return {
              id: this._id.toString(),
              product: this.product.toString(),
              quantity: this.quantity,
              lastMovementAt: this.lastMovementAt,
            };
          },
        };
        inventoryStore.set(key, nextDoc);
        return nextDoc;
      })
    );

    jest.spyOn(StockMovement, 'findById').mockImplementation((id) =>
      makeQuery(() => movementsStore.find((m) => m._id.toString() === String(id)) || null)
    );
    jest.spyOn(StockMovement, 'findOne').mockImplementation((filter) =>
      makeQuery(() => {
        if (filter.reversedMovement) {
          return movementsStore.find((m) => String(m.reversedMovement) === String(filter.reversedMovement)) || null;
        }
        return null;
      })
    );
    jest.spyOn(StockMovement, 'find').mockImplementation((filter = {}) =>
      makeQuery(() => {
        if (filter.reversedMovement?.$in) {
          const ids = new Set(filter.reversedMovement.$in.map(String));
          return movementsStore.filter((m) => m.reversedMovement && ids.has(String(m.reversedMovement)));
        }
        return movementsStore.slice().reverse();
      })
    );
    jest.spyOn(StockMovement, 'countDocuments').mockImplementation(async () => movementsStore.length);
    jest.spyOn(StockMovement, 'create').mockImplementation(async (docs) => {
      if (shouldFailMovementCreate) {
        throw new Error('Simulated ledger write failure');
      }
      const created = docs.map((d) => {
        const rec = {
          _id: new mongoose.Types.ObjectId(),
          ...d,
          toJSON() {
            return {
              id: this._id.toString(),
              product: this.product.toString(),
              quantity: this.quantity,
              direction: this.direction,
              movementType: this.movementType,
              previousStock: this.previousStock,
              newStock: this.newStock,
              referenceType: this.referenceType,
              referenceId: this.referenceId,
              reversedMovement: this.reversedMovement ? this.reversedMovement.toString() : null,
              performedBy: this.performedBy.toString(),
              reason: this.reason,
              timestamp: this.timestamp,
            };
          },
        };
        movementsStore.push(rec);
        return rec;
      });
      return created;
    });
  });

  test('Opening stock and manual stock increase/decrease update inventory and immutable ledger', async () => {
    const opening = await request(app)
      .post('/api/inventory/opening-stock')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId: productId.toString(), quantity: 20, reason: 'Initial stock count' });

    expect(opening.status).toBe(201);
    expect(opening.body.data.inventory.quantity).toBe(20);
    expect(opening.body.data.movement.previousStock).toBe(0);
    expect(opening.body.data.movement.newStock).toBe(20);
    expect(productRecord.currentStock).toBe(20);
    expect(productRecord.hasTransactionHistory).toBe(true);

    const dec = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        productId: productId.toString(),
        quantity: 6,
        type: MOVEMENT_TYPES.MANUAL_DECREASE,
        reason: 'Damaged units removed',
      });

    expect(dec.status).toBe(201);
    expect(dec.body.data.inventory.quantity).toBe(14);
    expect(dec.body.data.movement.previousStock).toBe(20);
    expect(dec.body.data.movement.newStock).toBe(14);
    expect(movementsStore).toHaveLength(2);
  });

  test('Rejects negative or zero quantities with 400 Bad Request', async () => {
    const neg = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        productId: productId.toString(),
        quantity: -5,
        type: MOVEMENT_TYPES.MANUAL_INCREASE,
        reason: 'Bad negative test',
      });
    expect(neg.status).toBe(400);

    const zero = await request(app)
      .post('/api/inventory/opening-stock')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId: productId.toString(), quantity: 0, reason: 'Zero qty' });
    expect(zero.status).toBe(400);
  });

  test('Prevents insufficient stock / negative inventory with 409 Conflict', async () => {
    await receivePurchaseStock({
      productId: productId.toString(),
      quantity: 5,
      purchaseId: 'PO-100',
      performedBy: managerId.toString(),
    });

    const tooMuch = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        productId: productId.toString(),
        quantity: 10,
        type: MOVEMENT_TYPES.MANUAL_DECREASE,
        reason: 'Attempted over-deduction',
      });

    expect(tooMuch.status).toBe(409);
    expect(tooMuch.body.message).toMatch(/insufficient stock/i);
    expect(productRecord.currentStock).toBe(5);
  });

  test('Prevents overselling under concurrent stock decreases', async () => {
    await receivePurchaseStock({
      productId: productId.toString(),
      quantity: 10,
      purchaseId: 'PO-101',
      performedBy: managerId.toString(),
    });

    const results = await Promise.allSettled([
      completeSaleStock({ productId: productId.toString(), quantity: 7, saleId: 'SO-1', performedBy: managerId.toString() }),
      completeSaleStock({ productId: productId.toString(), quantity: 7, saleId: 'SO-2', performedBy: managerId.toString() }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(productRecord.currentStock).toBe(3);
  });

  test('Rolls back stock update when ledger write fails inside transaction', async () => {
    await receivePurchaseStock({
      productId: productId.toString(),
      quantity: 10,
      purchaseId: 'PO-102',
      performedBy: managerId.toString(),
    });

    shouldFailMovementCreate = true;

    const failRes = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        productId: productId.toString(),
        quantity: 4,
        type: MOVEMENT_TYPES.MANUAL_DECREASE,
        reason: 'Will fail mid-transaction',
      });

    expect(failRes.status).toBe(500);
    // Transaction rolled back: stock remains 10, no partial movement added
    expect(productRecord.currentStock).toBe(10);
    expect(inventoryStore.get(productId.toString()).quantity).toBe(10);
    expect(movementsStore).toHaveLength(1);
  });

  test('Reversal appends a counter-movement and blocks double reversal', async () => {
    const inc = await request(app)
      .post('/api/inventory/opening-stock')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId: productId.toString(), quantity: 15, reason: 'Initial count' });

    const originalId = inc.body.data.movement.id;

    const rev = await request(app)
      .post(`/api/inventory/movements/${originalId}/reverse`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Entered incorrect opening stock' });

    expect(rev.status).toBe(201);
    expect(rev.body.data.movement.movementType).toBe(MOVEMENT_TYPES.ADJUSTMENT_REVERSAL);
    expect(rev.body.data.inventory.quantity).toBe(0);
    expect(productRecord.currentStock).toBe(0);
    expect(movementsStore).toHaveLength(2);

    const doubleRev = await request(app)
      .post(`/api/inventory/movements/${originalId}/reverse`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Duplicate reversal attempt' });
    expect(doubleRev.status).toBe(409);
  });

  test('RBAC allows staff to view inventory summary/movements but blocks adjustments', async () => {
    const sum = await request(app)
      .get('/api/inventory/summary')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(sum.status).toBe(200);

    const adj = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        productId: productId.toString(),
        quantity: 5,
        type: MOVEMENT_TYPES.MANUAL_INCREASE,
        reason: 'Unauthorized attempt',
      });
    expect(adj.status).toBe(403);
  });
});

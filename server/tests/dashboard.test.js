import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Customer } from '../src/modules/customers/customer.model.js';
import { Supplier } from '../src/modules/suppliers/supplier.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { Purchase } from '../src/modules/purchases/purchase.model.js';
import { StockMovement } from '../src/modules/inventory/stockMovement.model.js';
import { resolveDateRange } from '../src/modules/dashboard/dashboard.service.js';
import { ROLES } from '../src/shared/constants/index.js';

const userId = new mongoose.Types.ObjectId();
const prodSoldId = new mongoose.Types.ObjectId();
const prodDeadId = new mongoose.Types.ObjectId();
const token = jwt.sign({ sub: userId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, { expiresIn: '1h' });

function makeQuery(result) {
  const q = {
    select() { return q; },
    sort() { return q; },
    limit() { return q; },
    populate() { return q; },
    then(res, rej) { return Promise.resolve(result).then(res, rej); },
  };
  return q;
}

describe('Advanced Dashboard Analytics API', () => {
  beforeEach(() => {
    jest.spyOn(User, 'findById').mockImplementation(() =>
      makeQuery({ _id: userId, name: 'Manager', email: 'm@example.com', role: ROLES.MANAGER, isActive: true })
    );
    jest.spyOn(Product, 'countDocuments').mockResolvedValue(12);
    jest.spyOn(Customer, 'countDocuments').mockResolvedValue(5);
    jest.spyOn(Supplier, 'countDocuments').mockResolvedValue(3);

    jest.spyOn(Product, 'aggregate').mockImplementation(async (pipeline) => {
      if (pipeline[1]?.$group?._id === null) {
        return [{ totalInventoryValue: 2000, retailInventoryValue: 3500, totalUnits: 75, lowStockCount: 2, outOfStockCount: 1 }];
      }
      return [{ category: 'Electronics', productCount: 5, totalUnits: 40, valuation: 1000 }];
    });

    jest.spyOn(Sale, 'aggregate').mockImplementation(async (pipeline) => {
      const stage = pipeline[1] || {};
      if (stage.$group?._id === null) return [{ revenue: 4000, cashCollected: 2500, count: 8 }];
      if (stage.$group?._id === '$paymentStatus') return [{ status: 'paid', count: 5, amount: 2500 }, { status: 'partial', count: 3, amount: 1500 }];
      if (stage.$group?._id === '$customer') return [{ name: 'Acme Buyer', orders: 4, totalRevenue: 4000, totalPaid: 2500 }];
      if (stage.$unwind) {
        const hasCategory = pipeline.some((s) => s.$lookup?.from === 'categories');
        if (hasCategory) return [{ category: 'Electronics', quantitySold: 20, revenue: 4000 }];
        return [{ name: 'Scanner', sku: 'SC-1', quantitySold: 20, revenue: 4000 }];
      }
      return [{ label: '2026-12-20', sales: 4000, cashCollected: 2500, count: 8 }];
    });

    jest.spyOn(Purchase, 'aggregate').mockImplementation(async (pipeline) => {
      const stage = pipeline[1] || {};
      if (stage.$group?._id === null) return [{ total: 2200, cashPaid: 1200, count: 4 }];
      if (stage.$group?._id === '$supplier') return [{ name: 'Acme Supply', orders: 2, totalPurchased: 2200, totalPaid: 1200 }];
      return [{ label: '2026-12-20', purchases: 2200, count: 4 }];
    });

    jest.spyOn(Customer, 'aggregate').mockResolvedValue([{ pending: 1500 }]);
    jest.spyOn(Supplier, 'aggregate').mockResolvedValue([{ pending: 1000 }]);

    jest.spyOn(Sale, 'find').mockImplementation((filter) =>
      makeQuery(
        filter?.status === 'completed'
          ? [
              {
                invoiceDate: new Date('2026-12-20'),
                grandTotal: 4000,
                paidAmount: 2500,
                items: [{ product: prodSoldId, quantity: 10 }],
              },
            ]
          : []
      )
    );
    jest.spyOn(Purchase, 'find').mockImplementation(() => makeQuery([]));
    jest.spyOn(Product, 'find').mockImplementation((filter) =>
      makeQuery(
        filter?.currentStock?.$gt === 0
          ? [
              { _id: prodSoldId, name: 'Scanner', sku: 'SC-1', currentStock: 20, purchasePrice: 100 },
              { _id: prodDeadId, name: 'Old Cable', sku: 'OC-1', currentStock: 10, purchasePrice: 5 },
            ]
          : []
      )
    );
    jest.spyOn(StockMovement, 'find').mockImplementation(() => makeQuery([]));
    jest.spyOn(Customer, 'find').mockImplementation(() => makeQuery([]));
    jest.spyOn(Supplier, 'find').mockImplementation(() => makeQuery([]));
  });

  test('Requires authentication', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
  });

  test('Computes gross profit, COGS, turnover, dead stock, and performance rankings', async () => {
    const res = await request(app)
      .get('/api/dashboard?period=last_30_days')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.kpis).toMatchObject({
      totalRevenue: 4000,
      cashCollected: 2500,
      cogs: 1000,
      grossProfit: 3000,
      totalInventoryValue: 2000,
      inventoryTurnover: 0.5,
      pendingReceivables: 1500,
      pendingPayables: 1000,
    });
    expect(res.body.data.performance.deadStockProducts).toHaveLength(1);
    expect(res.body.data.performance.deadStockProducts[0].name).toBe('Old Cable');
    expect(res.body.data.performance.customerPerformance[0].name).toBe('Acme Buyer');
    expect(res.body.data.performance.supplierPerformance[0].name).toBe('Acme Supply');
    expect(res.body.data.charts.categoryWiseSales[0].category).toBe('Electronics');
    expect(res.body.data.charts.grossProfitTrends).toHaveLength(1);
  });

  test('resolveDateRange supports all 7 requested date filters', () => {
    for (const p of ['today', 'last_7_days', 'last_30_days', 'current_month', 'previous_month', 'current_year']) {
      const r = resolveDateRange({ period: p });
      expect(r.period).toBe(p);
      expect(r.start <= r.end).toBe(true);
      expect(r.prevStart <= r.prevEnd).toBe(true);
    }

    const custom = resolveDateRange({ period: 'custom', startDate: '2026-01-01', endDate: '2026-01-31' });
    expect(custom.period).toBe('custom');
    expect(custom.start.getFullYear()).toBe(2026);
    expect(custom.start.getMonth()).toBe(0);
    expect(custom.start.getDate()).toBe(1);
  });
});

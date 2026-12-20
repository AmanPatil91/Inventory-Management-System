import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { Notification } from '../src/modules/notifications/notification.model.js';
import { csvEscape, toCsv } from '../src/modules/reports/reports.service.js';
import { createNotificationIfAbsent } from '../src/modules/notifications/notification.service.js';
import { ROLES } from '../src/shared/constants/index.js';

const managerId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();
const prodId = new mongoose.Types.ObjectId();
const managerToken = jwt.sign({ sub: managerId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, { expiresIn: '1h' });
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

describe('Reports & Notifications Modules', () => {
  let notificationsStore;

  beforeEach(() => {
    notificationsStore = [];

    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(
        String(id) === managerId.toString()
          ? { _id: managerId, name: 'Manager', email: 'm@example.com', role: ROLES.MANAGER, isActive: true }
          : { _id: staffId, name: 'Staff', email: 's@example.com', role: ROLES.STAFF, isActive: true }
      )
    );

    jest.spyOn(Sale, 'find').mockImplementation(() =>
      makeQuery([
        {
          invoiceNumber: 'INV-1',
          invoiceDate: new Date('2026-12-20'),
          customer: { name: 'Buyer' },
          grandTotal: 200,
          paidAmount: 120,
          dueAmount: 80,
          paymentStatus: 'partial',
          items: [{ product: prodId, quantity: 2, lineTotal: 200 }],
        },
      ])
    );
    jest.spyOn(Sale, 'countDocuments').mockResolvedValue(1);
    jest.spyOn(Product, 'find').mockImplementation(() =>
      makeQuery([{ _id: prodId, purchasePrice: 60 }])
    );

    jest.spyOn(Notification, 'findOne').mockImplementation((filter) =>
      makeQuery(notificationsStore.find((n) => n.dedupeKey === filter.dedupeKey) || null)
    );
    jest.spyOn(Notification, 'create').mockImplementation(async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data, readBy: [], createdAt: new Date() };
      notificationsStore.push(rec);
      return rec;
    });
    jest.spyOn(Notification, 'find').mockImplementation(() => makeQuery(notificationsStore));
    jest.spyOn(Notification, 'countDocuments').mockImplementation(async () => notificationsStore.length);
  });

  test('Profit summary distinguishes revenue, COGS, gross profit, and cash collected', async () => {
    const res = await request(app)
      .get('/api/reports/profit-summary')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({
      revenue: 200,
      cogs: 120,
      grossProfit: 80,
      cashCollected: 120,
      unpaidInvoicesAmount: 80,
    });
  });

  test('CSV export neutralizes formula injection and formats headers cleanly', async () => {
    expect(csvEscape('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(toCsv([{ key: 'a', label: 'Col A' }], [{ a: 'hello, world' }])).toBe('Col A\n"hello, world"');

    const res = await request(app)
      .get('/api/reports/sales?format=csv')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toContain('Invoice #,Date,Customer,Revenue,Cash Collected,Due,Payment Status');
    expect(res.text).toContain('INV-1');
  });

  test('RBAC blocks staff from accessing financial reports', async () => {
    const res = await request(app)
      .get('/api/reports/profit-summary')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(403);
  });

  test('Notifications deduplicate by dedupeKey', async () => {
    await createNotificationIfAbsent({
      type: 'low_stock',
      title: 'Low stock: Scanner',
      message: '2 left',
      dedupeKey: 'low:abc:2',
    });
    await createNotificationIfAbsent({
      type: 'low_stock',
      title: 'Low stock: Scanner',
      message: '2 left',
      dedupeKey: 'low:abc:2',
    });
    expect(notificationsStore).toHaveLength(1);
  });
});

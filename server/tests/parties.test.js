import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Supplier } from '../src/modules/suppliers/supplier.model.js';
import { Customer } from '../src/modules/customers/customer.model.js';
import { Purchase } from '../src/modules/purchases/purchase.model.js';
import { Sale } from '../src/modules/sales/sale.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { ROLES } from '../src/shared/constants/index.js';

const managerId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();
const managerToken = jwt.sign({ sub: managerId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, { expiresIn: '1h' });
const staffToken = jwt.sign({ sub: staffId.toString(), role: ROLES.STAFF }, env.JWT_SECRET, { expiresIn: '1h' });

let suppliersStore;
let customersStore;

function makeQuery(resultFn) {
  const query = {
    select() { return query; },
    sort() { return query; },
    skip() { return query; },
    limit() { return query; },
    then(resolve, reject) { return Promise.resolve(resultFn()).then(resolve, reject); },
  };
  return query;
}

function wrapParty(store, rec) {
  return {
    ...rec,
    async save() {
      const idx = store.findIndex((x) => x._id.toString() === this._id.toString());
      if (idx >= 0) store[idx] = { ...store[idx], ...this };
      return this;
    },
    toJSON() {
      const { _id, toJSON: _t, save: _s, ...rest } = this;
      return { id: _id.toString(), ...rest };
    },
  };
}

describe('Supplier & Customer Management', () => {
  beforeEach(() => {
    suppliersStore = [];
    customersStore = [];
    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);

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

    jest.spyOn(Purchase, 'find').mockImplementation(() => makeQuery(() => []));
    jest.spyOn(Sale, 'find').mockImplementation(() => makeQuery(() => []));
    jest.spyOn(Supplier, 'create').mockImplementation(async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data, createdAt: new Date() };
      suppliersStore.push(rec);
      return wrapParty(suppliersStore, rec);
    });
    jest.spyOn(Supplier, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = suppliersStore.find((s) => s._id.toString() === String(id));
        return found ? wrapParty(suppliersStore, found) : null;
      })
    );
    jest.spyOn(Supplier, 'find').mockImplementation(() =>
      makeQuery(() => suppliersStore.map((s) => wrapParty(suppliersStore, s)))
    );
    jest.spyOn(Supplier, 'countDocuments').mockImplementation(async () => suppliersStore.length);
    jest.spyOn(Supplier, 'deleteOne').mockImplementation(async (filter) => {
      const idx = suppliersStore.findIndex((s) => s._id.toString() === String(filter._id));
      if (idx >= 0) suppliersStore.splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    });

    jest.spyOn(Customer, 'create').mockImplementation(async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data, createdAt: new Date() };
      customersStore.push(rec);
      return wrapParty(customersStore, rec);
    });
    jest.spyOn(Customer, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = customersStore.find((c) => c._id.toString() === String(id));
        return found ? wrapParty(customersStore, found) : null;
      })
    );
    jest.spyOn(Customer, 'find').mockImplementation(() =>
      makeQuery(() => customersStore.map((c) => wrapParty(customersStore, c)))
    );
    jest.spyOn(Customer, 'countDocuments').mockImplementation(async () => customersStore.length);
    jest.spyOn(Customer, 'deleteOne').mockImplementation(async (filter) => {
      const idx = customersStore.findIndex((c) => c._id.toString() === String(filter._id));
      if (idx >= 0) customersStore.splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    });
  });

  test('Supplier CRUD initializes payable balance and deactivates instead of deleting when balance/history exists', async () => {
    const createRes = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Acme Supply',
        companyName: 'Acme Corp',
        phone: '555-0101',
        email: 'sales@acme.com',
        openingPayableBalance: 250,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.supplier.outstandingPayableBalance).toBe(250);
    const id = createRes.body.data.supplier.id;

    const getRes = await request(app)
      .get(`/api/suppliers/${id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.purchaseHistory).toEqual([]);

    const delRes = await request(app)
      .delete(`/api/suppliers/${id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.action).toBe('deactivated');
    expect(suppliersStore).toHaveLength(1);
    expect(suppliersStore[0].isActive).toBe(false);
  });

  test('Customer CRUD, safe deletion, and RBAC enforcement', async () => {
    const createRes = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Jane Buyer',
        companyName: 'Buyer LLC',
        openingReceivableBalance: 0,
      });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data.customer.id;

    // Staff can view customers, cannot create
    const staffView = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffView.status).toBe(200);

    const staffCreate = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Blocked' });
    expect(staffCreate.status).toBe(403);

    // Zero balance & no history -> physical delete succeeds
    const delRes = await request(app)
      .delete(`/api/customers/${id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.action).toBe('deleted');
    expect(customersStore).toHaveLength(0);
  });
});

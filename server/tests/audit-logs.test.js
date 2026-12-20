import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { logAuditEvent, sanitizeAuditData } from '../src/modules/audit-logs/auditLog.service.js';
import { ROLES } from '../src/shared/constants/index.js';

const adminId = new mongoose.Types.ObjectId();
const managerId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();

const adminToken = jwt.sign({ sub: adminId.toString(), role: ROLES.ADMIN }, env.JWT_SECRET, { expiresIn: '1h' });
const managerToken = jwt.sign({ sub: managerId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, { expiresIn: '1h' });
const staffToken = jwt.sign({ sub: staffId.toString(), role: ROLES.STAFF }, env.JWT_SECRET, { expiresIn: '1h' });

let logsStore;

function makeQuery(resultFn) {
  const q = {
    select() { return q; },
    sort() { return q; },
    skip() { return q; },
    limit() { return q; },
    then(res, rej) { return Promise.resolve(resultFn()).then(res, rej); },
  };
  return q;
}

describe('Audit Logs System', () => {
  beforeEach(() => {
    logsStore = [];

    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        if (String(id) === adminId.toString()) {
          return { _id: adminId, name: 'Admin User', email: 'admin@example.com', role: ROLES.ADMIN, isActive: true };
        }
        if (String(id) === managerId.toString()) {
          return { _id: managerId, name: 'Manager User', email: 'manager@example.com', role: ROLES.MANAGER, isActive: true };
        }
        if (String(id) === staffId.toString()) {
          return { _id: staffId, name: 'Staff User', email: 'staff@example.com', role: ROLES.STAFF, isActive: true };
        }
        return null;
      })
    );

    jest.spyOn(AuditLog, 'create').mockImplementation(async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data };
      logsStore.push(rec);
      return rec;
    });

    jest.spyOn(AuditLog, 'find').mockImplementation((filter = {}) =>
      makeQuery(() =>
        logsStore.filter((l) => {
          if (filter.module && l.module !== filter.module) return false;
          if (filter.action && l.action !== filter.action) return false;
          if (filter.user && String(l.user) !== String(filter.user)) return false;
          return true;
        })
      )
    );
    jest.spyOn(AuditLog, 'countDocuments').mockImplementation(async (filter = {}) =>
      logsStore.filter((l) => {
        if (filter.module && l.module !== filter.module) return false;
        if (filter.action && l.action !== filter.action) return false;
        return true;
      }).length
    );
    jest.spyOn(AuditLog, 'findById').mockImplementation((id) =>
      makeQuery(() => logsStore.find((l) => l._id.toString() === String(id)) || null)
    );
  });

  test('sanitizeAuditData strips passwords, JWTs, tokens, and secrets recursively', () => {
    const cleaned = sanitizeAuditData({
      name: 'Alice',
      password: 'plainTextPassword!',
      nested: {
        accessToken: 'abc.def.ghi',
        jwt: 'secret-jwt',
        authorization: 'Bearer 123',
        safe: 'ok',
      },
    });

    expect(cleaned.name).toBe('Alice');
    expect(cleaned.password).toBe('[REDACTED]');
    expect(cleaned.nested.accessToken).toBe('[REDACTED]');
    expect(cleaned.nested.jwt).toBe('[REDACTED]');
    expect(cleaned.nested.authorization).toBe('[REDACTED]');
    expect(cleaned.nested.safe).toBe('ok');
  });

  test('logAuditEvent records user association, IP, redacted payloads, and supports filtering/pagination', async () => {
    await logAuditEvent({
      req: { ip: '127.0.0.1', user: { id: adminId.toString(), name: 'Admin User', email: 'admin@example.com' } },
      action: 'CREATE',
      module: 'products',
      entityId: 'p1',
      entityName: 'Scanner',
      newValues: { name: 'Scanner', token: 'should-redact' },
      description: 'Created product Scanner',
    });

    await logAuditEvent({
      req: { ip: '127.0.0.1', user: { id: managerId.toString(), name: 'Manager User', email: 'manager@example.com' } },
      action: 'LOGIN',
      module: 'auth',
      entityId: managerId.toString(),
      entityName: 'manager@example.com',
      description: 'Manager signed in',
    });

    expect(logsStore).toHaveLength(2);
    expect(logsStore[0].newValues.token).toBe('[REDACTED]');
    expect(logsStore[0].userName).toBe('Admin User');

    const res = await request(app)
      .get('/api/audit-logs?module=products&action=CREATE&page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.logs).toHaveLength(1);
    expect(res.body.data.logs[0].entityName).toBe('Scanner');
    expect(res.body.meta).toMatchObject({ page: 1, limit: 10, total: 1 });
  });

  test('Unauthorized and non-Admin users are blocked from audit logs', async () => {
    const noAuth = await request(app).get('/api/audit-logs');
    expect(noAuth.status).toBe(401);

    const mgr = await request(app).get('/api/audit-logs').set('Authorization', `Bearer ${managerToken}`);
    expect(mgr.status).toBe(403);

    const staff = await request(app).get('/api/audit-logs').set('Authorization', `Bearer ${staffToken}`);
    expect(staff.status).toBe(403);
  });

  test('No modification or deletion API endpoints exist for audit logs', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();

    const patchRes = await request(app)
      .patch(`/api/audit-logs/${fakeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'tampered' });
    expect(patchRes.status).toBe(404);

    const delRes = await request(app)
      .delete(`/api/audit-logs/${fakeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(404);

    const postRes = await request(app)
      .post('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'FAKE' });
    expect(postRes.status).toBe(404);
  });
});

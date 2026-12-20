import { jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { ROLES } from '../src/shared/constants/index.js';

// In-memory store backing mocked Mongoose static calls while keeping real bcrypt & JWT logic
const usersStore = [];

function wrapDoc(record) {
  return {
    ...record,
    comparePassword(candidate) {
      return bcrypt.compare(candidate, this.password);
    },
    async save() {
      const idx = usersStore.findIndex((u) => u._id.toString() === this._id.toString());
      if (idx >= 0) {
        usersStore[idx] = {
          _id: this._id,
          name: this.name,
          email: this.email,
          password: this.password,
          role: this.role,
          isActive: this.isActive,
          lastLoginAt: this.lastLoginAt,
          createdAt: this.createdAt,
        };
      }
      return this;
    },
    toJSON() {
      return {
        id: this._id.toString(),
        name: this.name,
        email: this.email,
        role: this.role,
        isActive: this.isActive,
        lastLoginAt: this.lastLoginAt,
        createdAt: this.createdAt,
      };
    },
  };
}

function makeQuery(resultFn) {
  const query = {
    select() {
      return query;
    },
    sort() {
      return query;
    },
    skip() {
      return query;
    },
    limit() {
      return query;
    },
    then(resolve, reject) {
      return Promise.resolve(resultFn()).then(resolve, reject);
    },
  };
  return query;
}

describe('Authentication & RBAC', () => {
  beforeEach(() => {
    usersStore.length = 0;
    jest.spyOn(AuditLog, 'create').mockResolvedValue(null);

    jest.spyOn(User, 'countDocuments').mockImplementation(async () => usersStore.length);

    jest.spyOn(User, 'findOne').mockImplementation((filter) =>
      makeQuery(() => {
        const found = usersStore.find((u) => u.email === filter.email);
        return found ? wrapDoc(found) : null;
      })
    );

    jest.spyOn(User, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = usersStore.find((u) => u._id.toString() === String(id));
        return found ? wrapDoc(found) : null;
      })
    );

    jest.spyOn(User, 'find').mockImplementation(() =>
      makeQuery(() => usersStore.map((u) => wrapDoc(u)))
    );

    jest.spyOn(User, 'create').mockImplementation(async (data) => {
      const hashedPassword = await bcrypt.hash(data.password, 4); // fast salt for unit tests
      const record = {
        _id: new mongoose.Types.ObjectId(),
        name: data.name,
        email: data.email.toLowerCase(),
        password: hashedPassword,
        role: data.role || ROLES.STAFF,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
      };
      usersStore.push(record);
      return wrapDoc(record);
    });
  });

  test('First registered user gets admin role, password is hashed and omitted, HttpOnly cookie set', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe(ROLES.ADMIN);
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toBeTruthy();
    expect(res.headers['set-cookie']?.[0]).toMatch(/token=.*HttpOnly/i);
    expect(usersStore[0].password).not.toBe('Password123');
    expect(await bcrypt.compare('Password123', usersStore[0].password)).toBe(true);
  });

  test('Subsequent registered user defaults to staff role and rejects self-assigned role', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });

    // Attempt privilege escalation by sending `role: admin`
    const escalationRes = await request(app).post('/api/auth/register').send({
      name: 'Bob Attacker',
      email: 'bob@example.com',
      password: 'Password123',
      role: 'admin',
    });
    expect(escalationRes.status).toBe(400);

    // Valid second registration must receive `staff`
    const staffRes = await request(app).post('/api/auth/register').send({
      name: 'Bob Staff',
      email: 'bob@example.com',
      password: 'Password123',
    });
    expect(staffRes.status).toBe(201);
    expect(staffRes.body.data.user.role).toBe(ROLES.STAFF);
  });

  test('Duplicate email registration returns 409 Conflict', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Clone',
      email: 'alice@example.com',
      password: 'Password123',
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
  });

  test('Login succeeds with valid credentials and fails with invalid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword',
    });
    expect(badPass.status).toBe(401);

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.user.email).toBe('alice@example.com');
    expect(okRes.body.data.user.password).toBeUndefined();
    expect(okRes.body.data.token).toBeTruthy();
  });

  test('Protected /api/auth/me enforces authentication and handles expired tokens', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });
    const token = reg.body.data.token;

    const expiredToken = jwt.sign(
      { sub: reg.body.data.user.id, role: ROLES.ADMIN },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.message).toMatch(/expired/i);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('alice@example.com');
    expect(meRes.body.data.permissions).toContain('users:manage');
  });

  test('Logout clears the auth cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers['set-cookie']?.[0]).toMatch(/token=;/);
  });

  test('RBAC restricts user management routes to admin only', async () => {
    const adminReg = await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });
    const staffReg = await request(app).post('/api/auth/register').send({
      name: 'Bob Staff',
      email: 'bob@example.com',
      password: 'Password123',
    });

    const adminToken = adminReg.body.data.token;
    const staffToken = staffReg.body.data.token;
    const staffId = staffReg.body.data.user.id;
    const adminId = adminReg.body.data.user.id;

    // Staff cannot list users or change roles
    const staffList = await request(app)
      .get('/api/auth/users')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffList.status).toBe(403);

    const staffPromote = await request(app)
      .patch(`/api/auth/users/${staffId}/role`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ role: ROLES.ADMIN });
    expect(staffPromote.status).toBe(403);

    // Admin can list users and promote staff to manager
    const adminList = await request(app)
      .get('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.users).toHaveLength(2);

    const promoteRes = await request(app)
      .patch(`/api/auth/users/${staffId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: ROLES.MANAGER });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.user.role).toBe(ROLES.MANAGER);

    // Admin cannot remove their own admin role
    const selfDemote = await request(app)
      .patch(`/api/auth/users/${adminId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: ROLES.STAFF });
    expect(selfDemote.status).toBe(400);
  });

  test('Deactivated user cannot login or access /api/auth/me', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });
    usersStore[0].isActive = false;

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(403);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.token}`);
    expect(meRes.status).toBe(403);
  });
});

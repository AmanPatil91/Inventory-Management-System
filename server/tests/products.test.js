import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/environment.js';
import { User } from '../src/modules/auth/user.model.js';
import { Category } from '../src/modules/categories/category.model.js';
import { Product } from '../src/modules/products/product.model.js';
import { AuditLog } from '../src/modules/audit-logs/auditLog.model.js';
import { ROLES } from '../src/shared/constants/index.js';

const categoriesStore = [];
const productsStore = [];
const managerId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();

const managerToken = jwt.sign({ sub: managerId.toString(), role: ROLES.MANAGER }, env.JWT_SECRET, {
  expiresIn: '1h',
});
const staffToken = jwt.sign({ sub: staffId.toString(), role: ROLES.STAFF }, env.JWT_SECRET, {
  expiresIn: '1h',
});

function makeQuery(resultFn) {
  const query = {
    select() { return query; },
    sort() { return query; },
    skip() { return query; },
    limit() { return query; },
    populate() { return query; },
    then(resolve, reject) {
      return Promise.resolve(resultFn()).then(resolve, reject);
    },
  };
  return query;
}

function wrapCategory(rec) {
  return {
    ...rec,
    async save() {
      const idx = categoriesStore.findIndex((c) => c._id.toString() === this._id.toString());
      if (idx >= 0) {
        categoriesStore[idx] = {
          _id: this._id,
          name: this.name,
          slug: this.slug,
          description: this.description,
          isActive: this.isActive,
          createdAt: this.createdAt,
          updatedAt: new Date(),
        };
      }
      return this;
    },
    toJSON() {
      return {
        id: this._id.toString(),
        name: this.name,
        slug: this.slug,
        description: this.description,
        isActive: this.isActive,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
      };
    },
  };
}

function wrapProduct(rec) {
  return {
    ...rec,
    async populate() {
      const cat = categoriesStore.find((c) => c._id.toString() === String(this.category));
      if (cat) {
        this._populatedCategory = { id: cat._id.toString(), name: cat.name, slug: cat.slug, isActive: cat.isActive };
      }
      return this;
    },
    async save() {
      const idx = productsStore.findIndex((p) => p._id.toString() === this._id.toString());
      if (idx >= 0) {
        productsStore[idx] = {
          _id: this._id,
          name: this.name,
          sku: this.sku,
          barcode: this.barcode,
          category: this.category,
          description: this.description,
          unit: this.unit,
          purchasePrice: this.purchasePrice,
          sellingPrice: this.sellingPrice,
          taxPercentage: this.taxPercentage,
          minimumStockLevel: this.minimumStockLevel,
          imageUrl: this.imageUrl,
          isActive: this.isActive,
          currentStock: this.currentStock,
          hasTransactionHistory: this.hasTransactionHistory,
          createdAt: this.createdAt,
          updatedAt: new Date(),
        };
      }
      return this;
    },
    toJSON() {
      const cat =
        this._populatedCategory ||
        (() => {
          const found = categoriesStore.find((c) => c._id.toString() === String(this.category));
          return found ? { id: found._id.toString(), name: found.name, slug: found.slug, isActive: found.isActive } : this.category;
        })();
      return {
        id: this._id.toString(),
        name: this.name,
        sku: this.sku,
        barcode: this.barcode,
        category: cat,
        description: this.description,
        unit: this.unit,
        purchasePrice: this.purchasePrice,
        sellingPrice: this.sellingPrice,
        taxPercentage: this.taxPercentage,
        minimumStockLevel: this.minimumStockLevel,
        imageUrl: this.imageUrl,
        isActive: this.isActive,
        currentStock: this.currentStock,
        hasTransactionHistory: this.hasTransactionHistory,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
      };
    },
  };
}

function matchesFilter(doc, filter = {}) {
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or' || key === '$expr') continue;
    if (val && typeof val === 'object' && '$ne' in val) {
      if (String(doc[key]) === String(val.$ne)) return false;
      continue;
    }
    if (String(doc[key]) !== String(val)) return false;
  }
  if (filter.$or) {
    const ok = filter.$or.some((clause) => {
      const [k, cond] = Object.entries(clause)[0];
      if (cond && cond.$regex) {
        return new RegExp(cond.$regex, cond.$options || '').test(String(doc[k] || ''));
      }
      return false;
    });
    if (!ok) return false;
  }
  return true;
}

describe('Categories & Products Modules', () => {
  beforeEach(() => {
    categoriesStore.length = 0;
    productsStore.length = 0;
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

    jest.spyOn(Category, 'findOne').mockImplementation((filter) =>
      makeQuery(() => {
        const found = categoriesStore.find((c) => matchesFilter(c, filter));
        return found ? wrapCategory(found) : null;
      })
    );
    jest.spyOn(Category, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = categoriesStore.find((c) => c._id.toString() === String(id));
        return found ? wrapCategory(found) : null;
      })
    );
    jest.spyOn(Category, 'find').mockImplementation((filter) =>
      makeQuery(() => categoriesStore.filter((c) => matchesFilter(c, filter)).map(wrapCategory))
    );
    jest.spyOn(Category, 'countDocuments').mockImplementation(async (filter = {}) =>
      categoriesStore.filter((c) => matchesFilter(c, filter)).length
    );
    jest.spyOn(Category, 'create').mockImplementation(async (data) => {
      const rec = {
        _id: new mongoose.Types.ObjectId(),
        name: data.name,
        slug: data.slug,
        description: data.description || '',
        isActive: data.isActive ?? true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      categoriesStore.push(rec);
      return wrapCategory(rec);
    });
    jest.spyOn(Category, 'deleteOne').mockImplementation(async (filter) => {
      const idx = categoriesStore.findIndex((c) => c._id.toString() === String(filter._id));
      if (idx >= 0) categoriesStore.splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    });

    jest.spyOn(Product, 'findOne').mockImplementation((filter) =>
      makeQuery(() => {
        const found = productsStore.find((p) => matchesFilter(p, filter));
        return found ? wrapProduct(found) : null;
      })
    );
    jest.spyOn(Product, 'findById').mockImplementation((id) =>
      makeQuery(() => {
        const found = productsStore.find((p) => p._id.toString() === String(id));
        return found ? wrapProduct(found) : null;
      })
    );
    jest.spyOn(Product, 'find').mockImplementation((filter) =>
      makeQuery(() => productsStore.filter((p) => matchesFilter(p, filter)).map(wrapProduct))
    );
    jest.spyOn(Product, 'countDocuments').mockImplementation(async (filter = {}) =>
      productsStore.filter((p) => matchesFilter(p, filter)).length
    );
    jest.spyOn(Product, 'create').mockImplementation(async (data) => {
      const rec = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      productsStore.push(rec);
      return wrapProduct(rec);
    });
    jest.spyOn(Product, 'deleteOne').mockImplementation(async (filter) => {
      const idx = productsStore.findIndex((p) => p._id.toString() === String(filter._id));
      if (idx >= 0) productsStore.splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    });
  });

  test('Category CRUD and safe delete blocked when products exist', async () => {
    const createRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Electronics', description: 'Devices and accessories' });
    expect(createRes.status).toBe(201);
    const categoryId = createRes.body.data.category.id;

    // Duplicate category returns 409
    const dupRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'electronics' });
    expect(dupRes.status).toBe(409);

    // Update category
    const updateRes = await request(app)
      .patch(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ description: 'Updated description' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.category.description).toBe('Updated description');

    // Add a product to this category
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'USB Scanner',
        sku: 'usb-001',
        category: categoryId,
        unit: 'pcs',
        purchasePrice: 20,
        sellingPrice: 35,
      });
    expect(prodRes.status).toBe(201);

    // Deleting category with linked products must fail with 409
    const blockedDelete = await request(app)
      .delete(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(blockedDelete.status).toBe(409);

    // Delete product, then category deletion succeeds
    await request(app)
      .delete(`/api/products/${prodRes.body.data.product.id}`)
      .set('Authorization', `Bearer ${managerToken}`);

    const okDelete = await request(app)
      .delete(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(okDelete.status).toBe(200);
  });

  test('Product enforces unique SKU, unique barcode when provided, and blocks stock injection', async () => {
    const cat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Hardware' });
    const categoryId = cat.body.data.category.id;

    // Direct currentStock modification must be rejected
    const injectRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Drill',
        sku: 'DRL-1',
        category: categoryId,
        purchasePrice: 50,
        sellingPrice: 90,
        currentStock: 999,
      });
    expect(injectRes.status).toBe(400);

    // Create first product with barcode
    const p1 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Drill',
        sku: 'drl-1',
        barcode: '1234567890',
        category: categoryId,
        purchasePrice: 50,
        sellingPrice: 90,
        taxPercentage: 10,
        minimumStockLevel: 5,
      });
    expect(p1.status).toBe(201);
    expect(p1.body.data.product.sku).toBe('DRL-1');
    expect(p1.body.data.product.currentStock).toBe(0);
    expect(p1.body.data.product.stockStatus).toBe('out_of_stock');

    // Duplicate SKU -> 409
    const dupSku = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Drill Copy',
        sku: 'DRL-1',
        category: categoryId,
        purchasePrice: 50,
        sellingPrice: 90,
      });
    expect(dupSku.status).toBe(409);

    // Duplicate barcode -> 409
    const dupBarcode = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Hammer',
        sku: 'HMR-1',
        barcode: '1234567890',
        category: categoryId,
        purchasePrice: 10,
        sellingPrice: 20,
      });
    expect(dupBarcode.status).toBe(409);

    // Multiple products WITHOUT barcode are allowed
    const noBc1 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Nail Box', sku: 'NL-1', category: categoryId, purchasePrice: 5, sellingPrice: 9 });
    const noBc2 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Screw Box', sku: 'SC-1', category: categoryId, purchasePrice: 6, sellingPrice: 11 });
    expect(noBc1.status).toBe(201);
    expect(noBc2.status).toBe(201);
  });

  test('Product with transaction history is deactivated instead of physically deleted', async () => {
    const cat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Consumables' });
    const categoryId = cat.body.data.category.id;

    const p = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Thermal Paper Roll',
        sku: 'TPR-01',
        category: categoryId,
        purchasePrice: 2,
        sellingPrice: 4,
      });
    const productId = p.body.data.product.id;

    // Simulate historical transaction record
    productsStore[0].hasTransactionHistory = true;

    const delRes = await request(app)
      .delete(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.data.action).toBe('deactivated');
    expect(delRes.body.data.product.isActive).toBe(false);
    expect(productsStore).toHaveLength(1);
  });

  test('RBAC allows staff to view products/categories but blocks creating/editing/deleting', async () => {
    const listCat = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(listCat.status).toBe(200);

    const createCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Blocked Category' });
    expect(createCat.status).toBe(403);

    const listProd = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(listProd.status).toBe(200);

    const createProd = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Blocked Product',
        sku: 'BLK-1',
        category: new mongoose.Types.ObjectId().toString(),
        purchasePrice: 1,
        sellingPrice: 2,
      });
    expect(createProd.status).toBe(403);
  });
});

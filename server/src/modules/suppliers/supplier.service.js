import mongoose from 'mongoose';
import { ApiError } from '../../shared/utils/ApiError.js';
import { Supplier } from './supplier.model.js';

function sanitize(doc) {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  return plain;
}

export async function createSupplier(payload) {
  const opening = Number(payload.openingPayableBalance || 0);
  const supplier = await Supplier.create({
    ...payload,
    openingPayableBalance: opening,
    outstandingPayableBalance: opening,
    hasTransactionHistory: false,
  });
  return sanitize(supplier);
}

export async function listSuppliers({ page = 1, limit = 20, search = '', status = 'all' } = {}) {
  const filter = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { companyName: { $regex: escaped, $options: 'i' } },
      { phone: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
      { gstin: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (status === 'active') filter.isActive = true;
  else if (status === 'inactive') filter.isActive = false;

  const skip = (page - 1) * limit;
  const [suppliers, total] = await Promise.all([
    Supplier.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Supplier.countDocuments(filter),
  ]);

  return {
    suppliers: suppliers.map(sanitize),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getSupplierById(id) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }

  let purchaseHistory = [];
  if (mongoose.models.Purchase) {
    purchaseHistory = await mongoose.models.Purchase.find({ supplier: supplier._id })
      .sort({ createdAt: -1 })
      .limit(50);
  }

  return {
    supplier: sanitize(supplier),
    purchaseHistory,
  };
}

export async function updateSupplier(id, updates) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }

  for (const field of ['name', 'companyName', 'phone', 'email', 'address', 'gstin', 'notes', 'isActive']) {
    if (updates[field] !== undefined) {
      supplier[field] = updates[field];
    }
  }
  await supplier.save();
  return sanitize(supplier);
}

export async function updateSupplierStatus(id, isActive) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }
  supplier.isActive = isActive;
  await supplier.save();
  return sanitize(supplier);
}

export async function deleteOrDeactivateSupplier(id) {
  const supplier = await Supplier.findById(id);
  if (!supplier) {
    throw ApiError.notFound('Supplier not found');
  }

  if (supplier.hasTransactionHistory || supplier.outstandingPayableBalance > 0) {
    supplier.isActive = false;
    await supplier.save();
    return {
      action: 'deactivated',
      supplier: sanitize(supplier),
      message: 'Supplier has transaction history or an outstanding balance and was deactivated instead of deleted.',
    };
  }

  await Supplier.deleteOne({ _id: supplier._id });
  return {
    action: 'deleted',
    supplier: sanitize(supplier),
    message: 'Supplier deleted successfully.',
  };
}

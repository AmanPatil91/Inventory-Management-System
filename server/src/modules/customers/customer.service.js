import mongoose from 'mongoose';
import { ApiError } from '../../shared/utils/ApiError.js';
import { Customer } from './customer.model.js';

function sanitize(doc) {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  return plain;
}

export async function createCustomer(payload) {
  const opening = Number(payload.openingReceivableBalance || 0);
  const customer = await Customer.create({
    ...payload,
    openingReceivableBalance: opening,
    outstandingReceivableBalance: opening,
    hasTransactionHistory: false,
  });
  return sanitize(customer);
}

export async function listCustomers({ page = 1, limit = 20, search = '', status = 'all' } = {}) {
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
  const [customers, total] = await Promise.all([
    Customer.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Customer.countDocuments(filter),
  ]);

  return {
    customers: customers.map(sanitize),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getCustomerById(id) {
  const customer = await Customer.findById(id);
  if (!customer) {
    throw ApiError.notFound('Customer not found');
  }

  let salesHistory = [];
  if (mongoose.models.Sale) {
    salesHistory = await mongoose.models.Sale.find({ customer: customer._id })
      .sort({ createdAt: -1 })
      .limit(50);
  }

  return {
    customer: sanitize(customer),
    salesHistory,
  };
}

export async function updateCustomer(id, updates) {
  const customer = await Customer.findById(id);
  if (!customer) {
    throw ApiError.notFound('Customer not found');
  }

  for (const field of ['name', 'companyName', 'phone', 'email', 'address', 'gstin', 'notes', 'isActive']) {
    if (updates[field] !== undefined) {
      customer[field] = updates[field];
    }
  }
  await customer.save();
  return sanitize(customer);
}

export async function updateCustomerStatus(id, isActive) {
  const customer = await Customer.findById(id);
  if (!customer) {
    throw ApiError.notFound('Customer not found');
  }
  customer.isActive = isActive;
  await customer.save();
  return sanitize(customer);
}

export async function deleteOrDeactivateCustomer(id) {
  const customer = await Customer.findById(id);
  if (!customer) {
    throw ApiError.notFound('Customer not found');
  }

  if (customer.hasTransactionHistory || customer.outstandingReceivableBalance > 0) {
    customer.isActive = false;
    await customer.save();
    return {
      action: 'deactivated',
      customer: sanitize(customer),
      message: 'Customer has transaction history or an outstanding balance and was deactivated instead of deleted.',
    };
  }

  await Customer.deleteOne({ _id: customer._id });
  return {
    action: 'deleted',
    customer: sanitize(customer),
    message: 'Customer deleted successfully.',
  };
}

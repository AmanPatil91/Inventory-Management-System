import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../../shared/utils/ApiError.js';
import { calcLineTotals, calcDocumentTotals, toCents, fromCents, computePaymentStatus } from '../../shared/utils/money.js';
import { Product } from '../products/product.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { receivePurchaseStock, returnPurchaseStock } from '../inventory/inventory.service.js';
import { Purchase } from './purchase.model.js';

function sanitize(doc) {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  return plain;
}

function generatePurchaseNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PO-${datePart}-${rand}`;
}

async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function buildCalculatedItems(itemsInput, session = null) {
  const items = [];
  const lineCalcs = [];

  for (const input of itemsInput) {
    const query = Product.findById(input.product);
    if (session && typeof query.session === 'function') query.session(session);
    const product = await query;
    if (!product) {
      throw ApiError.badRequest(`Product not found: ${input.product}`);
    }

    const calc = calcLineTotals({
      quantity: input.quantity,
      rate: input.purchaseRate,
      discount: input.discount ?? 0,
      taxPercentage: input.taxPercentage ?? product.taxPercentage ?? 0,
    });

    items.push({
      product: product._id,
      sku: product.sku,
      name: product.name,
      unit: product.unit || 'pcs',
      quantity: input.quantity,
      purchaseRate: fromCents(toCents(input.purchaseRate)),
      discount: calc.discount,
      taxPercentage: input.taxPercentage ?? product.taxPercentage ?? 0,
      taxAmount: calc.taxAmount,
      lineSubtotal: calc.lineSubtotal,
      lineTotal: calc.lineTotal,
    });
    lineCalcs.push(calc);
  }

  return { items, totals: calcDocumentTotals(lineCalcs) };
}

export async function createPurchaseDraft(payload, userId) {
  const supplier = await Supplier.findById(payload.supplier);
  if (!supplier) {
    throw ApiError.badRequest('Selected supplier does not exist');
  }

  const { items, totals } = await buildCalculatedItems(payload.items);

  // Draft purchase: does NOT modify inventory or supplier payable balance.
  const purchase = await Purchase.create({
    purchaseNumber: generatePurchaseNumber(),
    supplier: supplier._id,
    purchaseDate: payload.purchaseDate ? new Date(payload.purchaseDate) : new Date(),
    items,
    subtotal: totals.subtotal,
    totalDiscount: totals.totalDiscount,
    totalTax: totals.totalTax,
    grandTotal: totals.grandTotal,
    paidAmount: 0,
    dueAmount: totals.grandTotal,
    paymentStatus: 'unpaid',
    status: 'draft',
    payments: [],
    notes: payload.notes || '',
    createdBy: userId,
  });

  if (typeof purchase.populate === 'function') {
    await purchase.populate('supplier', 'name companyName');
  }
  return sanitize(purchase);
}

export async function updatePurchaseDraft(id, updates) {
  const purchase = await Purchase.findById(id);
  if (!purchase) throw ApiError.notFound('Purchase not found');
  if (purchase.status !== 'draft') {
    throw ApiError.conflict(`Only draft purchases can be edited (current status: ${purchase.status})`);
  }

  if (updates.supplier) {
    const supplier = await Supplier.findById(updates.supplier);
    if (!supplier) throw ApiError.badRequest('Selected supplier does not exist');
    purchase.supplier = supplier._id;
  }

  if (updates.purchaseDate) purchase.purchaseDate = new Date(updates.purchaseDate);
  if (updates.notes !== undefined) purchase.notes = updates.notes;

  if (updates.items) {
    const { items, totals } = await buildCalculatedItems(updates.items);
    purchase.items = items;
    purchase.subtotal = totals.subtotal;
    purchase.totalDiscount = totals.totalDiscount;
    purchase.totalTax = totals.totalTax;
    purchase.grandTotal = totals.grandTotal;
    purchase.dueAmount = totals.grandTotal;
  }

  await purchase.save();
  if (typeof purchase.populate === 'function') {
    await purchase.populate('supplier', 'name companyName');
  }
  return sanitize(purchase);
}

export async function receivePurchase(id, userId) {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(id).session(session);
    if (!purchase) throw ApiError.notFound('Purchase not found');
    if (purchase.status !== 'draft') {
      throw ApiError.conflict(`Purchase cannot be received (current status: ${purchase.status})`);
    }

    for (const item of purchase.items) {
      await receivePurchaseStock({
        productId: item.product,
        quantity: item.quantity,
        purchaseId: purchase.purchaseNumber,
        performedBy: userId,
        reason: `Purchase received (${purchase.purchaseNumber})`,
        session,
      });
    }

    purchase.status = 'received';
    purchase.receivedAt = new Date();
    purchase.receivedBy = userId;
    await purchase.save({ session });

    // Update supplier outstanding payable balance atomically
    await Supplier.updateOne(
      { _id: purchase.supplier },
      {
        $inc: { outstandingPayableBalance: purchase.grandTotal },
        $set: { hasTransactionHistory: true },
      },
      { session }
    );

    return sanitize(purchase);
  });
}

export async function recordSupplierPayment(id, { amount, method, reference, notes }, userId) {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(id).session(session);
    if (!purchase) throw ApiError.notFound('Purchase not found');
    if (purchase.status !== 'received') {
      throw ApiError.conflict('Payments can only be recorded on received purchases');
    }

    const amountCents = toCents(amount);
    const dueCents = toCents(purchase.dueAmount);
    if (amountCents <= 0) throw ApiError.badRequest('Payment amount must be greater than zero');
    if (amountCents > dueCents) {
      throw ApiError.badRequest(`Payment exceeds due amount (${fromCents(dueCents).toFixed(2)})`);
    }

    const paidCents = toCents(purchase.paidAmount) + amountCents;
    const grandTotalCents = toCents(purchase.grandTotal);
    const nextDueCents = grandTotalCents - paidCents;

    purchase.payments.push({
      amount: fromCents(amountCents),
      method: method || 'bank_transfer',
      reference: reference || '',
      notes: notes || '',
      paidAt: new Date(),
      recordedBy: userId,
    });
    purchase.paidAmount = fromCents(paidCents);
    purchase.dueAmount = fromCents(nextDueCents);
    purchase.paymentStatus = computePaymentStatus(paidCents, grandTotalCents);
    await purchase.save({ session });

    await Supplier.updateOne(
      { _id: purchase.supplier },
      {
        $inc: { outstandingPayableBalance: -fromCents(amountCents) },
        $set: { hasTransactionHistory: true },
      },
      { session }
    );

    return sanitize(purchase);
  });
}

export async function cancelPurchase(id, { reason }, userId) {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(id).session(session);
    if (!purchase) throw ApiError.notFound('Purchase not found');
    if (purchase.status === 'cancelled') {
      throw ApiError.conflict('Purchase is already cancelled');
    }

    if (purchase.status === 'received') {
      for (const item of purchase.items) {
        await returnPurchaseStock({
          productId: item.product,
          quantity: item.quantity,
          purchaseId: purchase.purchaseNumber,
          performedBy: userId,
          reason: `Purchase cancelled (${purchase.purchaseNumber}): ${reason}`,
          session,
        });
      }

      const unpaidReversal = fromCents(toCents(purchase.dueAmount));
      if (unpaidReversal > 0) {
        await Supplier.updateOne(
          { _id: purchase.supplier },
          { $inc: { outstandingPayableBalance: -unpaidReversal } },
          { session }
        );
      }
    }

    purchase.status = 'cancelled';
    purchase.cancelledAt = new Date();
    purchase.cancelledBy = userId;
    purchase.cancellationReason = reason;
    await purchase.save({ session });

    return sanitize(purchase);
  });
}

export async function listPurchases({ page = 1, limit = 20, search = '', status = 'all', paymentStatus = 'all', supplier } = {}) {
  const filter = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.purchaseNumber = { $regex: escaped, $options: 'i' };
  }
  if (status && status !== 'all') filter.status = status;
  if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;
  if (supplier) filter.supplier = supplier;

  const skip = (page - 1) * limit;
  const [purchases, total] = await Promise.all([
    Purchase.find(filter)
      .populate('supplier', 'name companyName')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Purchase.countDocuments(filter),
  ]);

  return {
    purchases: purchases.map(sanitize),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getPurchaseById(id) {
  const purchase = await Purchase.findById(id)
    .populate('supplier', 'name companyName phone email')
    .populate('createdBy', 'name email')
    .populate('receivedBy', 'name email')
    .populate('cancelledBy', 'name email');
  if (!purchase) throw ApiError.notFound('Purchase not found');
  return sanitize(purchase);
}

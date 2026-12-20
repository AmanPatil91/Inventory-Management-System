import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../../shared/utils/ApiError.js';
import { calcLineTotals, calcDocumentTotals, toCents, fromCents, computePaymentStatus } from '../../shared/utils/money.js';
import { Product } from '../products/product.model.js';
import { Customer } from '../customers/customer.model.js';
import { completeSaleStock, returnSaleStock } from '../inventory/inventory.service.js';
import { Sale } from './sale.model.js';

function sanitize(doc) {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  return plain;
}

export function generateInvoiceNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `INV-${datePart}-${rand}`;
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
      rate: input.sellingPrice,
      discount: input.discount ?? 0,
      taxPercentage: input.taxPercentage ?? product.taxPercentage ?? 0,
    });

    items.push({
      product: product._id,
      sku: product.sku,
      name: product.name,
      unit: product.unit || 'pcs',
      quantity: input.quantity,
      sellingPrice: fromCents(toCents(input.sellingPrice)),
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

export async function createSaleDraft(payload, userId) {
  const customer = await Customer.findById(payload.customer);
  if (!customer) throw ApiError.badRequest('Selected customer does not exist');

  const { items, totals } = await buildCalculatedItems(payload.items);

  // Draft sale: MUST NOT affect inventory or customer balance.
  const sale = await Sale.create({
    invoiceNumber: generateInvoiceNumber(),
    customer: customer._id,
    invoiceDate: payload.invoiceDate ? new Date(payload.invoiceDate) : new Date(),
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

  if (typeof sale.populate === 'function') {
    await sale.populate('customer', 'name companyName');
  }
  return sanitize(sale);
}

export async function updateSaleDraft(id, updates) {
  const sale = await Sale.findById(id);
  if (!sale) throw ApiError.notFound('Invoice not found');
  if (sale.status !== 'draft') {
    throw ApiError.conflict(`Only draft invoices can be edited (current status: ${sale.status})`);
  }

  if (updates.customer) {
    const customer = await Customer.findById(updates.customer);
    if (!customer) throw ApiError.badRequest('Selected customer does not exist');
    sale.customer = customer._id;
  }

  if (updates.invoiceDate) sale.invoiceDate = new Date(updates.invoiceDate);
  if (updates.notes !== undefined) sale.notes = updates.notes;

  if (updates.items) {
    const { items, totals } = await buildCalculatedItems(updates.items);
    sale.items = items;
    sale.subtotal = totals.subtotal;
    sale.totalDiscount = totals.totalDiscount;
    sale.totalTax = totals.totalTax;
    sale.grandTotal = totals.grandTotal;
    sale.dueAmount = totals.grandTotal;
  }

  await sale.save();
  if (typeof sale.populate === 'function') {
    await sale.populate('customer', 'name companyName');
  }
  return sanitize(sale);
}

export async function completeSale(id, userId) {
  return runInTransaction(async (session) => {
    const sale = await Sale.findById(id).session(session);
    if (!sale) throw ApiError.notFound('Invoice not found');
    if (sale.status !== 'draft') {
      throw ApiError.conflict(`Invoice cannot be completed (current status: ${sale.status})`);
    }

    // Decrement stock atomically via Inventory Engine; throws 409 on insufficient stock
    for (const item of sale.items) {
      await completeSaleStock({
        productId: item.product,
        quantity: item.quantity,
        saleId: sale.invoiceNumber,
        performedBy: userId,
        reason: `Sale completed (${sale.invoiceNumber})`,
        session,
      });
    }

    sale.status = 'completed';
    sale.completedAt = new Date();
    sale.completedBy = userId;
    await sale.save({ session });

    // Increment customer outstanding receivable balance
    await Customer.updateOne(
      { _id: sale.customer },
      {
        $inc: { outstandingReceivableBalance: sale.grandTotal },
        $set: { hasTransactionHistory: true },
      },
      { session }
    );

    return sanitize(sale);
  });
}

export async function recordCustomerPayment(id, { amount, method, reference, notes }, userId) {
  return runInTransaction(async (session) => {
    const sale = await Sale.findById(id).session(session);
    if (!sale) throw ApiError.notFound('Invoice not found');
    if (sale.status !== 'completed') {
      throw ApiError.conflict('Payments can only be recorded on completed invoices');
    }

    const amountCents = toCents(amount);
    const dueCents = toCents(sale.dueAmount);
    if (amountCents <= 0) throw ApiError.badRequest('Payment amount must be greater than zero');
    if (amountCents > dueCents) {
      throw ApiError.badRequest(`Payment exceeds due amount (${fromCents(dueCents).toFixed(2)})`);
    }

    const paidCents = toCents(sale.paidAmount) + amountCents;
    const grandTotalCents = toCents(sale.grandTotal);
    const nextDueCents = grandTotalCents - paidCents;

    sale.payments.push({
      amount: fromCents(amountCents),
      method: method || 'cash',
      reference: reference || '',
      notes: notes || '',
      paidAt: new Date(),
      recordedBy: userId,
    });
    sale.paidAmount = fromCents(paidCents);
    sale.dueAmount = fromCents(nextDueCents);
    sale.paymentStatus = computePaymentStatus(paidCents, grandTotalCents);
    await sale.save({ session });

    await Customer.updateOne(
      { _id: sale.customer },
      {
        $inc: { outstandingReceivableBalance: -fromCents(amountCents) },
        $set: { hasTransactionHistory: true },
      },
      { session }
    );

    return sanitize(sale);
  });
}

export async function cancelSale(id, { reason }, userId) {
  return runInTransaction(async (session) => {
    const sale = await Sale.findById(id).session(session);
    if (!sale) throw ApiError.notFound('Invoice not found');
    if (sale.status === 'cancelled') {
      throw ApiError.conflict('Invoice is already cancelled');
    }

    if (sale.status === 'completed') {
      for (const item of sale.items) {
        await returnSaleStock({
          productId: item.product,
          quantity: item.quantity,
          saleId: sale.invoiceNumber,
          performedBy: userId,
          reason: `Sale cancelled (${sale.invoiceNumber}): ${reason}`,
          session,
        });
      }

      const unpaidReversal = fromCents(toCents(sale.dueAmount));
      if (unpaidReversal > 0) {
        await Customer.updateOne(
          { _id: sale.customer },
          { $inc: { outstandingReceivableBalance: -unpaidReversal } },
          { session }
        );
      }
    }

    sale.status = 'cancelled';
    sale.cancelledAt = new Date();
    sale.cancelledBy = userId;
    sale.cancellationReason = reason;
    await sale.save({ session });

    return sanitize(sale);
  });
}

export async function listSales({ page = 1, limit = 20, search = '', status = 'all', paymentStatus = 'all', customer } = {}) {
  const filter = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.invoiceNumber = { $regex: escaped, $options: 'i' };
  }
  if (status && status !== 'all') filter.status = status;
  if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;
  if (customer) filter.customer = customer;

  const skip = (page - 1) * limit;
  const [sales, total] = await Promise.all([
    Sale.find(filter)
      .populate('customer', 'name companyName')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Sale.countDocuments(filter),
  ]);

  return {
    sales: sales.map(sanitize),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getSaleById(id) {
  const sale = await Sale.findById(id)
    .populate('customer', 'name companyName phone email address gstin')
    .populate('createdBy', 'name email')
    .populate('completedBy', 'name email')
    .populate('cancelledBy', 'name email');
  if (!sale) throw ApiError.notFound('Invoice not found');
  return sanitize(sale);
}

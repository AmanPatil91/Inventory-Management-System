import mongoose from 'mongoose';
import { ApiError } from '../../shared/utils/ApiError.js';
import { Product, computeStockStatus } from '../products/product.model.js';
import { Inventory } from './inventory.model.js';
import {
  StockMovement,
  MOVEMENT_DIRECTIONS,
  MOVEMENT_TYPES,
} from './stockMovement.model.js';

function sanitizeMovement(doc) {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  return plain;
}

function sanitizeInventory(doc) {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  return plain;
}

async function runInTransaction(externalSession, work) {
  if (externalSession) {
    return work(externalSession);
  }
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

/**
 * Core atomic transactional stock-changing engine.
 * ALL stock mutations across the entire system MUST go through this function.
 */
export async function applyStockMovement({
  productId,
  quantity,
  movementType,
  direction,
  referenceType = 'manual',
  referenceId = null,
  performedBy,
  reason,
  reversedMovement = null,
  session: externalSession = null,
}) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw ApiError.badRequest('Quantity must be a positive number greater than zero');
  }
  if (!Object.values(MOVEMENT_TYPES).includes(movementType)) {
    throw ApiError.badRequest(`Invalid movement type: ${movementType}`);
  }
  if (!Object.values(MOVEMENT_DIRECTIONS).includes(direction)) {
    throw ApiError.badRequest(`Invalid movement direction: ${direction}`);
  }
  if (!performedBy) {
    throw ApiError.unauthorized('Responsible user is required for stock operations');
  }
  if (!reason || reason.trim().length < 3) {
    throw ApiError.badRequest('A reason (at least 3 characters) is required for stock operations');
  }

  return runInTransaction(externalSession, async (session) => {
    const product = await Product.findById(productId).session(session);
    if (!product) {
      throw ApiError.notFound('Product not found');
    }

    const now = new Date();
    let updatedInventory;
    let previousStock;
    let newStock;

    if (direction === MOVEMENT_DIRECTIONS.IN) {
      // Atomic upsert + increment for stock increase
      updatedInventory = await Inventory.findOneAndUpdate(
        { product: productId },
        {
          $inc: { quantity },
          $set: { lastMovementAt: now, lastUpdatedBy: performedBy },
        },
        { upsert: true, new: true, session, setDefaultsOnInsert: true }
      );
      newStock = updatedInventory.quantity;
      previousStock = newStock - quantity;
    } else {
      // Atomic conditional update: ONLY succeeds if current quantity >= requested decrease
      updatedInventory = await Inventory.findOneAndUpdate(
        { product: productId, quantity: { $gte: quantity } },
        {
          $inc: { quantity: -quantity },
          $set: { lastMovementAt: now, lastUpdatedBy: performedBy },
        },
        { new: true, session }
      );

      if (!updatedInventory) {
        const currentInv = await Inventory.findOne({ product: productId }).session(session);
        const available = currentInv ? currentInv.quantity : 0;
        throw ApiError.conflict(
          `Insufficient stock for "${product.name}". Available: ${available}, requested: ${quantity}.`
        );
      }
      newStock = updatedInventory.quantity;
      previousStock = newStock + quantity;
    }

    // Keep Product.currentStock and hasTransactionHistory strictly synced inside the same transaction
    await Product.updateOne(
      { _id: productId },
      { $set: { currentStock: newStock, hasTransactionHistory: true } },
      { session }
    );

    const [movement] = await StockMovement.create(
      [
        {
          product: productId,
          quantity,
          direction,
          movementType,
          previousStock,
          newStock,
          referenceType,
          referenceId: referenceId ? String(referenceId) : null,
          reversedMovement,
          performedBy,
          reason: reason.trim(),
          timestamp: now,
        },
      ],
      { session }
    );

    return {
      inventory: sanitizeInventory(updatedInventory),
      movement: sanitizeMovement(movement),
    };
  });
}

export async function recordOpeningStock({ productId, quantity, reason, performedBy, session }) {
  return applyStockMovement({
    productId,
    quantity,
    movementType: MOVEMENT_TYPES.OPENING_STOCK,
    direction: MOVEMENT_DIRECTIONS.IN,
    referenceType: 'opening',
    performedBy,
    reason: reason || 'Opening stock entry',
    session,
  });
}

export async function adjustStock({ productId, quantity, type, reason, performedBy }) {
  const direction =
    type === MOVEMENT_TYPES.MANUAL_INCREASE ? MOVEMENT_DIRECTIONS.IN : MOVEMENT_DIRECTIONS.OUT;

  return applyStockMovement({
    productId,
    quantity,
    movementType: type,
    direction,
    referenceType: 'manual',
    performedBy,
    reason,
  });
}

/**
 * Reverses an existing movement by appending a new counter-movement.
 * Original movement records are never mutated or deleted.
 */
export async function reverseMovement({ movementId, reason, performedBy }) {
  const original = await StockMovement.findById(movementId);
  if (!original) {
    throw ApiError.notFound('Stock movement not found');
  }

  if (original.movementType === MOVEMENT_TYPES.ADJUSTMENT_REVERSAL) {
    throw ApiError.badRequest('Cannot reverse an adjustment reversal movement');
  }

  const existingReversal = await StockMovement.findOne({ reversedMovement: original._id });
  if (existingReversal) {
    throw ApiError.conflict('This stock movement has already been reversed');
  }

  const reverseDirection =
    original.direction === MOVEMENT_DIRECTIONS.IN ? MOVEMENT_DIRECTIONS.OUT : MOVEMENT_DIRECTIONS.IN;

  return applyStockMovement({
    productId: original.product,
    quantity: original.quantity,
    movementType: MOVEMENT_TYPES.ADJUSTMENT_REVERSAL,
    direction: reverseDirection,
    referenceType: 'reversal',
    referenceId: original._id.toString(),
    reversedMovement: original._id,
    performedBy,
    reason: reason.trim(),
  });
}

// Reusable domain hooks for future Purchases & Sales modules
export async function receivePurchaseStock({ productId, quantity, purchaseId, performedBy, reason, session }) {
  return applyStockMovement({
    productId,
    quantity,
    movementType: MOVEMENT_TYPES.PURCHASE_RECEIVED,
    direction: MOVEMENT_DIRECTIONS.IN,
    referenceType: 'purchase',
    referenceId: purchaseId,
    performedBy,
    reason: reason || `Purchase received (${purchaseId})`,
    session,
  });
}

export async function completeSaleStock({ productId, quantity, saleId, performedBy, reason, session }) {
  return applyStockMovement({
    productId,
    quantity,
    movementType: MOVEMENT_TYPES.SALE_COMPLETED,
    direction: MOVEMENT_DIRECTIONS.OUT,
    referenceType: 'sale',
    referenceId: saleId,
    performedBy,
    reason: reason || `Sale completed (${saleId})`,
    session,
  });
}

export async function returnPurchaseStock({ productId, quantity, purchaseId, performedBy, reason, session }) {
  return applyStockMovement({
    productId,
    quantity,
    movementType: MOVEMENT_TYPES.PURCHASE_RETURN,
    direction: MOVEMENT_DIRECTIONS.OUT,
    referenceType: 'purchase_return',
    referenceId: purchaseId,
    performedBy,
    reason: reason || `Purchase return (${purchaseId})`,
    session,
  });
}

export async function returnSaleStock({ productId, quantity, saleId, performedBy, reason, session }) {
  return applyStockMovement({
    productId,
    quantity,
    movementType: MOVEMENT_TYPES.SALES_RETURN,
    direction: MOVEMENT_DIRECTIONS.IN,
    referenceType: 'sales_return',
    referenceId: saleId,
    performedBy,
    reason: reason || `Sales return (${saleId})`,
    session,
  });
}

export async function getStockSummary() {
  const products = await Product.find({ isActive: true }).select(
    'currentStock minimumStockLevel purchasePrice sellingPrice'
  );

  let totalUnits = 0;
  let totalValuation = 0;
  let retailValuation = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const p of products) {
    const qty = Number(p.currentStock || 0);
    totalUnits += qty;
    totalValuation += qty * Number(p.purchasePrice || 0);
    retailValuation += qty * Number(p.sellingPrice || 0);

    const status = computeStockStatus(qty, p.minimumStockLevel || 0);
    if (status === 'out_of_stock') outOfStockCount += 1;
    else if (status === 'low_stock') lowStockCount += 1;
    else inStockCount += 1;
  }

  return {
    totalProducts: products.length,
    totalUnits,
    totalValuation: Math.round(totalValuation * 100) / 100,
    retailValuation: Math.round(retailValuation * 100) / 100,
    inStockCount,
    lowStockCount,
    outOfStockCount,
  };
}

export async function listStock({ page = 1, limit = 20, search = '', category, stockStatus } = {}) {
  const filter = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { sku: { $regex: escaped, $options: 'i' } },
      { barcode: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (category) filter.category = category;
  if (stockStatus === 'out_of_stock') {
    filter.currentStock = { $lte: 0 };
  } else if (stockStatus === 'low_stock') {
    filter.$expr = {
      $and: [{ $gt: ['$currentStock', 0] }, { $lte: ['$currentStock', '$minimumStockLevel'] }],
    };
  } else if (stockStatus === 'in_stock') {
    filter.$expr = { $gt: ['$currentStock', '$minimumStockLevel'] };
  }

  const skip = (page - 1) * limit;
  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  return {
    items: products.map((p) => {
      const plain = typeof p.toJSON === 'function' ? p.toJSON() : { ...p };
      const qty = Number(plain.currentStock || 0);
      return {
        ...plain,
        stockStatus: computeStockStatus(qty, plain.minimumStockLevel || 0),
        stockValue: Math.round(qty * Number(plain.purchasePrice || 0) * 100) / 100,
      };
    }),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function listLowStock({ page = 1, limit = 20 } = {}) {
  const filter = {
    isActive: true,
    $expr: { $lte: ['$currentStock', '$minimumStockLevel'] },
  };
  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort({ currentStock: 1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  return {
    items: products.map((p) => {
      const plain = typeof p.toJSON === 'function' ? p.toJSON() : { ...p };
      return {
        ...plain,
        stockStatus: computeStockStatus(plain.currentStock || 0, plain.minimumStockLevel || 0),
      };
    }),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getProductStock(productId) {
  const product = await Product.findById(productId).populate('category', 'name slug');
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const [inventory, movements] = await Promise.all([
    Inventory.findOne({ product: productId }),
    StockMovement.find({ product: productId })
      .populate('performedBy', 'name email role')
      .sort({ timestamp: -1 })
      .limit(25),
  ]);

  const plainProduct = typeof product.toJSON === 'function' ? product.toJSON() : { ...product };
  const quantity = inventory ? inventory.quantity : Number(plainProduct.currentStock || 0);

  return {
    product: {
      ...plainProduct,
      currentStock: quantity,
      stockStatus: computeStockStatus(quantity, plainProduct.minimumStockLevel || 0),
      stockValue: Math.round(quantity * Number(plainProduct.purchasePrice || 0) * 100) / 100,
    },
    inventory: inventory ? sanitizeInventory(inventory) : { product: productId, quantity },
    movements: movements.map(sanitizeMovement),
  };
}

export async function listMovements({
  page = 1,
  limit = 20,
  productId,
  movementType,
  performedBy,
  startDate,
  endDate,
} = {}) {
  const filter = {};
  if (productId) filter.product = productId;
  if (movementType) filter.movementType = movementType;
  if (performedBy) filter.performedBy = performedBy;
  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) filter.timestamp.$gte = new Date(startDate);
    if (endDate) filter.timestamp.$lte = new Date(endDate);
  }

  const skip = (page - 1) * limit;
  const [movements, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('product', 'name sku unit')
      .populate('performedBy', 'name email role')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit),
    StockMovement.countDocuments(filter),
  ]);

  const reversalDocs = await StockMovement.find({
    reversedMovement: { $in: movements.map((m) => m._id) },
  }).select('reversedMovement');
  const reversedIds = new Set(reversalDocs.map((r) => String(r.reversedMovement)));

  return {
    movements: movements.map((m) => ({
      ...sanitizeMovement(m),
      isReversed: reversedIds.has(String(m._id)),
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

import { ApiError } from '../../shared/utils/ApiError.js';
import { Category } from '../categories/category.model.js';
import { Product, computeStockStatus } from './product.model.js';

function sanitizeProduct(product) {
  const plain = typeof product.toJSON === 'function' ? product.toJSON() : { ...product };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  plain.stockStatus = computeStockStatus(plain.currentStock, plain.minimumStockLevel);
  return plain;
}

const SORT_MAP = {
  name: { name: 1 },
  '-name': { name: -1 },
  sku: { sku: 1 },
  '-sku': { sku: -1 },
  sellingPrice: { sellingPrice: 1 },
  '-sellingPrice': { sellingPrice: -1 },
  createdAt: { createdAt: 1 },
  '-createdAt': { createdAt: -1 },
};

async function assertCategoryExists(categoryId) {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw ApiError.badRequest('Selected category does not exist');
  }
  return category;
}

async function assertSkuUnique(sku, excludeId = null) {
  const filter = { sku: sku.toUpperCase() };
  if (excludeId) filter._id = { $ne: excludeId };
  const existing = await Product.findOne(filter);
  if (existing) {
    throw ApiError.conflict(`A product with SKU "${sku.toUpperCase()}" already exists`);
  }
}

async function assertBarcodeUnique(barcode, excludeId = null) {
  if (!barcode) return;
  const filter = { barcode };
  if (excludeId) filter._id = { $ne: excludeId };
  const existing = await Product.findOne(filter);
  if (existing) {
    throw ApiError.conflict(`A product with barcode "${barcode}" already exists`);
  }
}

export async function createProduct(payload) {
  await assertCategoryExists(payload.category);
  await assertSkuUnique(payload.sku);
  await assertBarcodeUnique(payload.barcode);

  const product = await Product.create({
    name: payload.name,
    sku: payload.sku.toUpperCase(),
    barcode: payload.barcode || undefined,
    category: payload.category,
    description: payload.description ?? '',
    unit: payload.unit ?? 'pcs',
    purchasePrice: payload.purchasePrice,
    sellingPrice: payload.sellingPrice,
    taxPercentage: payload.taxPercentage ?? 0,
    minimumStockLevel: payload.minimumStockLevel ?? 0,
    imageUrl: payload.imageUrl ?? '',
    isActive: payload.isActive ?? true,
    // Always initialized to 0 / false; stock changes only via Inventory module
    currentStock: 0,
    hasTransactionHistory: false,
  });

  if (typeof product.populate === 'function') {
    await product.populate('category', 'name slug isActive');
  }

  return sanitizeProduct(product);
}

export async function listProducts({
  page = 1,
  limit = 20,
  search = '',
  category,
  stockStatus,
  status = 'all',
  sort = '-createdAt',
} = {}) {
  const filter = {};

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { sku: { $regex: escaped, $options: 'i' } },
      { barcode: { $regex: escaped, $options: 'i' } },
    ];
  }

  if (category) {
    filter.category = category;
  }

  if (status === 'active') {
    filter.isActive = true;
  } else if (status === 'inactive') {
    filter.isActive = false;
  }

  if (stockStatus === 'out_of_stock') {
    filter.currentStock = { $lte: 0 };
  } else if (stockStatus === 'low_stock') {
    filter.$expr = {
      $and: [{ $gt: ['$currentStock', 0] }, { $lte: ['$currentStock', '$minimumStockLevel'] }],
    };
  } else if (stockStatus === 'in_stock') {
    filter.$expr = { $gt: ['$currentStock', '$minimumStockLevel'] };
  }

  const sortOrder = SORT_MAP[sort] || SORT_MAP['-createdAt'];
  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug isActive')
      .sort(sortOrder)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  return {
    products: products.map(sanitizeProduct),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getProductById(id) {
  const product = await Product.findById(id).populate('category', 'name slug isActive');
  if (!product) {
    throw ApiError.notFound('Product not found');
  }
  return sanitizeProduct(product);
}

export async function updateProduct(id, updates) {
  const product = await Product.findById(id);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  if (updates.category !== undefined) {
    await assertCategoryExists(updates.category);
    product.category = updates.category;
  }

  if (updates.sku !== undefined && updates.sku.toUpperCase() !== product.sku) {
    await assertSkuUnique(updates.sku, product._id);
    product.sku = updates.sku.toUpperCase();
  }

  if (updates.barcode !== undefined) {
    const normalizedBarcode = updates.barcode ? updates.barcode.trim() : undefined;
    if (normalizedBarcode && normalizedBarcode !== product.barcode) {
      await assertBarcodeUnique(normalizedBarcode, product._id);
    }
    product.barcode = normalizedBarcode;
  }

  const scalarFields = [
    'name',
    'description',
    'unit',
    'purchasePrice',
    'sellingPrice',
    'taxPercentage',
    'minimumStockLevel',
    'imageUrl',
    'isActive',
  ];
  for (const field of scalarFields) {
    if (updates[field] !== undefined) {
      product[field] = updates[field];
    }
  }

  await product.save();
  if (typeof product.populate === 'function') {
    await product.populate('category', 'name slug isActive');
  }

  return sanitizeProduct(product);
}

export async function updateProductStatus(id, isActive) {
  const product = await Product.findById(id);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  product.isActive = isActive;
  await product.save();
  if (typeof product.populate === 'function') {
    await product.populate('category', 'name slug isActive');
  }

  return sanitizeProduct(product);
}

/**
 * Safely deletes a product if it has no transaction history;
 * otherwise deactivates it to preserve historical integrity.
 */
export async function deleteOrDeactivateProduct(id) {
  const product = await Product.findById(id);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  if (product.hasTransactionHistory) {
    product.isActive = false;
    await product.save();
    return {
      action: 'deactivated',
      product: sanitizeProduct(product),
      message: 'Product has transaction history and was deactivated instead of deleted.',
    };
  }

  await Product.deleteOne({ _id: product._id });
  return {
    action: 'deleted',
    product: sanitizeProduct(product),
    message: 'Product deleted successfully.',
  };
}

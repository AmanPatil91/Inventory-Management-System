import mongoose from 'mongoose';

export function computeStockStatus(currentStock = 0, minimumStockLevel = 0) {
  if (currentStock <= 0) return 'out_of_stock';
  if (currentStock <= minimumStockLevel) return 'low_stock';
  return 'in_stock';
}

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters'],
      maxlength: [160, 'Product name must be at most 160 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [64, 'SKU must be at most 64 characters'],
    },
    barcode: {
      type: String,
      trim: true,
      maxlength: [64, 'Barcode must be at most 64 characters'],
      default: undefined,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
      default: '',
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
      maxlength: [32, 'Unit must be at most 32 characters'],
      default: 'pcs',
    },
    purchasePrice: {
      type: Number,
      required: [true, 'Purchase price is required'],
      min: [0, 'Purchase price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    taxPercentage: {
      type: Number,
      min: [0, 'Tax percentage cannot be negative'],
      max: [100, 'Tax percentage cannot exceed 100'],
      default: 0,
    },
    minimumStockLevel: {
      type: Number,
      min: [0, 'Minimum stock level cannot be negative'],
      default: 0,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Stock is strictly owned by the Inventory module — never directly editable via Product endpoints.
    currentStock: {
      type: Number,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    // Flag set by Inventory/Sales/Purchases when historical records exist for this product.
    hasTransactionHistory: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.stockStatus = computeStockStatus(ret.currentStock, ret.minimumStockLevel);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Barcode must be unique only when provided (non-empty string)
productSchema.index(
  { barcode: 1 },
  { unique: true, partialFilterExpression: { barcode: { $type: 'string', $gt: '' } } }
);
productSchema.index({ name: 'text', sku: 'text', barcode: 'text' });
productSchema.index({ category: 1, isActive: 1 });

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);

import mongoose from 'mongoose';

export const MOVEMENT_TYPES = Object.freeze({
  OPENING_STOCK: 'opening_stock',
  PURCHASE_RECEIVED: 'purchase_received',
  SALE_COMPLETED: 'sale_completed',
  PURCHASE_RETURN: 'purchase_return',
  SALES_RETURN: 'sales_return',
  MANUAL_INCREASE: 'manual_increase',
  MANUAL_DECREASE: 'manual_decrease',
  ADJUSTMENT_REVERSAL: 'adjustment_reversal',
});

export const MOVEMENT_DIRECTIONS = Object.freeze({
  IN: 'in',
  OUT: 'out',
});

const stockMovementSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product ID is required'],
      index: true,
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0.0001, 'Quantity must be greater than zero'],
    },
    direction: {
      type: String,
      enum: Object.values(MOVEMENT_DIRECTIONS),
      required: true,
    },
    movementType: {
      type: String,
      enum: Object.values(MOVEMENT_TYPES),
      required: [true, 'Movement type is required'],
      index: true,
    },
    previousStock: {
      type: Number,
      required: true,
      min: [0, 'Previous stock cannot be negative'],
    },
    newStock: {
      type: Number,
      required: true,
      min: [0, 'New stock cannot be negative'],
    },
    referenceType: {
      type: String,
      trim: true,
      default: 'manual',
    },
    referenceId: {
      type: String,
      trim: true,
      default: null,
    },
    reversedMovement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockMovement',
      default: null,
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Responsible user is required'],
    },
    reason: {
      type: String,
      required: [true, 'Reason is required for every stock movement'],
      trim: true,
      minlength: [3, 'Reason must be at least 3 characters'],
      maxlength: [500, 'Reason must be at most 500 characters'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
      index: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

// Enforce strict immutability: stock movement ledger records can never be updated or deleted.
const IMMUTABLE_ERROR = () =>
  new Error('StockMovement records are immutable. Use a reversal movement to make corrections.');

for (const hook of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
]) {
  stockMovementSchema.pre(hook, function blockMutation(next) {
    next(IMMUTABLE_ERROR());
  });
}

stockMovementSchema.index({ product: 1, timestamp: -1 });

export const StockMovement =
  mongoose.models.StockMovement || mongoose.model('StockMovement', stockMovementSchema);

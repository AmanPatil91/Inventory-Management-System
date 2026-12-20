import mongoose from 'mongoose';

const saleItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    unit: { type: String, default: 'pcs' },
    quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
    sellingPrice: { type: Number, required: true, min: [0, 'Selling price cannot be negative'] },
    discount: { type: Number, default: 0, min: [0, 'Discount cannot be negative'] },
    taxPercentage: { type: Number, default: 0, min: [0], max: [100] },
    taxAmount: { type: Number, default: 0, min: [0] },
    lineSubtotal: { type: Number, required: true, min: [0] },
    lineTotal: { type: Number, required: true, min: [0] },
  },
  { _id: false }
);

const salePaymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: [0.01, 'Payment amount must be positive'] },
    method: {
      type: String,
      enum: ['cash', 'bank_transfer', 'card', 'upi', 'cheque', 'other'],
      default: 'cash',
    },
    reference: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: true }
);

const saleSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    invoiceDate: { type: Date, default: Date.now },
    items: {
      type: [saleItemSchema],
      validate: [(arr) => arr.length > 0, 'At least one item is required'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    totalDiscount: { type: Number, default: 0, min: 0 },
    totalTax: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'partial', 'paid'],
      default: 'unpaid',
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'completed', 'cancelled'],
      default: 'draft',
      index: true,
    },
    payments: { type: [salePaymentSchema], default: [] },
    completedAt: { type: Date, default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancellationReason: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

saleSchema.index({ createdAt: -1 });

export const Sale = mongoose.models.Sale || mongoose.model('Sale', saleSchema);

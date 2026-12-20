import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [120, 'Name must be at most 120 characters'],
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: [160, 'Company name must be at most 160 characters'],
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [30, 'Phone must be at most 30 characters'],
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Email must be at most 160 characters'],
      default: '',
    },
    address: {
      type: String,
      trim: true,
      maxlength: [500, 'Address must be at most 500 characters'],
      default: '',
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [20, 'GSTIN must be at most 20 characters'],
      default: '',
    },
    openingReceivableBalance: {
      type: Number,
      min: [0, 'Opening receivable balance cannot be negative'],
      default: 0,
    },
    // Derived/updated from opening balance + sales - payments (never hardcoded).
    outstandingReceivableBalance: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes must be at most 1000 characters'],
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    hasTransactionHistory: {
      type: Boolean,
      default: false,
    },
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

customerSchema.index({ name: 1 });
customerSchema.index({ isActive: 1 });

export const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema);

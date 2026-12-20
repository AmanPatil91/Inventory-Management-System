import mongoose from 'mongoose';
import { ROLES } from '../../shared/constants/index.js';

export const NOTIFICATION_TYPES = Object.freeze({
  LOW_STOCK: 'low_stock',
  OUT_OF_STOCK: 'out_of_stock',
  PENDING_CUSTOMER_PAYMENT: 'pending_customer_payment',
  PENDING_SUPPLIER_PAYMENT: 'pending_supplier_payment',
  PURCHASE_RECEIVED: 'purchase_received',
  SALE_COMPLETED: 'sale_completed',
});

const notificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxLength: 160 },
    message: { type: String, required: true, trim: true, maxLength: 500 },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'info',
    },
    // Unique deduplication key prevents duplicate notifications for the same underlying event
    dedupeKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    visibleToRoles: {
      type: [String],
      enum: Object.values(ROLES),
      default: [ROLES.ADMIN, ROLES.MANAGER],
      index: true,
    },
    readBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    referenceType: { type: String, trim: true, default: null },
    referenceId: { type: String, trim: true, default: null },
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

notificationSchema.index({ createdAt: -1 });

export const Notification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

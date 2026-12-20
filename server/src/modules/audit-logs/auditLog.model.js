import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userName: { type: String, trim: true, default: 'System' },
    userEmail: { type: String, trim: true, default: '' },
    action: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    module: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    entityId: { type: String, trim: true, default: null },
    entityName: { type: String, trim: true, default: '' },
    previousValues: { type: mongoose.Schema.Types.Mixed, default: null },
    newValues: { type: mongoose.Schema.Types.Mixed, default: null },
    ipAddress: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true, maxLength: 500 },
    timestamp: { type: Date, default: Date.now, immutable: true, index: true },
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

// Enforce strict immutability: audit logs can never be updated or deleted.
const IMMUTABLE_ERR = () => new Error('AuditLog records are immutable and cannot be modified or deleted.');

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
  auditLogSchema.pre(hook, function blockMutation(next) {
    next(IMMUTABLE_ERR());
  });
}

auditLogSchema.index({ module: 1, action: 1, timestamp: -1 });

export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

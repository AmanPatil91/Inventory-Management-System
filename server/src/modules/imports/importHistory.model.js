import mongoose from 'mongoose';

const importHistorySchema = new mongoose.Schema(
  {
    module: {
      type: String,
      enum: ['categories', 'suppliers', 'customers', 'purchases', 'sales'],
      required: true,
      index: true,
    },
    filename: { type: String, required: true, trim: true, maxlength: 255 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    totalRows: { type: Number, required: true, min: 0 },
    successCount: { type: Number, required: true, min: 0 },
    failedCount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['completed', 'partial', 'failed'],
      required: true,
    },
    errors: {
      type: [
        {
          row: Number,
          message: String,
        },
      ],
      default: [],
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

importHistorySchema.index({ createdAt: -1 });

export const ImportHistory =
  mongoose.models.ImportHistory || mongoose.model('ImportHistory', importHistorySchema);

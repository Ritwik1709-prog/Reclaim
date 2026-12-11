import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IUploadedFile extends Document {
  _id: mongoose.Types.ObjectId;
  fileId: string;
  ownerId: mongoose.Types.ObjectId;
  visibility: 'public' | 'private';
  driver: 'local' | 's3';
  objectKey: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  attachedEntityType?: 'report_public' | 'report_private' | 'claim_private';
  attachedEntityId?: mongoose.Types.ObjectId;
  attachedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const uploadedFileSchema = new Schema<IUploadedFile>(
  {
    fileId: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    visibility: { type: String, enum: ['public', 'private'], required: true },
    driver: { type: String, enum: ['local', 's3'], required: true },
    objectKey: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: {
      type: String,
      enum: ['image/jpeg', 'image/png', 'image/webp'],
      required: true
    },
    sizeBytes: { type: Number, required: true, min: 1 },
    attachedEntityType: {
      type: String,
      enum: ['report_public', 'report_private', 'claim_private']
    },
    attachedEntityId: { type: Schema.Types.ObjectId },
    attachedAt: { type: Date }
  },
  { timestamps: true }
);

uploadedFileSchema.index({ ownerId: 1, fileId: 1 });
uploadedFileSchema.index({ attachedAt: 1, createdAt: 1 });

export const UploadedFileModel: Model<IUploadedFile> =
  mongoose.models.UploadedFile ||
  mongoose.model<IUploadedFile>('UploadedFile', uploadedFileSchema);


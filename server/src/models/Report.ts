import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  ITEM_CATEGORIES,
  REPORT_STATUSES,
  REPORT_TYPES,
  type ItemCategory,
  type ReportStatus,
  type ReportType
} from '../types/domain.js';

export interface IReport extends Document {
  _id: mongoose.Types.ObjectId;
  reporterId: mongoose.Types.ObjectId;
  type: ReportType;
  category: ItemCategory;
  title: string;
  description: string;
  primaryColor: string;
  secondaryColor?: string;
  brand?: string;
  modelName?: string;
  locationZone: string;
  locationDetail: string;
  incidentDate: Date;
  custodyLocation?: string;
  categoryAttributes: Record<string, string>;
  publicImage?: {
    fileId: string;
    url: string;
    mimeType: string;
    sizeBytes: number;
  };
  status: ReportStatus;
  activeClaimId?: mongoose.Types.ObjectId;
  flaggedForReview: boolean;
  flagReason?: string;
  moderationNote?: string;
  archivedAt?: Date;
  recoveredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: REPORT_TYPES, required: true },
    category: { type: String, enum: ITEM_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    primaryColor: { type: String, required: true, trim: true, maxlength: 40 },
    secondaryColor: { type: String, trim: true, maxlength: 40 },
    brand: { type: String, trim: true, maxlength: 60 },
    modelName: { type: String, trim: true, maxlength: 80 },
    locationZone: { type: String, required: true, trim: true, maxlength: 80 },
    locationDetail: { type: String, required: true, trim: true, maxlength: 200 },
    incidentDate: { type: Date, required: true },
    custodyLocation: { type: String, trim: true, maxlength: 160 },
    categoryAttributes: { type: Map, of: String, default: {} },
    publicImage: {
      fileId: { type: String },
      url: { type: String },
      mimeType: { type: String },
      sizeBytes: { type: Number }
    },
    status: { type: String, enum: REPORT_STATUSES, default: 'active', required: true },
    activeClaimId: { type: Schema.Types.ObjectId, ref: 'Claim' },
    flaggedForReview: { type: Boolean, default: false, required: true },
    flagReason: { type: String, trim: true, maxlength: 300 },
    moderationNote: { type: String, trim: true, maxlength: 500 },
    archivedAt: { type: Date },
    recoveredAt: { type: Date }
  },
  { timestamps: true }
);

// Compound indexes for candidate matching, public explore filtering, and user views
reportSchema.index({ type: 1, category: 1, status: 1, createdAt: -1 });
reportSchema.index({ type: 1, status: 1, locationZone: 1, incidentDate: -1 });
reportSchema.index({ reporterId: 1, status: 1, createdAt: -1 });
reportSchema.index({ flaggedForReview: 1, status: 1 });
reportSchema.index({ title: 'text', description: 'text', brand: 'text', modelName: 'text' });

export const ReportModel: Model<IReport> =
  mongoose.models.Report || mongoose.model<IReport>('Report', reportSchema);

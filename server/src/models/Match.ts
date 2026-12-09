import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { MATCH_LABELS, type MatchLabel } from '../types/domain.js';

export interface IDimensionScore {
  dimension: 'category' | 'text' | 'location' | 'color' | 'brandModel' | 'temporal';
  weight: number;
  rawSimilarity: number;
  weightedPoints: number;
  status: 'matched' | 'partial' | 'missing' | 'mismatch';
  detail: string;
}

export interface IMatch extends Document {
  _id: mongoose.Types.ObjectId;
  lostReportId: mongoose.Types.ObjectId;
  foundReportId: mongoose.Types.ObjectId;
  lostReporterId: mongoose.Types.ObjectId;
  foundReporterId: mongoose.Types.ObjectId;
  score: number;
  evidenceCoverage: number;
  label: MatchLabel;
  contradictionFlags: string[];
  reasons: string[];
  warnings: string[];
  breakdown: IDimensionScore[];
  algorithmVersion: string;
  dismissedByLostOwner: boolean;
  dismissedByFoundOwner: boolean;
  evaluatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const dimensionScoreSchema = new Schema<IDimensionScore>(
  {
    dimension: {
      type: String,
      enum: ['category', 'text', 'location', 'color', 'brandModel', 'temporal'],
      required: true
    },
    weight: { type: Number, required: true },
    rawSimilarity: { type: Number, required: true },
    weightedPoints: { type: Number, required: true },
    status: { type: String, enum: ['matched', 'partial', 'missing', 'mismatch'], required: true },
    detail: { type: String, required: true }
  },
  { _id: false }
);

const matchSchema = new Schema<IMatch>(
  {
    lostReportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true },
    foundReportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true },
    lostReporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    foundReporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    evidenceCoverage: { type: Number, required: true, min: 0, max: 100 },
    label: { type: String, enum: MATCH_LABELS, required: true },
    contradictionFlags: { type: [String], default: [] },
    reasons: { type: [String], default: [] },
    warnings: { type: [String], default: [] },
    breakdown: { type: [dimensionScoreSchema], default: [] },
    algorithmVersion: { type: String, default: '1.0.0', required: true },
    dismissedByLostOwner: { type: Boolean, default: false, required: true },
    dismissedByFoundOwner: { type: Boolean, default: false, required: true },
    evaluatedAt: { type: Date, default: Date.now, required: true }
  },
  { timestamps: true }
);

// Prevent duplicate match records between the same lost/found pair
matchSchema.index({ lostReportId: 1, foundReportId: 1 }, { unique: true });
matchSchema.index({ lostReportId: 1, score: -1 });
matchSchema.index({ foundReportId: 1, score: -1 });

export const MatchModel: Model<IMatch> =
  mongoose.models.Match || mongoose.model<IMatch>('Match', matchSchema);

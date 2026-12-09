import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { NOTIFICATION_TYPES, type NotificationType } from '../types/domain.js';

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  resourceType?: 'report' | 'match' | 'claim' | 'recovery';
  resourceId?: mongoose.Types.ObjectId;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    resourceType: { type: String, enum: ['report', 'match', 'claim', 'recovery'] },
    resourceId: { type: Schema.Types.ObjectId },
    isRead: { type: Boolean, default: false, required: true },
    readAt: { type: Date }
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', notificationSchema);

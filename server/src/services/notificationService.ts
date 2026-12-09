import mongoose from 'mongoose';
import { NotificationModel } from '../models/Notification.js';
import type { NotificationType } from '../types/domain.js';
import { NotFoundError } from '../utils/errors.js';

export interface CreateNotificationInput {
  userId: string | mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  resourceType?: 'report' | 'match' | 'claim' | 'recovery';
  resourceId?: string | mongoose.Types.ObjectId;
}

export async function createNotification(input: CreateNotificationInput) {
  return NotificationModel.create({
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    resourceType: input.resourceType,
    resourceId: input.resourceId
  });
}

export async function listUserNotifications(
  userId: string,
  page = 1,
  limit = 20,
  unreadOnly = false
) {
  const filter: Record<string, unknown> = { userId: new mongoose.Types.ObjectId(userId) };
  if (unreadOnly) {
    filter.isRead = false;
  }

  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({
      userId: new mongoose.Types.ObjectId(userId),
      isRead: false
    })
  ]);

  return {
    items: items.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      message: n.message,
      resourceType: n.resourceType,
      resourceId: n.resourceId?.toString(),
      isRead: n.isRead,
      readAt: n.readAt,
      createdAt: n.createdAt
    })),
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const updated = await NotificationModel.findOneAndUpdate(
    {
      _id: new mongoose.Types.ObjectId(notificationId),
      userId: new mongoose.Types.ObjectId(userId)
    },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new NotFoundError('Notification not found');
  }

  return {
    id: updated._id.toString(),
    isRead: updated.isRead,
    readAt: updated.readAt
  };
}

export async function markAllNotificationsRead(userId: string) {
  const result = await NotificationModel.updateMany(
    { userId: new mongoose.Types.ObjectId(userId), isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}

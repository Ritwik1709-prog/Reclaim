import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '../services/notificationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const unreadOnly = req.query.unreadOnly === 'true';
  const result = await listUserNotifications(req.authUser!.id, page, limit, unreadOnly);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const result = await markNotificationRead(req.authUser!.id, String(req.params.id));
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await markAllNotificationsRead(req.authUser!.id);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

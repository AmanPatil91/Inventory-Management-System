import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as notificationService from './notification.service.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { notifications, unreadCount, meta } = await notificationService.listNotificationsForUser(
    req.user,
    req.query
  );
  return ApiResponse.ok({ notifications, unreadCount }, 'Notifications retrieved', meta).send(res);
});

export const syncNotifications = asyncHandler(async (_req, res) => {
  const synced = await notificationService.syncOperationalNotifications();
  return ApiResponse.ok({ synced }, 'Notifications synced').send(res);
});

export const markAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAsRead(req.params.id, req.user);
  return ApiResponse.ok(result, 'Notification marked as read').send(res);
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  await notificationService.markAllAsRead(req.user);
  return ApiResponse.ok(null, 'All notifications marked as read').send(res);
});

import { apiRequest } from '../lib/apiClient';
import type { NotificationItem, PaginatedResponse } from '../types/api';

export interface NotificationsResponse extends PaginatedResponse<NotificationItem> {
  unreadCount: number;
}

export const notificationService = {
  async list(page = 1, limit = 20, unreadOnly = false) {
    return apiRequest<NotificationsResponse>(
      `/notifications?page=${page}&limit=${limit}&unreadOnly=${unreadOnly}`
    );
  },
  async markRead(id: string) {
    return apiRequest<{ id: string; isRead: boolean }>(`/notifications/${id}/read`, {
      method: 'PATCH'
    });
  },
  async markAllRead() {
    return apiRequest<{ modifiedCount: number }>('/notifications/read-all', {
      method: 'PATCH'
    });
  }
};

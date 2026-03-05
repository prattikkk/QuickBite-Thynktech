/**
 * Notification service — in-app notifications
 */

import api from './api';
import { NotificationDTO, NotificationPageResponse } from '../types';

export const notificationService = {
  /** Get paginated notifications */
  getNotifications: async (page = 0, size = 20): Promise<NotificationPageResponse> => {
    return api.get<any, any>('/notifications', { params: { page, size } });
  },

  /** Get unread count */
  getUnreadCount: async (): Promise<number> => {
    const res = await api.get<any, any>('/notifications/unread-count');
    return res?.count ?? 0;
  },

  /** Mark single notification as read */
  markAsRead: async (id: string): Promise<NotificationDTO> => {
    return api.patch<any, any>(`/notifications/${id}/read`);
  },

  /** Mark all as read */
  markAllAsRead: async (): Promise<void> => {
    await api.post('/notifications/read-all', {});
  },

  /** Get notification preferences */
  getPreferences: async (): Promise<Record<string, boolean>> => {
    return api.get<any, any>('/notifications/preferences');
  },

  /** Update notification preferences */
  updatePreferences: async (prefs: Record<string, boolean>): Promise<Record<string, boolean>> => {
    return api.put<any, any>('/notifications/preferences', prefs);
  },
};

export default notificationService;

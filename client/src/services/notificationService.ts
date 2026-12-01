import { apiClient } from './api.client.js';

export interface AdminNotificationItem {
  id: string;
  type: 'order' | 'alert' | 'shipping' | 'sourcing';
  severity: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  link: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationsFeedResponse {
  items: AdminNotificationItem[];
  unreadCount: number;
  lastReadAt: string | null;
}

export const adminNotificationService = {
  async list(signal?: AbortSignal): Promise<NotificationsFeedResponse> {
    const res = await apiClient.get<{ success: boolean; data: NotificationsFeedResponse }>(
      '/api/notifications',
      { signal }
    );
    return res.data.data || { items: [], unreadCount: 0, lastReadAt: null };
  },

  async markRead(id?: string): Promise<void> {
    await apiClient.post('/api/notifications/read', id ? { id } : {});
  },
};

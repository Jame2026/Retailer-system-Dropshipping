import apiClient from './api.client.js';
import type { ApiResponse } from '../types/api.types.js';
import type { SubscriberPage } from '../types/newsletter.types.js';

/** Newsletter (DS-56): the public sign-up and the admin list. */
export const newsletterService = {
  /** `website` is the hidden bot-trap field; people leave it empty. Resolves with the thank-you text. */
  async subscribe(email: string, website = ''): Promise<string> {
    const res = await apiClient.post<ApiResponse>('/api/newsletter/subscribe', { email, website });
    return res.data.message || "Thanks! You're on the list.";
  },

  async adminList(params: { page: number; search?: string }): Promise<SubscriberPage> {
    const res = await apiClient.get<ApiResponse<SubscriberPage>>('/api/admin/newsletter', { params });
    if (!res.data.success || !res.data.data) throw new Error(res.data.error || 'Unexpected response from the server');
    return res.data.data;
  },

  /** Downloads the CSV through the signed-in client, then hands it to the browser as a file. */
  async adminExport(): Promise<void> {
    const res = await apiClient.get<Blob>('/api/admin/newsletter/export', { responseType: 'blob' });
    const name = /filename="([^"]+)"/.exec(String(res.headers['content-disposition'] ?? ''))?.[1] ?? 'newsletter-subscribers.csv';
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  },

  async adminDelete(id: string): Promise<void> {
    await apiClient.delete(`/api/admin/newsletter/${id}`);
  },
};

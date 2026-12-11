import { apiClient } from './api.client.js';
import type {
  ConnectionResult,
  DisputeRow,
  PaymentDetail,
  PaymentFilters,
  PaymentListResponse,
  PaymentSettings,
  PaymentSettingsUpdate,
  WebhookInfo,
} from '../types/payments.types.js';

/** Admin Payments API calls (DS-37). Secrets are write-only: they go up, never come back. */

const BASE = '/api/admin/payments';

function unwrap<T>(res: { data?: { data?: T } }): T {
  const data = res.data?.data;
  if (data === undefined) throw new Error('The server returned an unexpected response.');
  return data;
}

export const paymentsAdminService = {
  async getSettings(): Promise<PaymentSettings> {
    return unwrap<PaymentSettings>(await apiClient.get(`${BASE}/settings`));
  },

  async updateSettings(update: PaymentSettingsUpdate): Promise<PaymentSettings> {
    return unwrap<PaymentSettings>(await apiClient.put(`${BASE}/settings`, update));
  },

  /** Resolves on a failed connection too — `ok: false` carries Stripe's own message. */
  async testConnection(): Promise<ConnectionResult> {
    try {
      return unwrap<ConnectionResult>(await apiClient.post(`${BASE}/settings/test-connection`));
    } catch (error) {
      return {
        ok: false,
        accountId: null,
        livemode: null,
        mode: 'test',
        error: (error as Error).message,
      };
    }
  },

  async getWebhookInfo(): Promise<WebhookInfo> {
    return unwrap<WebhookInfo>(await apiClient.get(`${BASE}/webhook-info`));
  },

  async listPayments(filters: PaymentFilters): Promise<PaymentListResponse> {
    return unwrap<PaymentListResponse>(await apiClient.get(BASE, { params: filters }));
  },

  async getPayment(orderId: string): Promise<PaymentDetail> {
    return unwrap<PaymentDetail>(await apiClient.get(`${BASE}/${orderId}`));
  },

  async refund(orderId: string, body: { amountCents?: number; full?: boolean }) {
    const res = await apiClient.post(`${BASE}/${orderId}/refund`, body);
    return res.data;
  },

  async listDisputes(): Promise<DisputeRow[]> {
    return unwrap<DisputeRow[]>(await apiClient.get(`${BASE}/disputes`));
  },
};

export default paymentsAdminService;

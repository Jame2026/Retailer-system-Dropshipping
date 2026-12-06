import axios, { AxiosInstance } from 'axios';
import { env } from '../../config/env.js';
import { ZendropOrderPayload, ZendropOrderResponse } from '../../types/supplier.types.js';
import { logger } from '../../utils/logger.js';

export class ZendropClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.ZENDROP_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.ZENDROP_API_KEY}`,
      },
    });
  }

  private isSandbox(): boolean {
    return (
      !env.ZENDROP_API_KEY ||
      env.ZENDROP_API_KEY.startsWith('sample_') ||
      env.ZENDROP_API_KEY.startsWith('dev_')
    );
  }

  async createOrder(payload: ZendropOrderPayload): Promise<ZendropOrderResponse> {
    if (this.isSandbox()) {
      const mockZendropId = `ZD-ORD-${Math.floor(10000000 + Math.random() * 90000000)}`;
      logger.info({ orderId: payload.order_id, mockZendropId }, '🧪 [Zendrop Sandbox] Created simulated order');
      return {
        success: true,
        order_id: mockZendropId,
        status: 'PAID',
        total: 0,
        id: mockZendropId,
        fulfillment_status: 'UNFULFILLED',
        tracking_number: null,
      };
    }

    try {
      logger.info({ orderId: payload.order_id }, 'Submitting order to Zendrop backup supplier');
      const response = await this.client.post<ZendropOrderResponse>('/orders', payload);
      return response.data;
    } catch (error: any) {
      // Never report a fake success: the order would be marked as sent with a made-up id.
      logger.error({ error: error.message, orderId: payload.order_id }, 'Zendrop API call failed');
      throw new Error(`Zendrop API Error: ${error.response?.data?.message || error.message}`);
    }
  }

  async getTrackingInfo(zendropOrderId: string) {
    if (this.isSandbox()) {
      return {
        tracking_number: `920559017554${Math.floor(10000000 + Math.random() * 90000000)}`,
        carrier: 'USPS',
        status: 'IN_TRANSIT',
      };
    }

    try {
      const response = await this.client.get(`/orders/${zendropOrderId}/tracking`);
      return response.data;
    } catch (error: any) {
      // No made-up tracking numbers outside sandbox mode.
      logger.warn({ zendropOrderId, error: error.message }, 'Zendrop tracking lookup failed');
      return null;
    }
  }
}

export const zendropClient = new ZendropClient();

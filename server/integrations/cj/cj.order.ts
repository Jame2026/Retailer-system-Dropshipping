import { cjClient } from './cj.client.js';
import { CJCreateOrderPayload, CJOrderResponse, CJTrackingInfo } from '../../types/supplier.types.js';
import { logger } from '../../utils/logger.js';

export class CJOrderService {
  async createOrder(payload: CJCreateOrderPayload & { isSandbox?: number }): Promise<CJOrderResponse> {
    try {
      logger.info({ orderNumber: payload.orderNumber }, 'Submitting order to CJ Dropshipping via createOrderV2');
      const orderData = {
        ...payload,
        fromCountryCode: payload.fromCountryCode || 'CN',
        logisticName: payload.logisticName || 'CJPacket Fast US',
        payType: payload.payType !== undefined ? payload.payType : 3,
        isSandbox: payload.isSandbox !== undefined ? payload.isSandbox : 0,
      };
      const response = await cjClient.request<CJOrderResponse>(
        '/shopping/order/createOrderV2',
        'POST',
        orderData
      );
      return response;
    } catch (error: any) {
      logger.error({ error: error.message, orderNumber: payload.orderNumber }, 'Failed to create CJ order');
      throw error;
    }
  }

  async getOrderDetail(orderId: string): Promise<any> {
    try {
      logger.info({ orderId }, 'Fetching CJ order details via /shopping/order/getOrderDetail');
      const response = await cjClient.request('/shopping/order/getOrderDetail', 'GET', undefined, { orderId });
      return response?.data || null;
    } catch (error: any) {
      logger.error({ orderId, error: error.message }, 'Failed to fetch CJ order details');
      return null;
    }
  }

  async getBalance() {
    try {
      const response = await cjClient.request('/shopping/pay/getBalance', 'GET');
      return response?.data || null;
    } catch (error: any) {
      logger.error({ error: error.message }, 'Failed to fetch CJ wallet balance');
      return null;
    }
  }

  async cancelOrder(orderId: string): Promise<any> {
    try {
      logger.info({ orderId }, 'Cancelling CJ order via /shopping/order/deleteOrder');
      // CJ API: DELETE /shopping/order/deleteOrder with orderId as query param
      const response = await cjClient.request('/shopping/order/deleteOrder', 'DELETE', undefined, { orderId });
      return response;
    } catch (error: any) {
      logger.error({ error: error.message, orderId }, 'Failed to cancel CJ order');
      throw error;
    }
  }

  async getTrackingInfo(orderId: string): Promise<CJTrackingInfo | null> {
    try {
      // First try order detail which includes trackNumber when shipped
      const detail = await this.getOrderDetail(orderId);
      if (detail?.trackNumber) {
        return {
          orderId,
          trackingNumber: detail.trackNumber,
          logisticName: detail.logisticName || detail.trackingProvider || 'USPS',
          shippingStatus: detail.orderStatus || 'IN_TRANSIT',
          deliveryDate: detail.outWarehouseTime || undefined,
        };
      }

      // Fallback: /logistic/getTrackInfo (correct CJ endpoint)
      const response = await cjClient.request('/logistic/getTrackInfo', 'GET', undefined, { orderId });
      if (response?.data?.trackingNumber) {
        return {
          orderId,
          trackingNumber: response.data.trackingNumber,
          logisticName: response.data.logisticName || 'USPS',
          shippingStatus: response.data.shippingStatus || 'IN_TRANSIT',
          deliveryDate: response.data.deliveryDate,
        };
      }
      return null;
    } catch (error: any) {
      logger.error({ error: error.message, orderId }, 'Failed to query CJ logistics tracking');
      return null;
    }
  }

  async calculateFreight(params: {
    startCountryCode?: string;
    endCountryCode: string;
    products: Array<{ vid?: string; sku?: string; quantity: number }>;
  }) {
    try {
      // CJ API: POST /logistic/freightCalculate
      const response = await cjClient.request('/logistic/freightCalculate', 'POST', {
        startCountryCode: params.startCountryCode || 'CN',
        endCountryCode: params.endCountryCode || 'US',
        products: params.products,
      });
      return response.data;
    } catch (error: any) {
      logger.error({ error: error.message }, 'Failed to calculate CJ shipping freight');
      throw error;
    }
  }

  async listOrders(params: { pageNum?: number; pageSize?: number; status?: string } = {}) {
    try {
      // CJ API: GET /shopping/order/list
      const response = await cjClient.request('/shopping/order/list', 'GET', undefined, {
        pageNum: params.pageNum || 1,
        pageSize: params.pageSize || 20,
        ...(params.status ? { status: params.status } : {}),
      });
      return response?.data || null;
    } catch (error: any) {
      logger.error({ error: error.message }, 'Failed to list CJ orders');
      return null;
    }
  }
}

export const cjOrder = new CJOrderService();

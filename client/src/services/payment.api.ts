import { apiClient } from './api.client.js';

export interface OrderPaymentIntent {
  clientSecret: string;
  amountCents: number;
  currency: string;
  orderNumber: string;
}

/**
 * Ask the server to start a payment for an order it already saved (DS-15).
 *
 * No amount is sent: the server reads the total from the stored order, so the
 * browser cannot influence what is charged.
 */
export async function createOrderPaymentIntent(orderId: string): Promise<OrderPaymentIntent> {
  const res = await apiClient.post(`/api/orders/${orderId}/payment-intent`);
  const data = res.data?.data;
  if (!data?.clientSecret) {
    throw new Error('The payment could not be started. Please try again.');
  }
  return data as OrderPaymentIntent;
}

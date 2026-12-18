export interface CJCreateOrderPayload {
  orderNumber: string;
  shippingCountryCode: string;
  shippingCountry: string;
  shippingProvince: string;
  shippingCity: string;
  shippingAddress: string;
  shippingAddress2?: string;
  shippingCustomerName: string;
  shippingZip: string;
  shippingPhone: string;
  email?: string;
  fromCountryCode?: string;
  logisticName?: string;
  payType?: number;
  isSandbox?: number;
  remark?: string;
  products: Array<{
    vid?: string;
    sku?: string;
    quantity: number;
  }>;
}

export interface CJOrderResponse {
  code: number;
  result: boolean;
  message: string;
  data?: {
    orderId: string;
    orderNum?: string;
    orderNumber?: string;
    orderAmount?: number;
    postageAmount?: number;
    productAmount?: number;
    orderStatus?: string;
    cjOrderCode?: string;
  };
}

export interface CJTrackingInfo {
  orderId: string;
  trackingNumber: string;
  logisticName: string;
  shippingStatus: string;
  deliveryDate?: string;
}

export interface CJSourcingQueryPayload {
  productUrl: string;
  productName?: string;
  productImage?: string;
  targetPrice?: number;
  estimatedDailyOrders?: number;
  notes?: string;
}

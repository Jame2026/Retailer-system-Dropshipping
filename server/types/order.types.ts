import { OrderStatus, SupplierType } from '../config/constants.js';
import { FulfillmentStatus } from '@prisma/client';

export interface StoreAddress {
  first_name?: string;
  last_name?: string;
  name: string;
  address1: string;
  address2?: string | null;
  city: string;
  province: string;
  province_code?: string | null;
  zip: string;
  country: string;
  country_code: string;
  phone?: string | null;
}

export interface StoreLineItem {
  id: number | string;
  product_id?: number | string | null;
  variant_id?: number | string | null;
  title?: string | null;
  name?: string | null;
  product_title?: string | null;
  variant_title?: string | null;
  sku?: string | null;
  quantity?: number | null;
  price?: string | number | null;
  grams?: number;
}

export interface StoreOrderPayload {
  id: number | string;
  admin_graphql_api_id?: string;
  name: string;
  order_number: number | string;
  created_at: string;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  email: string;
  phone?: string | null;
  customerId?: string | null;
  currency: string;
  total_price: string | number;
  subtotal_price: string | number;
  total_shipping_price_set?: {
    shop_money?: {
      amount: string;
      currency_code: string;
    };
  };
  total_tax?: string | number;
  financial_status: string;
  shipping_address?: StoreAddress;
  line_items: StoreLineItem[];
}

export interface CreateSkuMappingDTO {
  storeSku: string;
  productName: string;
  primarySupplier: 'CJ' | 'ZENDROP' | 'CUSTOM';
  primarySupplierSku: string;
  primarySupplierPid?: string;
  primarySupplierVid?: string;
  primaryCostPrice: number;
  primaryShippingCost?: number;
  backupSupplier?: 'CJ' | 'ZENDROP' | 'CUSTOM';
  backupSupplierSku?: string;
  backupSupplierPid?: string;
  backupSupplierVid?: string;
  backupCostPrice?: number;
  backupShippingCost?: number;
  markupMultiplier?: number;
  shippingBufferUsd?: number;
  calculatedSellingPrice?: number;
  isActive?: boolean;
}

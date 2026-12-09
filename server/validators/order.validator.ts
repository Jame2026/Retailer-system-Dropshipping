import { z } from 'zod';

export const addressSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  address1: z.string().min(1, 'Address line 1 is required'),
  address2: z.string().nullable().optional(),
  city: z.string().min(1, 'City is required'),
  province: z.string().min(1, 'State / Province is required'),
  province_code: z.string().optional().nullable(),
  zip: z.string().min(5, 'Valid 5-digit ZIP code is required'),
  country: z.string().default('United States'),
  country_code: z.string().default('US'),
  phone: z.string().nullable().optional(),
});

export const orderLineItemSchema = z.object({
  id: z.union([z.string(), z.number()]),
  product_id: z.union([z.string(), z.number()]).optional().nullable(),
  variant_id: z.union([z.string(), z.number()]),
  title: z.string().min(1),
  variant_title: z.string().nullable().optional(),
  sku: z.string().min(1, 'Store SKU is required'),
  quantity: z.number().int().positive(),
  price: z.union([z.string(), z.number()]),
});

export const storeOrderSchema = z.object({
  id: z.union([z.string(), z.number()]),
  admin_graphql_api_id: z.string().optional(),
  name: z.string(),
  order_number: z.union([z.string(), z.number()]),
  created_at: z.string(),
  cancelled_at: z.string().nullable().optional(),
  email: z.string().email(),
  phone: z.string().nullable().optional(),
  currency: z.string().default('USD'),
  total_price: z.union([z.string(), z.number()]),
  subtotal_price: z.union([z.string(), z.number()]),
  financial_status: z.string(),
  shipping_address: addressSchema.optional().nullable(),
  line_items: z.array(orderLineItemSchema).min(1, 'At least one line item is required'),
});

/**
 * Storefront checkout (DS-13/DS-14). Prices are deliberately absent: the client may
 * only say which SKU and how many, and the server prices the cart from the catalog.
 */
export const checkoutItemSchema = z.object({
  productId: z.string().min(1).max(200).optional().nullable(),
  sku: z.string().min(1, 'SKU is required').max(200),
  variantId: z.string().min(1).max(200).optional().nullable(),
  quantity: z.number().int().min(1).max(20),
});

export const checkoutSchema = z.object({
  shipping: z.object({
    name: z.string().min(1, 'Name is required').max(200),
    email: z.string().email('A valid email address is required'),
    phone: z.string().max(40).optional().nullable(),
    address1: z.string().min(1, 'Address line 1 is required').max(300),
    address2: z.string().max(300).optional().nullable(),
    city: z.string().min(1, 'City is required').max(120),
    province: z.string().min(1, 'State / Province is required').max(120),
    zip: z.string().min(3, 'A valid ZIP / postal code is required').max(20),
    countryCode: z.string().min(2).max(4),
  }),
  items: z.array(checkoutItemSchema).min(1, 'At least one item is required').max(24),
});

export const priceCartSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, 'At least one item is required').max(24),
});

export type CheckoutRequest = z.infer<typeof checkoutSchema>;

export const manualOrderOverrideSchema = z.object({
  orderId: z.string().uuid(),
  action: z.enum(['RELEASE_NOW', 'CANCEL', 'RETRY_DISPATCH', 'SWITCH_SUPPLIER', 'SET_MANUAL_REVIEW']),
  targetSupplier: z.enum(['CJ', 'ZENDROP', 'CUSTOM']).optional(),
  notes: z.string().optional(),
});

export const updateOrderAddressSchema = z.object({
  shippingName: z.string().min(1, 'Name is required'),
  shippingAddress1: z.string().min(1, 'Address line 1 is required'),
  shippingAddress2: z.string().nullable().optional(),
  shippingCity: z.string().min(1, 'City is required'),
  shippingProvince: z.string().min(1, 'Province is required'),
  shippingZip: z.string().min(5, 'ZIP code is required'),
  customerPhone: z.string().nullable().optional(),
});

